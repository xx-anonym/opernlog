// Der wievielte Abend? (seit 24.12.2026)
//
// Zwei Kleinigkeiten aus dem eigenen Tagebuch: der Stempel für runde Abende
// (der 10., 25., 50. …) und "Zum 3. Mal Tosca" auf der Seite eines Abends.
// Beides wird nur gerechnet, nichts gespeichert: wer einen alten Abend
// nachträgt, verschiebt den Stempel dorthin, wo er dann hingehört.

import { alsAbende } from './abende.js';
import { werkVerlauf } from './werkVerlauf.js';

/** 10, 25, 50, 100, danach alle 50. */
export function istRunderAbend(n) {
    return n === 10 || n === 25 || (n >= 50 && n % 50 === 0);
}

const nachDatum = (a, b) => String(a?.date || '').localeCompare(String(b?.date || ''))
    || String(a?.id ?? '').localeCompare(String(b?.id ?? ''));

/**
 * Die Einträge der runden Abende. Gezählt wird wie überall (abende.js):
 * mehrere Einakter an einem Abend sind einer, und jeder von ihnen trägt dann
 * den Stempel.
 *
 * @param {Array<object>} besuche  alle eigenen Besuche
 * @returns {Map<string, number>}  Kennung des Besuchs → der wievielte Abend
 */
export function rundeAbende(besuche) {
    const runde = new Map();
    alsAbende([...(besuche || [])].sort(nachDatum)).forEach((abend, i) => {
        if (istRunderAbend(i + 1)) abend.forEach(v => runde.set(String(v.id), i + 1));
    });
    return runde;
}

/**
 * Zum wievielten Mal steht das Werk an diesem Abend im Tagebuch, und welcher
 * Abend war der davor? null beim ersten Mal.
 *
 * @returns {{mal: number, davor: {visit: object, datum: string, haus: object|null}}|null}
 */
export function wievieltesMal(besuche, visit) {
    const abende = werkVerlauf(besuche, visit?.operaId ?? visit?.opera_id)?.abende || [];
    const i = abende.findIndex(a => String(a.visit?.id) === String(visit?.id));
    return i > 0 ? { mal: i + 1, davor: abende[i - 1] } : null;
}
