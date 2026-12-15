// Eine geteilte Liste: opernlog.de/liste/<id> (vercel.json leitet hierher).
// Seit 15.12.2026, siehe api/_gemeinsam.mjs.
//
// Ohne Anmeldung zeigt die Datenbank nur öffentliche Listen (RLS auf lists:
// is_public oder die eigene). Eine private Liste ist hier also "nicht
// gefunden", nicht verraten.
//
// Bei Listen von Abenden (src/data/abendListe.js) kommt die Bewertung aus den
// Abenden des Besitzers – die sind ohnehin öffentlich, wie auf /abend/…. Die
// Regie vorgemerkter Abende steht nur in den Angaben der Häuser
// (daten/besetzung/, ausgeliefert unter opernlog.de); ohne sie fände eine
// "Kosky"-Liste ihre kommenden Abende hier nicht wieder.

import { operas } from '../src/data/operas.js';
import { operaHouses } from '../src/data/operaHouses.js';
import { ABEND_TYP, listenAbende, schluesselLesen } from '../src/data/abendListe.js';
import { ladeHausBesetzung, bekannterAbend } from '../src/data/hausBesetzung.js';
import { datumKurz, heuteIso } from '../src/utils.js';
import { spielplan } from '../src/data/spielplan.js';
import { listenKalender, listenTermine, listenDateiname } from '../src/listenKalender.js';
import { SEITE, UUID, maske, holen, katalogLaden, sterneZeichen, seite, nichtDa, antwort } from './_gemeinsam.mjs';

const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const ortZu = (haus) => haus?.city && !haus.name.includes(haus.city) ? haus.city : '';
const kuerzen = (text, n) => text.length > n ? `${text.slice(0, n - 3).trimEnd()}…` : text;

/**
 * Die Einträge einer Liste, fertig für die Seite: Name für die Vorschau,
 * Zeile für die Liste, Bild für og:image.
 */
export function listenEintraege(liste, { besuche = [], heute = heuteIso(), hausAngaben = bekannterAbend } = {}) {
    const items = liste?.items || [];
    if (liste?.type === ABEND_TYP) {
        return listenAbende(items, { besuche, heute, hausAngaben }).map(a => {
            const status = a.status === 'gesehen'
                ? (Number(a.besuch?.rating) > 0 ? sterneZeichen(a.besuch.rating) : 'gesehen')
                : a.status === 'kommt' ? 'vorgemerkt' : '';
            const ort = [datumKurz(a.datum), a.haus.name, a.regie && `Regie: ${a.regie}`].filter(Boolean).join(' · ');
            return {
                name: a.opera.title,
                bild: a.opera.image,
                zeile: `<a href="/oper/${encodeURIComponent(a.operaId)}/">${maske(a.opera.title)}</a> <span class="ort">${maske(ort)}</span>${status ? ` <span class="anzahl">${maske(status)}</span>` : ''}`,
            };
        });
    }
    if (liste?.type === 'houses') {
        return items.map(id => operaHouses.find(h => h.id === id)).filter(Boolean).map(h => ({
            name: h.name,
            bild: h.imageUrl,
            zeile: `<a href="/haus/${encodeURIComponent(h.id)}/">${maske(h.name)}</a>${ortZu(h) ? ` <span class="ort">${maske(ortZu(h))}</span>` : ''}`,
        }));
    }
    // Werke – und die Wunschliste, die auch Werke sammelt.
    return items.map(id => operas.find(o => o.id === id)).filter(Boolean).map(o => ({
        name: o.title,
        bild: o.image,
        zeile: `<a href="/oper/${encodeURIComponent(o.id)}/">${maske(o.title)}</a>${o.composer ? ` <span class="ort">${maske(o.composer)}</span>` : ''}`,
    }));
}

const ART = {
    [ABEND_TYP]: ['Abend', 'Abende'],
    houses: ['Haus', 'Häuser'],
    operas: ['Werk', 'Werke'],
    wishlist: ['Werk', 'Werke'],
};

/**
 * @param {number} [kommend]  kommende Abende einer Liste von Abenden: dann
 *   steht ein Knopf da, der sie alle in den Kalender bringt – auch für alle
 *   ohne Konto, die über den geteilten Link kommen.
 */
