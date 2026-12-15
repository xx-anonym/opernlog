// Listen von Abenden (seit 15.12.2026): neben Werken und Häusern lassen sich
// jetzt auch Vorstellungen sammeln – "Alle Kosky-Inszenierungen, die ich 2026
// sehe oder gesehen habe".
//
// Ein Eintrag ist nicht die Kennung eines Besuchs, sondern die Vorstellung
// selbst: Werk, Haus und Datum, als "werk|haus|datum" in lists.items. Das hat
// drei Gründe:
//   - Vorgemerkte Abende (geplante_besuche) sind privat. Eine Kennung darauf
//     ließe sich für andere nicht auflösen; Werk, Haus und Datum stehen in der
//     Liste selbst, und wer sie öffentlich macht, zeigt genau das.
//   - Wird aus dem vorgemerkten Abend ein geloggter, bleibt der Eintrag
//     derselbe. Dieselben drei Felder verbinden schon Plan und Besuch
//     (planZuBesuch in geplant.js).
//   - Wird ein Besuch gelöscht, steht die Vorstellung weiter in der Liste,
//     nur ohne Bewertung.
//
// Regie und Dirigat kommen vom eigenen Eintrag des Abends, sonst aus den
// Angaben des Hauses (hausBesetzung.js) – so findet "Kosky" auch Abende, die
// erst vorgemerkt sind.

import { operas } from './operas.js';
import { operaHouses } from './operaHouses.js';
import { suchFormen, datumKurz } from '../utils.js';
import { erledigt } from './geplant.js';

export const ABEND_TYP = 'abende';

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/** "tosca|semperoper|2026-12-14" – der Eintrag einer Vorstellung in lists.items. */
export function abendSchluessel({ operaId, houseId, datum }) {
    return `${operaId}|${houseId}|${datum}`;
}

/** Der Eintrag zurück in seine Teile, oder null, wenn er keiner ist. */
export function schluesselLesen(eintrag) {
    const teile = String(eintrag ?? '').split('|');
    if (teile.length !== 3) return null;
    const [operaId, houseId, datum] = teile;
    if (!operaId || !houseId || !DATUM.test(datum)) return null;
    return { operaId, houseId, datum };
}

/** Besuche kommen aus dem Store (operaId, date) oder roh aus der Cloud (opera_id, date). */
function besuchFelder(v) {
    return {
        operaId: v.operaId ?? v.opera_id,
        houseId: v.houseId ?? v.house_id,
        datum: String(v.date ?? '').slice(0, 10),
    };
}

/**
 * Was zu einem Abend über die Mitwirkenden bekannt ist: zuerst der eigene
 * Eintrag, sonst das Haus. `hausAngaben(houseId, operaId, datum)` liefert
 * { regie, dirigent, besetzung: [{ rolle, name }] } oder null.
 */
function mitwirkende(besuch, felder, hausAngaben) {
    const haus = hausAngaben?.(felder.houseId, felder.operaId, felder.datum) || null;
    const eigen = s => String(s ?? '').trim();
    const castEigen = eigen(besuch?.castList ?? besuch?.cast_list);
    const castHaus = (haus?.besetzung || []).map(b => b?.name).filter(Boolean).join('\n');
    return {
        regie: eigen(besuch?.director) || eigen(haus?.regie),
        dirigent: eigen(besuch?.conductor) || eigen(haus?.dirigent),
        besetzung: castEigen || castHaus,
    };
}

/**
 * Ein Abend, fertig zum Anzeigen und Durchsuchen.
 *
 * status: 'gesehen' (geloggt), 'kommt' (heute oder später, noch nicht geloggt)
 * oder 'vorbei' (vorbei, aber nicht geloggt).
 */
function abend(felder, { besuch = null, plan = null, heute, hausAngaben }) {
    const opera = operas.find(o => o.id === felder.operaId) || null;
    const haus = operaHouses.find(h => h.id === felder.houseId) || null;
    return {
        schluessel: abendSchluessel(felder),
        ...felder,
        opera,
        haus,
        besuch,
        plan,
        status: besuch ? 'gesehen' : (felder.datum >= heute ? 'kommt' : 'vorbei'),
        ...mitwirkende(besuch, felder, hausAngaben),
    };
}

const frueherZuerst = (a, b) => a.datum.localeCompare(b.datum)
    || String(a.plan?.zeit || '').localeCompare(String(b.plan?.zeit || ''))
    || a.schluessel.localeCompare(b.schluessel);

