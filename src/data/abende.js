// Einakterabende (seit 23.12.2026, Jonas): was mit einem ganzen Abend gesehen
// ist, und wie viele Abende mehrere Einträge sind.
//
// Eine eigene Datei, obwohl sie gut zu seenOperas.js passte: das ist beim
// Start schon geladen. Wer die App beim Hochladen offen hat, behält dort die
// alte Fassung im Speicher, und jede danach geöffnete Seite, die einen neuen
// Namen daraus holt, lädt nicht mehr. Eine neue Datei kennt noch niemand.

import { operas } from './operas.js';

/**
 * Werke, die einen ganzen Abend aus anderen Werken bilden. Il trittico steht
 * als eigener Eintrag in der Datenbank, seine drei Einakter im Repo.
 */
export const ENTHAELT = {
    'il-trittico': ['il-tabarro', 'suor-angelica', 'gianni-schicchi'],
};

/**
 * Was sich aus gesehenen Werken von selbst ergibt (seit 23.12.2026, Jonas):
 * wer das Ganze gesehen hat, hat jeden Teil gesehen – und wer alle Teile
 * gesehen hat, das Ganze, auch an verschiedenen Abenden.
 *
 * Abgeleitet wird nur bei der Anzeige, gespeichert nichts: nach dem Löschen
 * eines Abends stimmt es damit von allein wieder.
 *
 * @param {Iterable<string>} ids  geloggte und markierte Werke
 * @returns {Map<string, string|null>} Werk → das Ganze, mit dem es gesehen
 *          wurde; null beim Ganzen selbst, von dem alle Teile da sind
 */
export function abgeleitetGesehen(ids) {
    const da = new Set(ids);
    const dazu = new Map();
    for (const [ganzes, teile] of Object.entries(ENTHAELT)) {
        if (da.has(ganzes)) teile.filter(t => !da.has(t)).forEach(t => dazu.set(t, ganzes));
        else if (teile.every(t => da.has(t))) dazu.set(ganzes, null);
    }
    return dazu;
}

/** "mit Il trittico" oder "alle Teile" – woher ein abgeleitetes Werk kommt. */
export function abgeleitetText(ganzes) {
    return ganzes ? `mit ${operas.find(o => o.id === ganzes)?.title || 'dem ganzen Abend'}` : 'alle Teile';
}

// ── Was ein Abend ist (seit 23.12.2026, Jonas) ────────────────────────────
//
// Geloggt wird je Werk, mit eigenen Sternen und eigener Besetzung. Wer die
// drei Teile von Il trittico einzeln einträgt oder Cavalleria rusticana und
// Pagliacci, war trotzdem nur einmal in der Oper. Ohne diese Regel stand im
// Rückblick Puccini als Komponist der Saison, nach einem einzigen Abend.
//
// Verschiedene Werke am selben Tag im selben Haus sind deshalb ein Abend,
// wenn ein Einakter dabei ist. Nachmittags Hänsel und Gretel und abends Tosca
// bleiben zwei, ebenso dasselbe Werk zweimal am Tag.

// Besuche kommen aus der Cloud in snake_case und aus dem lokalen Speicher in
// camelCase.
const werkId = (v) => v?.operaId ?? v?.opera_id ?? null;
const hausId = (v) => v?.houseId ?? v?.house_id ?? null;
const istEinakter = (v) => operas.find(o => o.id === werkId(v))?.acts === 1;
const tagUndHaus = (v) => (hausId(v) && v?.date ? `${hausId(v)}|${String(v.date).slice(0, 10)}` : null);

/**
 * Die Besuche, zu Abenden zusammengefasst, in der Reihenfolge ihres
 * Auftretens. Wie viele es sind, hängt nicht von der Reihenfolge ab: sonst
 * stünde im Tagebuch (neueste zuerst) eine andere Zahl als im Rückblick.
 *
 * @param {Array<object>} besuche
 * @returns {Array<Array<object>>}
 */
export function alsAbende(besuche) {
    const alle = [...(besuche || [])];
    const mitEinakter = new Set(alle.filter(istEinakter).map(tagUndHaus).filter(Boolean));
    const abende = new Map();
    const wieOft = new Map();
    alle.forEach((v, i) => {
        const ort = tagUndHaus(v);
        let abend = i;
        if (mitEinakter.has(ort)) {
            // Kommt ein Werk zum zweiten Mal vor, gehört es zum zweiten Abend.
            const werk = `${ort}|${werkId(v)}`;
            const bisher = wieOft.get(werk) || 0;
            wieOft.set(werk, bisher + 1);
            abend = `${ort}|${bisher}`;
        }
        if (!abende.has(abend)) abende.set(abend, []);
        abende.get(abend).push(v);
    });
    return [...abende.values()];
}

/** Wie viele Abende das sind. */
export function abendZahl(besuche) {
    return alsAbende(besuche).length;
}

/**
 * Ein Merkmal der Besuche, je Abend höchstens einmal – zum Zählen: das Haus,
 * der Komponist, der Dirigent.
 *
 * @param {Array<object>} besuche
 * @param {(besuch: object) => *} merkmal
 */
export function jeAbend(besuche, merkmal) {
    return alsAbende(besuche).flatMap(abend => [...new Set(abend.map(merkmal))]);
}
