// Personen folgen (seit 4.12.2026, Jonas: "ja" zu v1 ohne Benachrichtigungen).
//
// Auf jeder Personenseite steht "Folgen". Wem man folgt, dessen kommende
// Abende stehen unter "Personen" (#/personen) und – wenn er in den nächsten
// 30 Tagen in der Nähe auftritt – als Zeile auf der Startseite. Die Termine
// kommen aus den Besetzungen der Häuser (person/personen.json); die Liste,
// wem man folgt, liegt privat in der Datenbank (personen_folgen).
//
// Gefolgt wird einem Namen; verglichen wird er wie überall im Bereich
// Personen (lockererSchluessel), damit Akzente und Leerzeichen nicht trennen.
//
// Ohne Konto merkt sich das Gerät, wem man folgen wollte, und holt es nach
// der Anmeldung nach (main.js) – wie bei Einladungen. Die öffentlichen
// Personenseiten führen genau dorthin.
//
// Rein rechnend bis auf das Merken im localStorage.

import { lockererSchluessel, kommendeAbende } from './personenIndex.js';

export const FOLGEN_OFFEN = 'opernlog:folgen';
export const FOLGEN_OFFEN_TAGE = 7;
const TAG_MS = 86400000;

/** Wem man ohne Konto folgen wollte – bis zur Anmeldung, höchstens sieben Tage. */
export function folgenMerken(name, { umgebung = globalThis, jetzt = Date.now() } = {}) {
    const n = String(name ?? '').replace(/\s+/g, ' ').trim();
    if (!n) return;
    try { umgebung.localStorage?.setItem(FOLGEN_OFFEN, JSON.stringify({ name: n, seit: jetzt })); } catch { /* ohne Speicher: nur nach Anmeldung neu tippen */ }
}

export function offenesFolgen({ umgebung = globalThis, jetzt = Date.now() } = {}) {
    try {
        const wert = JSON.parse(umgebung.localStorage?.getItem(FOLGEN_OFFEN) || 'null');
        if (!wert?.name || typeof wert.name !== 'string') return '';
        if (!(jetzt - Number(wert.seit) < FOLGEN_OFFEN_TAGE * TAG_MS)) { folgenVergessen({ umgebung }); return ''; }
        return wert.name;
    } catch {
        return '';
    }
}

export function folgenVergessen({ umgebung = globalThis } = {}) {
    try { umgebung.localStorage?.removeItem(FOLGEN_OFFEN); } catch { /* egal */ }
}

/** Die Zeile für die Datenbank: Vergleichsform und Schreibweise. */
export function folgenEintrag(name) {
    const anzeige = String(name ?? '').replace(/\s+/g, ' ').trim();
    return { schluessel: lockererSchluessel(anzeige), name: anzeige };
}

/**
 * Wem man folgt, jeweils mit dem nächsten Abend – wer bald auftritt zuerst,
 * wer nichts angekündigt hat am Ende (nach Name).
 * @returns {{ name: string, naechster: object|null, weitere: number }[]}
 */
export function gefolgteMitTerminen(index, gefolgt, heute) {
    return (gefolgt || []).map(g => {
        const kommend = kommendeAbende(index?.nach?.get(g.schluessel || lockererSchluessel(g.name)), heute);
        return { name: g.name, naechster: kommend[0] || null, weitere: Math.max(0, kommend.length - 1) };
    }).sort((a, b) => {
        if (a.naechster && b.naechster) return a.naechster.datum.localeCompare(b.naechster.datum) || a.name.localeCompare(b.name, 'de');
        if (a.naechster || b.naechster) return a.naechster ? -1 : 1;
        return a.name.localeCompare(b.name, 'de');
    });
}

/**
 * Für die Startseite: Abende gefolgter Personen in den nächsten `tage`
 * Tagen an Häusern in der Nähe. "Nähe" sagt der Aufrufer (hausNah), damit
 * diese Rechnung ohne Standort und Karte testbar bleibt. Je Person nur der
 * nächste Abend, die nächsten zuerst.
 * @returns {{ name: string, abend: object }[]}
 */
export function gefolgteInDerNaehe(index, gefolgt, heute, { bis, hausNah = () => false, n = 2 } = {}) {
    const treffer = [];
    for (const g of gefolgt || []) {
        const abend = kommendeAbende(index?.nach?.get(g.schluessel || lockererSchluessel(g.name)), heute)
            .find(a => a.datum <= bis && hausNah(a.haus));
        if (abend) treffer.push({ name: g.name, abend });
    }
    return treffer.sort((a, b) => a.abend.datum.localeCompare(b.abend.datum) || a.name.localeCompare(b.name, 'de')).slice(0, n);
}

/** "als Mimi", "am Pult", "Regie" – was jemand an dem Abend ist. */
export function alsKurz(als) {
    const teile = String(als || '').split(/,\s*/).filter(Boolean);
    const rollen = teile.filter(t => !/^(dirigat|regie)$/i.test(t));
    if (rollen.length) return `als ${rollen.join(', ')}`;
    if (teile.some(t => /^dirigat$/i.test(t))) return 'am Pult';
    if (teile.some(t => /^regie$/i.test(t))) return 'Regie';
    return '';
}
