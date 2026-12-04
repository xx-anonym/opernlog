// E-Mails auf der Seite Einstellungen: ob bei einer neuen
// Freundschaftsanfrage eine Mail kommt.
//
// Anders als die Push-Mitteilungen gilt das fürs Konto, nicht fürs Gerät.
// Eingeschaltet ist es, solange niemand es abschaltet (supabase/migrations/
// mail_anfrage_migration.sql); verschickt wird von der Edge Function
// mail-senden. Jede dieser Mails verweist hierher.

import * as sb from '../store/supabase.js';
import { store } from '../store/store.js';
import { icon } from './Icon.js';

const STANDARD = {
    istAn: () => sb.mailBeiAnfrage(),
    setzen: (an) => sb.mailBeiAnfrageSetzen(an),
};

/**
 * @param {object} [dienste] für Tests austauschbar
 * @returns {HTMLElement}
 */
export function mailBereich(dienste = {}) {
    const d = { ...STANDARD, ...dienste };

    const bereich = document.createElement('section');
    bereich.className = 'mail-einstellungen konto-abschnitt';
    bereich.innerHTML = `
      <div class="konto-abschnitt__kopf">
        <h3 class="konto-abschnitt__titel">${icon('mail')}E-Mails</h3>
        <div class="mitteilungen__knoepfe mail-einstellungen__knoepfe"></div>
      </div>
      <p class="mail-einstellungen__stand konto-abschnitt__stand" aria-live="polite"></p>
      <p class="auth-error mitteilungen__fehler mail-einstellungen__fehler" hidden></p>`;

    const stand = bereich.querySelector('.mail-einstellungen__stand');
    const fehlerEl = bereich.querySelector('.mail-einstellungen__fehler');
    const knoepfe = bereich.querySelector('.mail-einstellungen__knoepfe');
    const zeigeFehler = (text) => { fehlerEl.textContent = text || ''; fehlerEl.hidden = !text; };

    function zeige(an) {
        stand.textContent = an
            ? 'Du bekommst eine Mail bei einer neuen Freundschaftsanfrage und einmal im Jahr zu deinem Saisonrückblick.'
            : 'Keine Mails zu Freundschaftsanfragen und zum Saisonrückblick.';
        knoepfe.innerHTML = `<button type="button" class="btn btn--ghost btn--sm" id="mailAnfrageBtn">${an ? 'Ausschalten' : 'Einschalten'}</button>`;
        const knopf = knoepfe.querySelector('#mailAnfrageBtn');
        knopf.addEventListener('click', async () => {
            zeigeFehler('');
            knopf.disabled = true;
            try {
                await d.setzen(!an);
                zeige(!an);
            } catch (err) {
                console.error('Mail-Einstellung speichern', err);
                zeigeFehler(err?.userMessage || 'Ließ sich nicht speichern. Bitte versuch es noch einmal.');
                knopf.disabled = false;
            }
        });
    }

    stand.textContent = 'Wird geprüft …';
    // Fertig, wenn der Stand feststeht (siehe Passkeys.js).
    bereich.bereit = Promise.resolve().then(() => d.istAn())
        .then(an => zeige(an !== false))
        .catch(err => {
            // Ohne Stand lieber keinen Knopf: er schaltete womöglich das
            // Gegenteil dessen, was eingestellt ist.
            console.error('Mail-Einstellung lesen', err);
            stand.textContent = 'Ließ sich gerade nicht laden.';
        });

    return bereich;
}

// ── Monatsmail (seit 4.12.2026) ──────────────────────────────────────────
// Eine eigene Zeile darunter: anders als die Mails oben ist sie aus, bis man
// sie einschaltet (supabase/migrations/monatsmail_migration.sql). Der Stand
// nennt das Stammhaus, nach dem sie sich richtet – ohne eins bliebe sie leer.

const MONAT_STANDARD = {
    istAn: () => sb.monatsmailAn(),
    setzen: (an) => sb.monatsmailSetzen(an),
    stammhaus: () => {
        const name = store.getStats('user-me')?.topHouse;
        return name && name !== '-' ? name : '';
    },
};

/** Der Satz unter "Monatsmail", je nach Stand. */
export function monatsmailStand(an, stammhaus) {
    if (!an) return 'Am Monatsanfang eine Mail: wann Personen, denen du folgst, in deiner Nähe auftreten, und was an deinem Stammhaus läuft.';
    return stammhaus
        ? `Kommt am Monatsanfang – mit dem Spielplan von ${stammhaus}. Das Stammhaus wählst du unter „Profil bearbeiten“.`
        : 'Kommt am Monatsanfang. Wähle unter „Profil bearbeiten“ ein Stammhaus, sonst bleibt sie oft leer.';
}

/**
 * @param {object} [dienste] für Tests austauschbar
 * @returns {HTMLElement}
 */
