// Wer wann wo auftritt – für den Bereich "Personen" (seit 1.12.2026).
//
// Die Datei person/personen.json schreibt tests/werkzeug/seiten-erzeugen.mjs
// jede Woche aus den Besetzungen der Häuser (daten/besetzung/): je Person die
// kommenden Abende als Zeilen [Datum, Werk, Haus, als]. Geladen wird sie erst,
// wenn jemand "Personen" oder eine Personenseite öffnet.
//
// Rein rechnend bis auf ladePersonenIndex(); die Auswahlen sind für Tests
// ohne Browser gebaut.

import { abendZahl } from './abende.js';
import { suchFormen } from '../utils.js';

/** Derselbe Mensch, auch wenn ein Haus "Eve-Maud" und ein anderes "Ève-Maud" schreibt. */
export const lockererSchluessel = (name) => suchFormen(String(name ?? '').replace(/\s+/g, ' ').trim())[0];

/** Die drei Bereiche auf der Personenübersicht. */
export const PERSONEN_ROLLEN = Object.freeze({
    GESANG: 'gesang',
    DIRIGAT: 'dirigat',
    REGIE: 'regie',
});

/**
 * Ordnet eine oder mehrere Rollen den Filtern zu. Eine Besetzungszeile ohne
 * ausgeschriebene Rolle ist weiterhin Gesang – die Häuser lassen sie oft weg.
 */
export function rollenVon(als) {
    const werte = (Array.isArray(als) ? als : [als])
        .map(wert => String(wert || '').trim())
        .filter(Boolean);
    if (!werte.length) return [PERSONEN_ROLLEN.GESANG];
    const rollen = new Set();
    for (const wert of werte) {
        if (/^dirigat$/i.test(wert)) rollen.add(PERSONEN_ROLLEN.DIRIGAT);
        else if (/^regie$/i.test(wert)) rollen.add(PERSONEN_ROLLEN.REGIE);
        else rollen.add(PERSONEN_ROLLEN.GESANG);
    }
    return [...rollen];
}

/** Passt eine Besetzung zu mindestens einem der ausgewählten Bereiche? */
export function rollePasst(als, auswahl = null) {
    const aktiv = new Set(auswahl || []);
    return !aktiv.size || rollenVon(als).some(rolle => aktiv.has(rolle));
}

const suchDaten = (name) => {
    const formen = suchFormen(String(name ?? ''));
    return { schluessel: formen[0] || '', formen };
};

const passtSuche = (formen, anfrage) => formen.some(form => form.includes(anfrage));
const beginntSuche = (formen, anfrage) => formen.some(form => form.startsWith(anfrage) || form.includes(` ${anfrage}`)) ? 0 : 1;

const indexHatRolle = (person, auswahl) => (person?.abende || []).some(([, , , als]) => rollePasst(als, auswahl));
const eigeneHatRolle = (person, auswahl) => (person?.abende || []).some(abend => rollePasst(abend.als, auswahl));

/** Die Datei in eine Form zum Nachschlagen bringen. */
export function aufbereiten(daten) {
    const personen = Array.isArray(daten?.personen) ? daten.personen : [];
    const nach = new Map();
    const suche = [];
    for (const p of personen) {
        const daten = suchDaten(p.name);
        if (daten.schluessel && !nach.has(daten.schluessel)) nach.set(daten.schluessel, p);
        suche.push({ person: p, ...daten });
    }
    return { stand: daten?.stand || null, personen, nach, suche };
}

let geladen = null;

/** Lädt den Index einmal je Sitzung; null ohne Netz oder bei kaputter Datei. */
export function ladePersonenIndex({ abruf = (...a) => fetch(...a) } = {}) {
    if (!geladen) {
        geladen = (async () => {
            try {
                const r = await abruf('./person/personen.json');
                if (!r.ok) return null;
                return aufbereiten(await r.json());
            } catch {
                return null;
            }
        })();
        // Ein Fehlschlag soll beim nächsten Öffnen neu versucht werden.
        geladen.then(i => { if (!i) geladen = null; });
    }
    return geladen;
}

/** Nur für Tests: den gemerkten Index vergessen. */
export function indexVergessen() { geladen = null; }

/** Die kommenden Abende einer Person ab heute, als Objekte. */
export function kommendeAbende(person, heute) {
    return (person?.abende || [])
        .filter(([datum]) => datum >= heute)
        .map(([datum, werk, haus, als]) => ({ datum, werk, haus, als: als || '' }));
}

const nurRegie = (als) => /^regie$/i.test(String(als || '').trim());

/**
 * "Gerade viel auf der Bühne": wer in den nächsten `tage` Tagen auftritt –
 * zuerst, wer diese Spielzeit an mehreren Häusern singt oder dirigiert
 * (Jonas, 1.12.2026: sonst standen vorn Ensemblemitglieder mit vielen
 * kleinen Rollen an einem Haus), dann nach der Zahl der Abende. Reine Regie
 * zählt nicht (sonst stünde vorn, wer eine Inszenierung mit vielen
 * Vorstellungen hat).
 *
 * @returns {{ person: object, abende: number, haeuser: string[] }[]}  haeuser: alle der Spielzeit
 */
