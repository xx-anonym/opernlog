// Die Frage vor dem Löschen eines Abends, im Tagebuch und auf seiner Seite.
// Sie nennt den Abend (seit 27.12.2026): Stift und Papierkorb liegen
// nebeneinander, und in einer langen Liste sieht man sonst nicht, welche
// Zeile man getroffen hat.

import { operas } from './operas.js';
import { operaHouses } from './operaHouses.js';
import { datumKurz } from '../utils.js';

export function loeschFrage(visit) {
    const werk = operas.find(o => o.id === visit?.operaId)?.title;
    const haus = operaHouses.find(h => h.id === visit?.houseId)?.name;
    const tag = datumKurz(visit?.date);
    if (!werk) return 'Diesen Abend wirklich löschen? Das lässt sich nicht rückgängig machen.';
    const wo = [haus, tag].filter(Boolean).join(', ');
    return `„${werk}“${wo ? ` (${wo})` : ''} wirklich löschen? Das lässt sich nicht rückgängig machen.`;
}