export function monatsmailBereich(dienste = {}) {
    const d = { ...MONAT_STANDARD, ...dienste };

    const bereich = document.createElement('section');
    bereich.className = 'monatsmail-einstellung konto-abschnitt';
    bereich.innerHTML = `
      <div class="konto-abschnitt__kopf">
        <h3 class="konto-abschnitt__titel">${icon('calendar')}Monatsmail</h3>
        <div class="mitteilungen__knoepfe monatsmail-einstellung__knoepfe"></div>
      </div>
      <p class="monatsmail-einstellung__stand konto-abschnitt__stand" aria-live="polite"></p>
      <p class="auth-error mitteilungen__fehler monatsmail-einstellung__fehler" hidden></p>`;

    const stand = bereich.querySelector('.monatsmail-einstellung__stand');
    const fehlerEl = bereich.querySelector('.monatsmail-einstellung__fehler');
    const knoepfe = bereich.querySelector('.monatsmail-einstellung__knoepfe');
    const zeigeFehler = (text) => { fehlerEl.textContent = text || ''; fehlerEl.hidden = !text; };

    function zeige(an) {
        stand.textContent = monatsmailStand(an, d.stammhaus());
        knoepfe.innerHTML = `<button type="button" class="btn btn--ghost btn--sm" id="monatsmailBtn">${an ? 'Ausschalten' : 'Einschalten'}</button>`;
        const knopf = knoepfe.querySelector('#monatsmailBtn');
        knopf.addEventListener('click', async () => {
            zeigeFehler('');
            knopf.disabled = true;
            try {
                await d.setzen(!an);
                zeige(!an);
            } catch (err) {
                console.error('Monatsmail speichern', err);
                zeigeFehler(err?.userMessage || 'Ließ sich nicht speichern. Bitte versuch es noch einmal.');
                knopf.disabled = false;
            }
        });
    }

    stand.textContent = 'Wird geprüft …';
    bereich.bereit = Promise.resolve().then(() => d.istAn())
        .then(an => zeige(an === true))
        .catch(err => {
            console.error('Monatsmail lesen', err);
            stand.textContent = 'Ließ sich gerade nicht laden.';
        });

    return bereich;
}

// ── Einmal fragen, nach dem Folgen ───────────────────────────────────────
// Wer jemandem folgt, wird einmal gefragt, ob er die Monatsmail will – unter
// dem Knopf "Du folgst", knapp, mit Ja und Nein (Konzept vom 4.12.2026).
// Gefragt wird je Gerät nur einmal, auch wenn man nicht antwortet; wer sie
// schon hat, wird gar nicht gefragt.

export const MONATSMAIL_GEFRAGT = 'opernlog:monatsmail-gefragt';

/**
 * @param {HTMLElement} nach  der Knopf, unter dem die Frage erscheint
 * @param {object} [dienste] für Tests austauschbar
 * @returns {Promise<HTMLElement|null>} die Frage, oder null, wenn nicht gefragt wird
 */
export async function monatsmailFragen(nach, dienste = {}) {
    const d = { ...MONAT_STANDARD, speicher: () => globalThis.localStorage, ...dienste };
    try {
        if (d.speicher()?.getItem(MONATSMAIL_GEFRAGT)) return null;
    } catch {
        return null;
    }
    let an;
    try { an = await d.istAn(); } catch { return null; }
    if (an || !nach?.isConnected || nach.parentElement?.querySelector('.monatsmail-frage')) return null;
    try { d.speicher()?.setItem(MONATSMAIL_GEFRAGT, new Date().toISOString()); } catch { /* dann eben beim nächsten Mal noch einmal */ }

    const frage = document.createElement('div');
    frage.className = 'monatsmail-frage fade-in';
    frage.innerHTML = `
      <p class="monatsmail-frage__text">Am Monatsanfang per Mail erfahren, wann Personen, denen du folgst, in deiner Nähe auftreten?</p>
      <div class="monatsmail-frage__knoepfe">
        <button type="button" class="btn btn--outline btn--sm" data-antwort="ja">Ja, gern</button>
        <button type="button" class="btn btn--ghost btn--sm" data-antwort="nein">Nein danke</button>
      </div>`;
    frage.addEventListener('click', async (e) => {
        const knopf = e.target.closest('button[data-antwort]');
        if (!knopf) return;
        if (knopf.dataset.antwort === 'nein') { frage.remove(); return; }
        frage.querySelectorAll('button').forEach(b => { b.disabled = true; });
        const text = frage.querySelector('.monatsmail-frage__text');
        try {
            await d.setzen(true);
            text.textContent = 'Monatsmail ist an. Abbestellen geht mit einem Klick in jeder Mail.';
        } catch (err) {
            console.error('Monatsmail einschalten', err);
            text.textContent = 'Ließ sich gerade nicht einschalten – unter Profil → Einstellungen → E-Mails geht es auch.';
        }
        frage.querySelector('.monatsmail-frage__knoepfe').remove();
    });
    nach.insertAdjacentElement('afterend', frage);
    return frage;
}
