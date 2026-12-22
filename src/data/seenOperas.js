// Gesehene Werke – geloggt oder markiert
//
// Eine einzige Stelle für die Frage "welche Werke hat jemand gesehen". Sowohl
// die Kachel "Werke gesehen" im Profil als auch die Liste dahinter greifen
// darauf zu; sonst könnte die Zahl acht sagen und die Liste sieben zeigen.

import { abgeleitetGesehen, abgeleitetText } from './abende.js';
import { operas } from './operas.js';

/**
 * @param {Array} visits    eigene Besuche
 * @param {Array} [seenIds] ohne Besuchseintrag als gesehen markierte Werke
 * @returns {Array<{opera: object, abende: number, markiert: boolean, ueber: string}>}
 *          ueber: woraus es sich ergibt, wenn weder geloggt noch markiert;
 *          alphabetisch nach Titel
 */
export function seenOperaList(visits = [], seenIds = []) {
    const abende = new Map();
    for (const v of visits || []) {
        if (!v?.operaId) continue;
        abende.set(v.operaId, (abende.get(v.operaId) || 0) + 1);
    }

    const markiert = new Set(seenIds || []);
    const direkt = new Set([...abende.keys(), ...markiert]);
    const abgeleitet = abgeleitetGesehen(direkt);
    const alle = new Set([...direkt, ...abgeleitet.keys()]);

    return [...alle]
        .map(id => ({
            opera: operas.find(o => o.id === id) || null,
            abende: abende.get(id) || 0,
            markiert: markiert.has(id),
            ueber: abgeleitet.has(id) ? abgeleitetText(abgeleitet.get(id)) : '',
        }))
        // Werke, die der Katalog nicht kennt, fallen heraus. Sie ließen sich
        // ohnehin nicht benennen, und mitgezählt würde die Zahl über der Liste
        // größer als die Liste selbst.
        .filter(e => e.opera)
        .sort((a, b) => a.opera.title.localeCompare(b.opera.title, 'de'));
}

/**
 * Nur die Ids der gesehenen Werke, als Set.
 *
 * Dieselbe Definition wie seenOperaList – geloggt, markiert oder daraus
 * abgeleitet –, nur in der Form, die ein Filter braucht. Eine zweite
 * Definition wäre die Stelle, an der
 * die Kachel im Profil und der Filter im Katalog auseinanderlaufen.
 */
export function gesehenIds(visits = [], seenIds = []) {
    return new Set(seenOperaList(visits, seenIds).map(e => e.opera.id));
}
