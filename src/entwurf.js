// Der angefangene Eintrag beim Loggen (seit 24.12.2026).
//
// Bis dahin war weg, was jemand geschrieben hatte, sobald er kurz ins
// Tagebuch schaute oder das iPhone die App im Hintergrund neu lud. Jetzt
// liegt der Stand des Formulars auf dem Gerät, bis der Abend gespeichert oder
// der Eintrag verworfen ist.
//
// Nur auf dem Gerät, nur für das Konto, das ihn geschrieben hat, und höchstens
// 30 Tage. store.logout() räumt den Schlüssel beim Abmelden weg. Fotos gehen
// nicht mit: sie sind zu groß für diesen Speicher.

export const ENTWUERFE = 'opernlog:entwuerfe';
const HALTBAR_MS = 30 * 24 * 60 * 60 * 1000;
// Mehr als eine Handvoll angefangener Abende hat niemand; der älteste geht.
const HOECHSTENS = 5;

function lesen(speicher, jetzt) {
    try {
        const alle = JSON.parse(speicher?.getItem(ENTWUERFE) || '[]');
        return Array.isArray(alle) ? alle.filter(e => e?.id && jetzt - e.zeit < HALTBAR_MS) : [];
    } catch { return []; }
}

function schreiben(speicher, alle) {
    try {
        if (alle.length) speicher?.setItem(ENTWUERFE, JSON.stringify(alle));
        else speicher?.removeItem(ENTWUERFE);
    } catch { /* ohne Speicher bleibt es, wie es war: der Text lebt nur im Formular */ }
}

/**
 * Steht im Formular etwas, das zu verlieren schade wäre? Ein Haus oder ein
 * Werk allein zählt nicht: beides belegt die App zum Teil selbst vor, und ein
 * Hinweis auf einen "angefangenen Eintrag" ohne ein Wort wäre nur im Weg.
 */
export function lohntSich(felder) {
    return !!(felder?.sterne || [felder?.review, felder?.dirigent, felder?.regie, felder?.besetzung].some(t => String(t || '').trim()));
}

/** Legt den Entwurf ab (oder ersetzt ihn) und nimmt ihn weg, wenn nichts mehr drinsteht. */
export function entwurfMerken(entwurf, { speicher = globalThis.localStorage, jetzt = Date.now() } = {}) {
    const andere = lesen(speicher, jetzt).filter(e => e.id !== entwurf.id);
    schreiben(speicher, lohntSich(entwurf.felder) ? [{ ...entwurf, zeit: jetzt }, ...andere].slice(0, HOECHSTENS) : andere);
}

export function entwurfVergessen(id, { speicher = globalThis.localStorage, jetzt = Date.now() } = {}) {
    schreiben(speicher, lesen(speicher, jetzt).filter(e => e.id !== id));
}

/**
 * Der jüngste Entwurf, der zu dieser Adresse passt:
 *   - beim Bearbeiten der zu genau diesem Abend,
 *   - bei #/log der letzte angefangene neue Eintrag,
 *   - mit Werk, Haus oder Datum in der Adresse nur einer, der dazu passt –
 *     wer Aida loggen will, bekommt nicht den Text zu Tosca.
 *
 * @param {object} o
 * @param {string} o.nutzer
 * @param {object} [o.params]  { edit, opera, house, datum } aus der Adresse
 */
export function entwurfFinden({ nutzer, params = {} }, { speicher = globalThis.localStorage, jetzt = Date.now() } = {}) {
    if (!nutzer) return null;
    const passt = (e) => e.nutzer === nutzer && (e.edit || null) === (params.edit || null)
        && (!!params.edit || ((!params.opera || e.felder?.werk === params.opera)
            && (!params.house || e.felder?.haus === params.house)
            && (!params.datum || e.felder?.datum === params.datum)));
    return lesen(speicher, jetzt).filter(passt).sort((a, b) => b.zeit - a.zeit)[0] || null;
}

/** Eine Kennung für einen neuen Entwurf. */
export const neueEntwurfsKennung = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
