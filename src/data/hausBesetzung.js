// Dirigat, Regie und Besetzung, wie das Haus sie für einen Abend angibt
// (Beta, seit 23.11.2026). Gelesen von tests/werkzeug/besetzung-lesen.mjs
// nach daten/besetzung/<haus>.json – Bayerische Staatsoper, Oper Leipzig,
// Semperoper, Komische Oper, Staatsoper, Deutsche Oper Berlin, Oper Frankfurt, Hamburgische
// Staatsoper und Staatstheater Mainz, die das je Vorstellung veröffentlichen
// (Mainz je Produktion, mit den Abenden der Zweitbesetzung).
//
// "Besuch loggen" lädt die Datei erst, wenn Haus, Werk und Datum gewählt
// sind, und schlägt daraus vor wie aus den Einträgen anderer Besucher
// (mitwirkendeVorschlag in besetzung.js) – als Knopf, nie von selbst.

import { besetzungsZeile } from './besetzung.js';

export const HAEUSER_MIT_BESETZUNG = ['bayerische-staatsoper', 'oper-leipzig', 'semperoper', 'komische-oper-berlin', 'staatsoper-berlin', 'deutsche-oper-berlin', 'oper-frankfurt', 'hamburgische-staatsoper', 'staatstheater-mainz', 'wiener-staatsoper', 'opernhaus-zuerich', 'oper-koeln', 'staatstheater-stuttgart', 'niedersaechsische-staatsoper', 'wuerttembergische-staatstheater', 'nationaltheater-mannheim', 'volksoper-wien', 'badisches-staatstheater', 'dnt-weimar', 'oper-halle', 'staatstheater-braunschweig', 'theater-essen', 'festspielhaus-baden-baden', 'grand-theatre-geneve', 'oper-graz', 'tiroler-landestheater', 'theater-bielefeld', 'buehnen-bern', 'theater-krefeld-mg', 'gaertnerplatztheater', 'theater-bonn', 'theater-luebeck', 'oper-chemnitz', 'deutsche-oper-am-rhein', 'oper-dortmund', 'theater-wuppertal', 'musiktheater-linz', 'staatstheater-darmstadt', 'staatstheater-nuernberg', 'theater-ulm', 'theater-flensburg', 'nordharzer-staedtebundtheater', 'theater-hagen', 'theater-heidelberg', 'landestheater-coburg', 'theater-koblenz', 'theater-aachen', 'theater-trier', 'luzerner-theater', 'theater-st-gallen', 'staatstheater-meiningen'];
export const BESETZUNG_ORDNER = 'daten/besetzung';

const geladen = new Map();
// Was schon da ist, ohne Warten – für die Kalenderdatei, die beim Antippen
// sofort entstehen muss (src/kalender.js, seit 27.11.2026).
const fertig = new Map();

/** Die Datei eines Hauses, oder null (kein solches Haus, kein Netz, kaputt). */
export function ladeHausBesetzung(hausId, { abruf = (...a) => fetch(...a) } = {}) {
    if (!HAEUSER_MIT_BESETZUNG.includes(hausId)) return Promise.resolve(null);
    if (!geladen.has(hausId)) {
        geladen.set(hausId, (async () => {
            try {
                const r = await abruf(`./${BESETZUNG_ORDNER}/${encodeURIComponent(hausId)}.json`);
                if (!r.ok) return null;
                const d = await r.json();
                const ok = d && typeof d.abende === 'object' ? d : null;
                if (ok) fertig.set(hausId, ok);
                return ok;
            } catch {
                geladen.delete(hausId);   // ohne Netz: beim nächsten Mal noch einmal
                return null;
            }
        })());
    }
    return geladen.get(hausId);
}

/**
 * Was das Haus für diesen Abend angibt, wie in der Datei ({ dirigent, regie,
 * besetzung: [{ rolle, name }] }) – nur wenn die Datei schon geladen ist,
 * sonst null. Vorher ladeHausBesetzung() anstoßen, etwa beim Zeichnen der Seite.
 */
export function bekannterAbend(hausId, werkId, datum) {
    return fertig.get(hausId)?.abende?.[`${werkId}|${datum}`] || null;
}

/**
 * Der Abend in der Form eines Besuchs ({ conductor, director, castList }),
 * wie ihn mitwirkendeVorschlag erwartet – oder null.
 */
export function hausAbend(daten, werkId, datum) {
    const a = daten?.abende?.[`${werkId}|${datum}`];
    if (!a) return null;
    const besetzung = Array.isArray(a.besetzung) ? a.besetzung.filter(p => p?.name) : [];
    const eintrag = {
        conductor: String(a.dirigent || ''),
        director: String(a.regie || ''),
        castList: besetzung.map(p => besetzungsZeile({ name: String(p.name), rolle: String(p.rolle || '') })).join('\n'),
    };
    return eintrag.conductor || eintrag.director || eintrag.castList ? eintrag : null;
}

/** Für "Besuch loggen": was das Haus für diesen Abend angibt, oder null. */
export async function hausMitwirkende({ houseId, operaId, date }, optionen) {
    const daten = await ladeHausBesetzung(houseId, optionen);
    return hausAbend(daten, operaId, date);
}
