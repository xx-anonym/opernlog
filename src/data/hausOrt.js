// Haus und Stadt in einer Zeile, ohne die Stadt doppelt zu nennen
// (seit 24.12.2026): "Semperoper, Dresden", aber "Oper Köln" statt
// "Oper Köln, Köln". Betroffen waren 71 von 93 Häusern.
//
// Eine eigene Datei, weil nachgeladene Seiten sie brauchen: aus einem
// Startmodul fehlte ihnen der neue Name, solange die App beim Hochladen offen
// war (Begründung in abende.js).
//
// Der Kalender hat seine eigene, strengere Regel (kalender.js): dort steht
// "Wiener Staatsoper, Wien, Österreich", weil Apple den Ort danach sucht.

/** Steckt die Stadt schon im Namen? Bei "Krefeld / Mönchengladbach" beide. */
function stadtImNamen(haus) {
    return haus.city.split(/\s*\/\s*/).every((teil) => {
        // "Frankfurt am Main" steckt in "Oper Frankfurt".
        const kern = teil.replace(/\s*\(.*\)$/, '').replace(/\s+(am|an der|im|in der|bei|ob der)\s.*$/i, '');
        return !!kern && haus.name.includes(kern);
    });
}

/** Die Stadt, wenn der Name des Hauses sie nicht schon nennt, sonst ''. */
export function stadtDazu(haus) {
    if (!haus?.city) return '';
    return haus.name && stadtImNamen(haus) ? '' : haus.city;
}

/**
 * @param {{name: string, city?: string}} haus
 * @param {string} [trenner]  was dazwischen steht; '()' setzt die Stadt in Klammern
 */
export function hausMitStadt(haus, trenner = ', ') {
    if (!haus) return '';
    const stadt = stadtDazu(haus);
    if (!stadt) return haus.name || '';
    return trenner === '()' ? `${haus.name} (${stadt})` : `${haus.name}${trenner}${stadt}`;
}
