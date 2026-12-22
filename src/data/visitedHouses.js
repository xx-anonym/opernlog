// Besuchte Opernhäuser
//
// Gegenstück zu seenOperas.js: welche Häuser hat jemand besucht und wie oft.
// Anders als bei den Werken gibt es hier keine Markierung ohne Besuch – ein
// Haus kennt man aus dem Tagebuch oder gar nicht.

import { operaHouses } from './operaHouses.js';
import { jeAbend } from './abende.js';

/**
 * @param {Array} visits  eigene Besuche
 * @returns {Array<{house: object, besuche: number}>} alphabetisch nach Name
 */
export function visitedHouseList(visits = []) {
    const zaehler = new Map();
    for (const id of jeAbend(visits, v => v?.houseId)) {
        if (id) zaehler.set(id, (zaehler.get(id) || 0) + 1);
    }

    return [...zaehler.entries()]
        .map(([id, besuche]) => ({
            house: operaHouses.find(h => h.id === id) || null,
            besuche,
        }))
        // Häuser, die der Katalog nicht kennt, fallen heraus – sie ließen sich
        // ohnehin nicht benennen.
        .filter(e => e.house)
        .sort((a, b) => a.house.name.localeCompare(b.house.name, 'de'));
}

/**
 * Nur die Ids der besuchten Häuser, als Set.
 *
 * Dieselbe Definition wie visitedHouseList, nur in der Form, die ein Filter
 * braucht – und die Karte der eigenen Abdeckung. Eine zweite Definition wäre
 * die Stelle, an der Liste, Karte und Filter auseinanderlaufen.
 *
 * Anders als bei den Werken zählt hier nur der geloggte Abend: ein Haus kennt
 * man aus dem Tagebuch oder gar nicht, eine Markierung ohne Besuch gibt es
 * nicht.
 */
export function besuchteIds(visits = []) {
    return new Set(visitedHouseList(visits).map(e => e.house.id));
}
