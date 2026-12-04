// Die Platzhalter einer Mail und was hineinkommt – ohne Deno, damit die
// Tests es mit Node prüfen können (tests/unit/mailFelder.test.js).
//
// Eine Vorlage (vorlage.js) trägt Platzhalter wie %%NAME%% oder %%ABENDE%%.
// felderFuer() rechnet aus den Daten der Datenbank die Werte aus,
// einsetzen() setzt sie ein – im HTML maskiert, im Klartext nicht.

import { KATALOG } from './katalog.js';
import { monatsHtml, monatsText, monatsVorschau, monatsLink } from './monat.js';

/** Für HTML: Benutzernamen und Titel dürfen kein Markup einschleusen. */
export function maskieren(text) {
    return String(text).replace(/[&<>"']/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
}

/**
 * Setzt jeden %%SCHLUESSEL%% aus `felder` ein. Ein Platzhalter ohne Wert
 * bleibt nicht stehen, sondern wird leer – eine Mail mit "%%HAUS%%" darin
 * wäre schlimmer als eine Lücke.
 *
 * Schlüssel auf _HTML sind schon fertiges HTML und kommen unverändert hinein
 * (seit 4.12.2026 für die Monatsmail, monat.js maskiert jeden Wert darin).
 * Nur felderFuer() legt solche Schlüssel an, nie die Datenbank.
 */
export function einsetzen(text, felder, { html = false } = {}) {
    return String(text).replace(/%%([A-Z_]+)%%/g, (_, k) => {
        const wert = felder[k] ?? '';
        if (!html) return String(wert);
        return k.endsWith('_HTML') ? String(wert) : maskieren(wert);
    });
}

const zahlwort = (n, eins, mehr) => (Number(n) === 1 ? eins : mehr);

/** 4.5 → "★★★★½"; ohne Bewertung leer. */
export function sterne(wert) {
    const n = Math.round(Number(wert) * 2) / 2;
    if (!(n > 0)) return '';
    return '★'.repeat(Math.floor(n)) + (n % 1 ? '½' : '');
}

/** "2026-10-03" → "3. Oktober 2026" */
export function datumLang(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '';
    const monate = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    return `${Number(m[3])}. ${monate[Number(m[2]) - 1]} ${m[1]}`;
}

// Wohin der Knopf einer Mail führt, und welche Mails dabei anmelden: die zur
// Freundschaftsanfrage und zum Saisonrückblick (seit 23.11.2026). Die
// Erinnerung an leere Konten nicht – wer eine Woche nach der Registrierung
// nichts eingetragen hat, soll nicht per Link in ein Konto kommen, das er
// vielleicht gar nicht mehr will.
export const ADRESSE_APP = 'https://opernlog.de';
const STELLEN = { anfrage: '#/', erinnerung: '#/', saison: '#/season', monat: '#/' };
export const MIT_ANMELDUNG = new Set(['anfrage', 'saison']);

/**
 * Der Link hinter dem Knopf. Mit Einmal-Code führt er über #/mail, das den
 * Code einlöst und dann zur Stelle springt (src/mailAnmeldung.js); ohne
 * direkt dorthin. Der Code steht im #-Teil: der geht an keinen Server.
 */
export function knopfLink(art, code = null) {
    const stelle = STELLEN[art] || '#/';
    if (!code || !/^[A-Za-z0-9_-]{8,200}$/.test(code)) return `${ADRESSE_APP}/${stelle}`;
    return `${ADRESSE_APP}/#/mail?${new URLSearchParams({ code, weiter: stelle })}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Der Link zum Abbestellen der Monatsmail, ohne Anmeldung (src/pages/
 * Abbestellen.js). Der Schlüssel steht im #-Teil: der geht an keinen Server,
 * und wer die Mail nur vorab prüft (Virenscanner), bestellt nichts ab.
 */
export function abbestellLink(token) {
    return UUID.test(String(token || '')) ? `${ADRESSE_APP}/#/abbestellen?t=${String(token).toLowerCase()}` : `${ADRESSE_APP}/#/einstellungen`;
}

const werkTitel = (id, ersatz) => KATALOG.werke[id] || ersatz || 'Ein Opernabend';
const hausName = (id, ersatz) => KATALOG.haeuser[id] || ersatz || '';

/**
 * Die Werte für eine Mail.
 * @param {string} art      'anfrage', 'erinnerung', 'saison' oder 'monat'
 * @param {object} daten    Antwort der Datenbankfunktion (mail_*_daten);
 *                          bei 'monat' dazu `inhalt` aus monatsInhalt()
 * @param {object} [o]
 * @param {string|null} [o.code]  Einmal-Code für den Knopf (nur MIT_ANMELDUNG)
 * @returns {Record<string, string>}
 */
export function felderFuer(art, daten, { code = null } = {}) {
    const name = String(daten?.name || (art === 'anfrage' ? 'Jemand' : 'Opernfan')).slice(0, 60);
    const LINK = knopfLink(art, MIT_ANMELDUNG.has(art) ? code : null);
    if (art === 'monat') {
        const inhalt = daten.inhalt;
        return {
            NAME: name,
            // Ohne Einmal-Code: die Monatsmail meldet nicht an. Sie wird eher
            // weitergeleitet ("schau, wer im Dezember singt").
            LINK: monatsLink(inhalt),
            MONAT: inhalt.monatsName,
            VORSCHAU: monatsVorschau(inhalt),
            INHALT_HTML: monatsHtml(inhalt, KATALOG.haeuser),
            INHALT_TEXT: monatsText(inhalt),
            ABBESTELLEN: abbestellLink(daten.token),
        };
    }
    if (art !== 'saison') return { NAME: name, LINK };

    const abende = Number(daten.abende) || 0;
    const haeuser = Number(daten.haeuser) || 0;
    const werke = Number(daten.werke) || 0;
    const erstmals = Number(daten.erstmals) || 0;
    const abend = daten.abend || {};
    const haus = daten.haus || {};
    const ort = [hausName(abend.haus, abend.haus_name), datumLang(abend.datum)].filter(Boolean).join(' · ');
    return {
        NAME: name,
        LINK,
        SAISON: String(daten.saison || ''),
        ABENDE: String(abende),
        ABENDE_WORT: zahlwort(abende, 'Abend', 'Abende'),
        HAEUSER: String(haeuser),
        HAEUSER_WORT: zahlwort(haeuser, 'Haus', 'Häuser'),
        WERKE: String(werke),
        WERKE_WORT: zahlwort(werke, 'Werk', 'Werke'),
        // Nur wenn es welche gab – "davon 0 zum ersten Mal" klingt nach Tadel.
        ERSTMALS: erstmals === 0 ? ''
            : erstmals === werke ? (werke === 1 ? 'Zum ersten Mal gesehen.' : 'Alle zum ersten Mal gesehen.')
                : `Davon ${erstmals} zum ersten Mal gesehen.`,
        ABEND_WERK: werkTitel(abend.werk, abend.werk_titel),
        ABEND_ORT: ort,
        ABEND_STERNE: sterne(abend.sterne),
        HAUS: hausName(haus.haus, haus.haus_name) || 'deinem Lieblingshaus',
        HAUS_ABENDE: `${Number(haus.abende) || 0} ${zahlwort(haus.abende, 'Abend', 'Abende')}`,
    };
}
