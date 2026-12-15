// Alle kommenden Abende einer Liste als eine Kalenderdatei (seit 15.12.2026).
//
// "Mit einem einzigen Klick alle Kalenderdateien exportieren" (Jonas): eine
// Datei mit allen Abenden, nicht eine je Abend – Kalender bieten dann "Alle
// hinzufügen" an. Gebaut wird sie in der App (pages/ListDetail.js) und, für
// iPhone und iPad, gleich auf dem Server (api/liste.mjs, /liste/<id>/kalender.ics):
// dort landet ein Download sonst in "Dateien" statt im Kalender
// (kalenderHerunterladen in src/kalender.js).
//
// Nur kommende Abende: gesehene stehen längst im Kalender oder gehören nicht
// mehr hinein. Uhrzeit und Link kommen aus dem Spielplan, sonst aus dem
// eigenen Vormerken; die Besetzung aus den Angaben des Hauses.

import { kalenderSammlung } from './kalender.js';

/**
 * Die Termine für kalenderSammlung.
 *
 * @param {object[]} abende   aufgelöste Einträge der Liste (listenAbende)
 * @param {object}   o
 * @param {object[]} [o.spielplan]  src/data/spielplan.js
 * @param {object[]} [o.plaene]     eigene vorgemerkte Abende (operaId, houseId, datum, zeit)
 * @param {Function} [o.hausAngaben] (houseId, operaId, datum) → Abend aus daten/besetzung
 */
export function listenTermine(abende, { spielplan = [], plaene = [], heute, hausAngaben = null } = {}) {
    return (abende || []).filter(a => a.datum >= heute).map(a => {
        const e = spielplan.find(z => z.werk === a.operaId && z.haus === a.houseId);
        const plan = (plaene || []).find(p => p.operaId === a.operaId && p.houseId === a.houseId && p.datum === a.datum);
        return {
            werk: a.opera,
            haus: a.haus,
            datum: a.datum,
            zeit: e?.zeiten?.[a.datum] || plan?.zeit || null,
            url: e?.url || '',
            besetzung: hausAngaben?.(a.houseId, a.operaId, a.datum) || null,
        };
    });
}

/** Die Datei – oder null, wenn kein Abend mehr kommt. */
export function listenKalender(list, abende, optionen = {}) {
    const termine = listenTermine(abende, optionen);
    if (!termine.length) return null;
    return kalenderSammlung(termine, { name: list?.name || 'OpernLog', jetzt: optionen.jetzt });
}

/** "opernlog-kosky-2026.ics" – nach dem Namen der Liste, ohne Umlaute und Zeichen. */
export function listenDateiname(list) {
    const kern = String(list?.name || '')
        .toLowerCase()
        .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 60).replace(/-+$/, '');
    return `opernlog-${kern || 'liste'}.ics`;
}