export function vielAufDerBuehne(index, heute, { tage = 30, n = 12, bis = null, rollen = null } = {}) {
    const ende = bis || datumPlus(heute, tage);
    const mitRollenfilter = new Set(rollen || []).size > 0;
    return (index?.personen || [])
        .map(person => {
            let kommend = kommendeAbende(person, heute).filter(a => rollePasst(a.als, rollen));
            // Ohne Filter bleibt die bisherige Auswahl erhalten: reine Regie
            // zählt nicht als "auf der Bühne". Mit dem Regie-Filter aber schon.
            if (!mitRollenfilter) kommend = kommend.filter(a => !nurRegie(a.als));
            const bald = kommend.filter(a => a.datum <= ende);
            return { person, abende: bald.length, haeuser: [...new Set(kommend.map(a => a.haus))] };
        })
        .filter(e => e.abende > 0)
        .sort((a, b) => (Math.min(b.haeuser.length, 3) - Math.min(a.haeuser.length, 3)) || (b.abende - a.abende) || a.person.name.localeCompare(b.person.name, 'de'))
        .slice(0, n);
}

/**
 * "Demnächst wieder zu hören": wer aus den eigenen Abenden bald wieder
 * auftritt, mit dem nächsten Abend, die nächsten zuerst.
 *
 * @param {object} index  aus aufbereiten()
 * @param {Map} eigene    aus personen() in src/data/besetzung.js
 * @returns {{ name: string, mitDir: number, naechster: object, weitere: number }[]}
 */
export function wiederZuHoeren(index, eigene, heute, { n = 10, rollen = null } = {}) {
    const treffer = [];
    for (const p of eigene?.values?.() || []) {
        const imIndex = index?.nach?.get(lockererSchluessel(p.name));
        const kommend = kommendeAbende(imIndex, heute).filter(a => rollePasst(a.als, rollen));
        if (!kommend.length) continue;
        treffer.push({ name: p.name, mitDir: abendZahl(p.abende.map(a => a.visit)), naechster: kommend[0], weitere: kommend.length - 1 });
    }
    return treffer
        .sort((a, b) => a.naechster.datum.localeCompare(b.naechster.datum) || (b.mitDir - a.mitDir) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n);
}

/**
 * "Deine Stimmen": die Menschen, die man am häufigsten erlebt hat – auf der
 * Bühne, am Pult und in der Regie –, die häufigsten zuerst.
 */
export function deineStimmen(eigene, { n = 12, rollen = null } = {}) {
    return [...(eigene?.values?.() || [])]
        .map(p => ({ name: p.name, abende: abendZahl(p.abende.filter(a => rollePasst(a.als, rollen)).map(a => a.visit)) }))
        .filter(p => p.abende > 0)
        .sort((a, b) => (b.abende - a.abende) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n);
}

/** Suche über die eigenen Personen und den Index; jeder Name einmal, eigene zuerst. */
export function personSuchen(anfrage, { index = null, eigene = null, n = 20, rollen = null } = {}) {
    const [q] = suchFormen(String(anfrage ?? '').trim());
    if (!q) return [];
    const hatRollenfilter = new Set(rollen || []).size > 0;
    const gesehen = new Set();
    const ergebnis = [];
    for (const p of eigene?.values?.() || []) {
        const daten = suchDaten(p.name);
        const imIndex = index?.nach?.get(daten.schluessel) || null;
        const passtRolle = !hatRollenfilter || eigeneHatRolle(p, rollen) || indexHatRolle(imIndex, rollen);
        if (!passtSuche(daten.formen, q) || !passtRolle || gesehen.has(daten.schluessel)) continue;
        gesehen.add(daten.schluessel);
        ergebnis.push({ name: p.name, mitDir: abendZahl(p.abende.map(a => a.visit)), imIndex, formen: daten.formen });
    }
    const indexSuche = index?.suche || (index?.personen || []).map(person => ({ person, ...suchDaten(person.name) }));
    for (const { person, schluessel, formen } of indexSuche) {
        if (!passtSuche(formen, q) || !indexHatRolle(person, rollen) || gesehen.has(schluessel)) continue;
        gesehen.add(schluessel);
        ergebnis.push({ name: person.name, mitDir: 0, imIndex: person, formen });
    }
    // Wer mit dem Gesuchten beginnt, zuerst: "net" findet Netrebko vor Antonetti.
    return ergebnis
        .sort((a, b) => (beginntSuche(a.formen, q) - beginntSuche(b.formen, q)) || (b.mitDir - a.mitDir) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n)
        .map(({ formen, ...treffer }) => treffer);
}

function datumPlus(iso, tage) {
    const [j, m, t] = iso.split('-').map(Number);
    const d = new Date(Date.UTC(j, m - 1, t + tage));
    return d.toISOString().slice(0, 10);
}
