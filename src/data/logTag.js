// Welcher Tag beim Loggen vorgeschlagen wird (seit 27.12.2026).
//
// Wer um halb eins nach Hause kommt und den Abend einträgt, meint den
// Abend, der gerade zu Ende ging, und nicht den angebrochenen Tag. Bis fünf
// Uhr früh gilt deshalb der Vortag. Nur als Vorschlag im Formular: heuteIso()
// bleibt überall der Kalendertag.

import { heuteIso } from '../utils.js';

/** Bis zu dieser Stunde gehört die Nacht noch zum Abend davor. */
export const NACHT_BIS = 5;

/** Ist es gerade so spät, dass mit "heute Abend" der Vortag gemeint ist? */
export const istNachDemAbend = (jetzt = new Date()) => jetzt.getHours() < NACHT_BIS;

/** Der Tag, der im leeren Formular steht, als JJJJ-MM-TT. */
export function logTag(jetzt = new Date()) {
    // Über das Datum gerechnet, nicht über 24 Stunden: in der Nacht der
    // Zeitumstellung läge man sonst daneben.
    return heuteIso(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - (istNachDemAbend(jetzt) ? 1 : 0), 12));
}
