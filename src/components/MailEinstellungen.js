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
// Eine eigene Zeile darunter, unabhängig von den Mails oben. Wie diese an,
// bis man sie ausschaltet (seit dem Abend des 4.12.2026, monatsmail_vorgabe_an_
// migration.sql). Der Stand nennt das Stammhaus, nach dem sie sich richtet.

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
        ? `Kommt am Monatsanfang – mit dem Spielplan deines Stammhauses (${stammhaus}). Du wählst es unter „Profil bearbeiten“.`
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
