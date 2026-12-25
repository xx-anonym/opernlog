// Einstellungen (#/einstellungen, seit 1.12.2026).
//
// Vorher stand all das im Fenster "Profil bearbeiten", unter Name, Bio und
// Bild: wer Freundschaftsanfragen darf, Mitteilungen, E-Mails, Passkeys, die
// eigenen Daten, Abmelden, Konto löschen. Niemand sucht Mitteilungen unter
// "Profil bearbeiten". Jetzt eine eigene Seite, erreichbar über das Zahnrad
// im eigenen Profil; "Profil bearbeiten" behält nur, was man von außen sieht.
//
// Gestaltung wie zuvor im Fenster: schlichte Zeilen, keine Kästen, keine
// Erklärabsätze (Jonas, 27.09.2026).

import { store } from '../store/store.js';
import * as sb from '../store/supabase.js';
import { icon } from '../components/Icon.js';
import { runWithFeedback } from '../components/Toast.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { escapeHTML, nachDemAbmelden, supportMailLink } from '../utils.js';
import { kontoLoeschModal } from '../components/KontoLoeschen.js';
import { passkeyBereich } from '../components/Passkeys.js';
import { datenExportBereich } from '../components/DatenExport.js';
import { mitteilungenBereich } from '../components/Mitteilungen.js';
import { mailBereich, monatsmailBereich } from '../components/MailEinstellungen.js';
import { passkeysMoeglich } from '../passkey.js';
import { seenOperaList } from '../data/seenOperas.js';
import { VERSION } from '../version.js';

const ANFRAGEN_WAHL = [
    ['everyone', 'Jeder kann anfragen'],
    ['link_only', 'Nur über Einladungslink'],
    ['nobody', 'Niemand'],
];

export function EinstellungenPage() {
    const page = document.createElement('div');
    // Ohne fade-in: das Einblenden von unten ließ die Seite beim Öffnen
    // ruckeln (Jonas, 1.12.2026). Sie steht sofort da, wie das Profil.
    page.className = 'page page--einstellungen';
    const user = store.getCurrentUser();
    const mitKonto = !!store.isConfigured && !!store.isCloud;

    page.innerHTML = `
      ${zurueckLink('#/profile/user-me')}
      <div class="page-header">
        <h1 class="page-header__title">${icon('settings')}Einstellungen</h1>
      </div>
      <div class="einstellungen" id="einstellungen"></div>`;
    const ziel = page.querySelector('#einstellungen');

    if (mitKonto) {
        // Erst zeigen, wenn alle Bereiche ihren Stand kennen: sonst wuchs die
        // Seite beim Öffnen Stück für Stück, weil jeder Bereich einzeln beim
        // Server nachfragt (Jonas, 1.12.2026). Spätestens nach gut einer
        // Sekunde erscheint sie trotzdem – ein hängendes Netz soll sie nicht
        // verstecken.
        ziel.classList.add('einstellungen--wartet');
        ziel.appendChild(anfragenBereich());

        // Mitteilungen zuerst: sie betreffen den Alltag, Passkeys braucht
        // man selten. Kann der Browser keine, bleibt der Bereich weg.
        const mitteilungen = mitteilungenBereich();
        if (mitteilungen) ziel.appendChild(mitteilungen);

        // Mails gelten fürs Konto, nicht fürs Gerät – deshalb gleich darunter,
        // aber auch dann, wenn der Browser keine Push-Mitteilungen kann.
        ziel.appendChild(mailBereich());
        // Die Monatsmail gleich darunter (seit 4.12.2026): auch eine Mail,
        // aber nur, wer sie einschaltet.
        ziel.appendChild(monatsmailBereich());

        // Passkeys nur in Browsern, die WebAuthn können. Sonst stünde da ein
        // Knopf, der beim Drücken bloß "geht nicht" sagt.
        if (passkeysMoeglich() && user?.id) ziel.appendChild(passkeyBereich(user.id));

        ziel.appendChild(abmeldenBereich());

        // Die eigenen Daten als Datei, direkt über dem Löschen: wer geht, will
        // sie oft vorher mitnehmen.
        ziel.appendChild(datenExportBereich());
        ziel.appendChild(loeschenBereich(user));

        const bereit = [...ziel.children].map(el => el.bereit).filter(Boolean);
        const spaetestens = new Promise(r => setTimeout(r, 1200));
        Promise.race([Promise.allSettled(bereit), spaetestens])
            .then(() => ziel.classList.remove('einstellungen--wartet'));
    }

    const links = document.createElement('p');
    links.className = 'rechtstext-zeile';
    links.innerHTML = `
      <a class="rechtstext-link" href="/ueber/">Über OpernLog</a>
      <a class="rechtstext-link" href="${escapeHTML(supportMailLink())}">Feedback</a>
      <a class="rechtstext-link" href="#/datenschutz">Datenschutz</a>
      <a class="rechtstext-link" href="#/bildnachweise">Bildnachweise</a>`;
    ziel.appendChild(links);
    ziel.appendChild(versionsZeile());

    return page;
}