export function listenSeite({ liste, profil, eintraege, kommend = 0 }) {
    const name = profil?.username || 'Jemand';
    const [eins, viele] = ART[liste.type] || ['Eintrag', 'Einträge'];
    const anzahl = mehrzahl(eintraege.length, eins, viele);
    const beschreibungListe = String(liste.description ?? '').trim();
    const erste = eintraege.slice(0, 4).map(e => e.name).join(', ');
    const beschreibung = beschreibungListe
        ? `${kuerzen(beschreibungListe, 160)} – ${anzahl}, zusammengestellt von ${name} auf OpernLog.`
        : `${anzahl}${erste ? `: ${erste}${eintraege.length > 4 ? ' und mehr' : ''}` : ''}. Zusammengestellt von ${name} auf OpernLog.`;

    return seite({
        titel: `${liste.name} – eine Liste von ${name} | OpernLog`,
        beschreibung,
        url: `${SEITE}/liste/${liste.id}`,
        bild: eintraege.find(e => e.bild)?.bild,
        app: `/#/list/${liste.id}`,
        sofort: 'immer',
        inhalt: `
    <article class="liste-geteilt">
      <p class="unterzeile">Eine Liste von <strong>${maske(name)}</strong></p>
      <h1>${maske(liste.name)}</h1>
      ${beschreibungListe ? `<p class="unterzeile">${maske(beschreibungListe)}</p>` : ''}
      <h2>${maske(anzahl)}</h2>
      ${eintraege.length ? `<ul class="liste">
${eintraege.map(e => `        <li>${e.zeile}</li>`).join('\n')}
      </ul>` : '<p>Die Liste ist noch leer.</p>'}${kommend ? `
      <p class="weiter"><a class="knopf knopf--leise" href="/liste/${encodeURIComponent(liste.id)}/kalender.ics">${kommend === 1 ? 'In den Kalender' : `Alle ${kommend} in den Kalender`}</a></p>
      <p class="klein">${kommend === 1 ? 'Der kommende Abend' : `Die ${kommend} kommenden Abende`} als Kalenderdatei, mit Uhrzeit, Ort und Link zum Haus, soweit bekannt.</p>` : ''}
    </article>`,
    });
}

/** Die Angaben der Häuser, an denen die Liste Abende hat. Fehlt eine, fehlt nur die Regie. */
function hausAngabenLaden(liste, abruf) {
    const haeuser = [...new Set((liste.items || []).map(schluesselLesen).filter(Boolean).map(f => f.houseId))];
    const vonDerSeite = pfad => abruf(new URL(pfad, `${SEITE}/`).href);
    return Promise.all(haeuser.map(h => ladeHausBesetzung(h, { abruf: vonDerSeite }).catch(() => null)));
}

export async function seiteFuer(id, { abruf = fetch, heute = heuteIso() } = {}) {
    if (!UUID.test(id || '')) return antwort(nichtDa('Liste'), 404);
    const [liste] = await holen(`lists?id=eq.${id}&select=*`, { abruf });
    if (!liste) return antwort(nichtDa('Liste'), 404);
    const abende = liste.type === ABEND_TYP;
    const [profile, besuche] = await Promise.all([
        holen(`profiles?id=eq.${liste.user_id}&select=username`, { abruf }),
        abende ? holen(`visits?user_id=eq.${liste.user_id}&select=*`, { abruf }) : [],
        katalogLaden({ abruf }),
        abende && hausAngabenLaden(liste, abruf),
    ]);
    const eintraege = listenEintraege(liste, { besuche, heute });
    const kommend = abende ? listenTermine(listenAbende(liste.items, { heute }), { heute }).length : 0;
    return antwort(listenSeite({ liste, profil: profile[0], eintraege, kommend }));
}

/**
 * /liste/<id>/kalender.ics: alle kommenden Abende einer Liste in einer Datei
 * (src/listenKalender.js). Für iPhone und iPad, die eine Datei aus dem
 * Browser nicht in den Kalender bringen, wohl aber eine vom Server.
 */
export async function kalenderFuer(id, { abruf = fetch, heute = heuteIso(), jetzt = new Date(), plan = spielplan } = {}) {
    const keiner = (text) => new Response(text, {
        status: 404,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=60', 'X-Robots-Tag': 'noindex' },
    });
    if (!UUID.test(id || '')) return keiner('Liste nicht gefunden.');
    const [liste] = await holen(`lists?id=eq.${id}&select=*`, { abruf });
    if (!liste || liste.type !== ABEND_TYP) return keiner('Liste nicht gefunden.');
    await Promise.all([katalogLaden({ abruf }), hausAngabenLaden(liste, abruf)]);
    const abende = listenAbende(liste.items, { heute });
    const text = listenKalender(liste, abende, { spielplan: plan, heute, hausAngaben: bekannterAbend, jetzt });
    if (!text) return keiner('In dieser Liste kommt kein Abend mehr.');
    return new Response(text, {
        status: 200,
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': `inline; filename="${listenDateiname(liste)}"`,
            'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
            'X-Robots-Tag': 'noindex',
        },
    });
}

export default {
    async fetch(request) {
        const p = new URL(request.url).searchParams;
        const id = p.get('id');
        try {
            if (p.get('format') === 'ics') return await kalenderFuer(id);
            return await seiteFuer(id);
        } catch (e) {
            console.error('[liste]', e);
            return new Response('Gerade nicht erreichbar.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        }
    },
};