/**
 * Die eigenen Abende, aus denen sich eine Liste zusammenstellen lässt:
 * geloggte und vorgemerkte. Ein vorgemerkter Abend, der schon geloggt ist,
 * steht nur einmal da – als gesehen. Abende mit Werk oder Haus, die der
 * Katalog nicht kennt, fallen weg: zeigen ließen sie sich nicht.
 */
export function eigeneAbende({ besuche = [], plaene = [], heute, hausAngaben } = {}) {
    const nachSchluessel = new Map();
    for (const v of besuche || []) {
        const felder = besuchFelder(v);
        if (!felder.operaId || !felder.houseId || !DATUM.test(felder.datum)) continue;
        const k = abendSchluessel(felder);
        if (!nachSchluessel.has(k)) nachSchluessel.set(k, abend(felder, { besuch: v, heute, hausAngaben }));
    }
    for (const p of plaene || []) {
        if (erledigt(p, besuche)) continue;
        const felder = { operaId: p.operaId, houseId: p.houseId, datum: p.datum };
        const k = abendSchluessel(felder);
        if (!nachSchluessel.has(k)) nachSchluessel.set(k, abend(felder, { plan: p, heute, hausAngaben }));
    }
    return [...nachSchluessel.values()].filter(a => a.opera && a.haus).sort(frueherZuerst);
}

/**
 * Passt ein Abend zur Suche? Jedes Wort muss irgendwo stehen – in Werk,
 * Komponist, Haus, Stadt, Regie, Dirigat, Besetzung oder Datum. So findet
 * "Kosky 2026" die Kosky-Abende dieses Jahres und "Tosca Dresden" die Toscas
 * an der Semperoper. Groß und klein, Umlaute und Akzente zählen nicht.
 */
export function abendPasst(a, anfrage) {
    const woerter = String(anfrage ?? '').trim().split(/\s+/).filter(Boolean);
    if (!woerter.length) return true;
    const felder = [
        a.opera?.title, a.opera?.composer, a.haus?.name, a.haus?.city,
        a.regie, a.dirigent, a.besetzung, a.datum, datumKurz(a.datum),
    ].filter(Boolean).flatMap(suchFormen);
    return woerter.every(w => {
        const [q] = suchFormen(w);
        return felder.some(f => f.includes(q));
    });
}

/**
 * Die Einträge einer Liste, aufgelöst und nach Datum geordnet, früheste zuerst.
 * `besuche` sind die Abende des Listenbesitzers (öffentlich, auch für andere
 * lesbar): mit ihnen steht bei jedem Eintrag, ob er gesehen ist und wie er
 * gefiel. Einträge mit unbekanntem Werk oder Haus fallen weg, doppelte auch.
 */
export function listenAbende(items, { besuche = [], heute, hausAngaben } = {}) {
    const nachSchluessel = new Map();
    for (const v of besuche || []) {
        const felder = besuchFelder(v);
        const k = abendSchluessel(felder);
        if (!nachSchluessel.has(k)) nachSchluessel.set(k, v);
    }
    const gesehen = new Set();
    const ergebnis = [];
    for (const eintrag of items || []) {
        const felder = schluesselLesen(eintrag);
        if (!felder) continue;
        const k = abendSchluessel(felder);
        if (gesehen.has(k)) continue;
        gesehen.add(k);
        const a = abend(felder, { besuch: nachSchluessel.get(k) || null, heute, hausAngaben });
        if (a.opera && a.haus) ergebnis.push(a);
    }
    return ergebnis.sort(frueherZuerst);
}

/** Wie ein Abend in einer Zeile heißt: "Tosca, 14. Dez. 2026". */
export function abendKurz(a) {
    return `${a.opera?.title || a.operaId}, ${datumKurz(a.datum)}`;
}

/**
 * Was eine Listenkarte als Vorschau zeigt, für alle Arten von Listen: die
 * Namen der Einträge, die sich auflösen lassen, in der Reihenfolge der Liste
 * (Abende nach Datum).
 */
export function vorschauTitel(list, { heute = '0000-00-00' } = {}) {
    const items = list?.items || [];
    if (list?.type === ABEND_TYP) return listenAbende(items, { heute }).map(abendKurz);
    if (list?.type === 'houses') {
        return items.map(id => operaHouses.find(h => h.id === id)?.name).filter(Boolean);
    }
    return items.map(id => operas.find(o => o.id === id)?.title).filter(Boolean);
}
