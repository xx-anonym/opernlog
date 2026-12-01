// Wer wann wo auftritt – für den Bereich "Personen" (seit 1.12.2026).
//
// Die Datei person/personen.json schreibt tests/werkzeug/seiten-erzeugen.mjs
// jede Woche aus den Besetzungen der Häuser (daten/besetzung/): je Person die
// kommenden Abende als Zeilen [Datum, Werk, Haus, als]. Geladen wird sie erst,
// wenn jemand "Personen" oder eine Personenseite öffnet.
//
// Rein rechnend bis auf ladePersonenIndex(); die Auswahlen sind für Tests
// ohne Browser gebaut.

import { suchFormen } from '../utils.js';

/** Derselbe Mensch, auch wenn ein Haus "Eve-Maud" und ein anderes "Ève-Maud" schreibt. */
export const lockererSchluessel = (name) => suchFormen(String(name ?? '').replace(/\s+/g, ' ').trim())[0];

/** Die Datei in eine Form zum Nachschlagen bringen. */
export function aufbereiten(daten) {
    const personen = Array.isArray(daten?.personen) ? daten.personen : [];
    const nach = new Map();
    for (const p of personen) {
        const s = lockererSchluessel(p.name);
        if (s && !nach.has(s)) nach.set(s, p);
    }
    return { stand: daten?.stand || null, personen, nach };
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
export function vielAufDerBuehne(index, heute, { tage = 30, n = 12, bis = null } = {}) {
    const ende = bis || datumPlus(heute, tage);
    return (index?.personen || [])
        .map(person => {
            const kommend = kommendeAbende(person, heute).filter(a => !nurRegie(a.als));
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
export function wiederZuHoeren(index, eigene, heute, { n = 10 } = {}) {
    const treffer = [];
    for (const p of eigene?.values?.() || []) {
        const imIndex = index?.nach?.get(lockererSchluessel(p.name));
        const kommend = kommendeAbende(imIndex, heute);
        if (!kommend.length) continue;
        treffer.push({ name: p.name, mitDir: p.abende.length, naechster: kommend[0], weitere: kommend.length - 1 });
    }
    return treffer
        .sort((a, b) => a.naechster.datum.localeCompare(b.naechster.datum) || (b.mitDir - a.mitDir) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n);
}

/**
 * "Deine Stimmen": die Menschen, die man am häufigsten erlebt hat – auf der
 * Bühne, am Pult und in der Regie –, die häufigsten zuerst.
 */
export function deineStimmen(eigene, { n = 12 } = {}) {
    return [...(eigene?.values?.() || [])]
        .map(p => ({ name: p.name, abende: p.abende.length }))
        .sort((a, b) => (b.abende - a.abende) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n);
}

/** Suche über die eigenen Personen und den Index; jeder Name einmal, eigene zuerst. */
export function personSuchen(anfrage, { index = null, eigene = null, n = 20 } = {}) {
    const [q] = suchFormen(String(anfrage ?? '').trim());
    if (!q) return [];
    const passt = (name) => suchFormen(name).some(f => f.includes(q));
    const gesehen = new Set();
    const ergebnis = [];
    for (const p of eigene?.values?.() || []) {
        const s = lockererSchluessel(p.name);
        if (!passt(p.name) || gesehen.has(s)) continue;
        gesehen.add(s);
        ergebnis.push({ name: p.name, mitDir: p.abende.length, imIndex: index?.nach?.get(s) || null });
    }
    for (const p of index?.personen || []) {
        const s = lockererSchluessel(p.name);
        if (!passt(p.name) || gesehen.has(s)) continue;
        gesehen.add(s);
        ergebnis.push({ name: p.name, mitDir: 0, imIndex: p });
    }
    // Wer mit dem Gesuchten beginnt, zuerst: "net" findet Netrebko vor Antonetti.
    const anfang = (name) => suchFormen(name).some(f => f.startsWith(q) || f.includes(` ${q}`)) ? 0 : 1;
    return ergebnis
        .sort((a, b) => (anfang(a.name) - anfang(b.name)) || (b.mitDir - a.mitDir) || a.name.localeCompare(b.name, 'de'))
        .slice(0, n);
}

function datumPlus(iso, tage) {
    const [j, m, t] = iso.split('-').map(Number);
    const d = new Date(Date.UTC(j, m - 1, t + tage));
    return d.toISOString().slice(0, 10);
}