/**
 * Die Versionsnummer, klein unter allem. Fünfmal kurz nacheinander angetippt
 * öffnet sie das versteckte Laufspiel (src/spiel/ZuSpaet.js).
 */
function versionsZeile() {
    const zeile = document.createElement('p');
    zeile.className = 'einstellungen__version';
    zeile.textContent = `Version ${VERSION}`;
    let tipps = [];
    zeile.addEventListener('click', () => {
        const jetzt = Date.now();
        tipps = [...tipps.filter(t => jetzt - t < 3000), jetzt];
        if (tipps.length < 5) return;
        tipps = [];
        import('../spiel/ZuSpaet.js').then(m => m.zuSpaetOeffnen()).catch(() => {});
    });
    return zeile;
}

/** Wer Freundschaftsanfragen schicken darf – gespeichert, sobald gewählt. */
function anfragenBereich() {
    const bereich = document.createElement('section');
    bereich.className = 'konto-abschnitt anfragen-einstellung';
    bereich.innerHTML = `
      <div class="konto-abschnitt__kopf">
        <label class="konto-abschnitt__titel" for="editPrivacy">${icon('users')}Freundschaftsanfragen</label>
        <select class="privacy-select" id="editPrivacy" disabled>
          ${ANFRAGEN_WAHL.map(([wert, text]) => `<option value="${wert}">${text}</option>`).join('')}
        </select>
      </div>`;
    const wahl = bereich.querySelector('#editPrivacy');
    let gespeichert = 'everyone';

    bereich.bereit = sb.getFriendRequestPrivacy(store._profile?.id)
        .then(wert => { gespeichert = wert; wahl.value = wert; })
        .catch(e => console.error('[Anfragen-Einstellung laden]', e))
        .finally(() => { wahl.disabled = false; });

    wahl.addEventListener('change', async () => {
        wahl.disabled = true;
        const ok = await runWithFeedback(() => sb.updateFriendRequestPrivacy(wahl.value),
            { success: 'Gespeichert', failure: 'Die Einstellung ließ sich nicht speichern' });
        if (ok) gespeichert = wahl.value;
        else wahl.value = gespeichert;
        wahl.disabled = false;
    });
    return bereich;
}

/** Abmelden: nur dieses Gerät. Wer sich abmeldet, will wiederkommen. */
function abmeldenBereich() {
    const bereich = document.createElement('div');
    bereich.className = 'einstellungen__abmelden';
    bereich.innerHTML = '<button type="button" class="btn btn--outline btn--sm" id="logoutBtn">Abmelden</button>';
    bereich.querySelector('#logoutBtn').addEventListener('click', async () => {
        // Ohne Netz geloggte Besuche liegen nur auf diesem Gerät. Erst ein
        // Versuch, sie hochzuschicken; bleibt etwas übrig, wird gefragt.
        await store.ausstehendeUebertragen().catch(() => {});
        const wartend = store.getAusstehendeBesuche().length;
        if (wartend && !confirm(`${wartend === 1 ? 'Ein Besuch ist' : `${wartend} Besuche sind`} noch nicht übertragen `
            + `und ${wartend === 1 ? 'ginge' : 'gingen'} beim Abmelden verloren. Trotzdem abmelden?`)) return;
        await store.logout();
        nachDemAbmelden();
    });
    return bereich;
}

/** Konto löschen: zuunterst. Das eigentliche Löschen verlangt im nächsten Fenster den abgetippten Namen. */
function loeschenBereich(user) {
    const bereich = document.createElement('div');
    bereich.className = 'konto-loeschen';
    bereich.innerHTML = `
      <button class="btn btn--ghost btn--sm konto-loeschen__knopf" id="deleteAccountBtn">Konto löschen</button>
      <p class="form-hint">Endgültig, mit allem, was du geloggt hast.</p>`;
    bereich.querySelector('#deleteAccountBtn').addEventListener('click', () => {
        const besuche = store.getVisitsByUser('user-me');
        document.body.appendChild(kontoLoeschModal(user?.name || '', {
            abende: besuche.length,
            markierungen: seenOperaList(besuche, store.getSeenOperas()).filter(e => e.markiert && e.abende === 0).length,
            listen: store.getListsByUser('user-me').length,
        }));
    });
    return bereich;
}
