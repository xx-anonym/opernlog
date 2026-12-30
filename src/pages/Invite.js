// Invite-Seite – Einladungslinks generieren & akzeptieren
import * as sb from '../store/supabase.js';
import { showError } from '../components/Toast.js';
import { icon } from '../components/Icon.js';
import { brandMarkSVG } from '../data/brandMark.js';
import { getSession } from '../store/supabase.js';
import { store } from '../store/store.js';
import { AuthPage } from './Auth.js';
import { escapeHTML, copyToClipboard} from '../utils.js';
import { einladungMerken, einladungVergessen, endgueltigGescheitert, einladungsLink } from '../einladung.js';
import { zurueckLink } from '../components/ZurueckLink.js';

/**
 * @param {string|null} code
 * @param {object} [o]
 * @param {(weiter: () => void) => void} [o.nachAnmeldung]  fragt neue Konten
 *   erst nach ihrem Namen (main.js); danach öffnet die Einladung sich neu
 */
export function InvitePage(code, { nachAnmeldung = (weiter) => weiter() } = {}) {
  const page = document.createElement('div');
  page.className = 'page invite-page fade-in';

  if (code) {
    // Accepting an invite – check auth first
    initAcceptFlow(page, code, nachAnmeldung);
  } else {
    // Generating an invite
    renderGenerateInvite(page);
  }

  return page;
}

async function initAcceptFlow(page, code, nachAnmeldung) {
  const session = await getSession();

  if (session) {
    // Logged in → accept directly
    renderAcceptInvite(page, code);
  } else {
    // Erst anmelden oder registrieren. Der Code wird gemerkt: endet die
    // Anmeldung woanders – Google, ein Neuladen, die App am iPhone –, nimmt
    // main.js die Einladung dort an (src/einladung.js).
    einladungMerken(code);
    renderAuthThenAccept(page, code, nachAnmeldung);
  }
}

function renderAuthThenAccept(page, code, nachAnmeldung) {
  // Show a header explaining the invite, then the full auth form below
  const header = document.createElement('div');
  header.className = 'invite-auth-header';
  header.innerHTML = `
      <div class="auth-container" style="margin-bottom: 0; padding-bottom: 0;">
        <div style="text-align:center; margin-bottom: 1rem;">
          <span class="auth-logo" style="margin: 0 auto 8px;">${brandMarkSVG()}</span>
          <h2 style="margin: 0.5rem 0;">Du wurdest eingeladen!</h2>
          <p class="text-muted">Melde dich an oder erstelle ein Konto, um die Einladung anzunehmen.</p>
        </div>
      </div>
    `;
  page.appendChild(header);

  // Render the standard AuthPage with a callback that processes the invite
  const authPage = AuthPage(() => nachAnmeldung(async () => {
    await store.refreshSession();
    // Clear and show invite processing
    page.innerHTML = '';
    renderAcceptInvite(page, code);
  }));

  page.appendChild(authPage);
}

async function renderAcceptInvite(page, code) {
  page.innerHTML = `
    <div class="auth-container">
      <div class="auth-header">
        <span class="auth-logo">${brandMarkSVG()}</span>
        <h1>Einladung</h1>
        <p class="auth-subtitle">Du wurdest zu OpernLog eingeladen!</p>
      </div>
      <div class="invite-status">
        <div class="spinner"></div>
        <p>Einladung wird verarbeitet...</p>
      </div>
    </div>
  `;

  try {
    // Der Name des Einladenden kommt aus dessen Profil, und das Profil
    // schreibt jeder selbst. Unmaskiert lief ein Name wie
    // <img onerror="…"> hier im Browser des Eingeladenen als Code.
    const result = await sb.acceptInvite(code);
    const statusEl = page.querySelector('.invite-status');
    if (result.success || endgueltigGescheitert(result.error)) einladungVergessen();

    if (result.success) {
      statusEl.innerHTML = `
        <div class="invite-success">
          <span class="status-glyph status-glyph--ok">${icon('checkCircle')}</span>
          <h2>Verbunden!</h2>
          <p>Du folgst jetzt <strong>${escapeHTML(result.friend?.username || 'deinem Freund')}</strong> und sie/er folgt dir.</p>
          <a href="#/community" class="btn btn--primary btn--lg">Zu Freunde</a>
        </div>
      `;
    } else {
      statusEl.innerHTML = `
        <div class="invite-error">
          <span class="status-glyph status-glyph--error">${icon('xCircle')}</span>
          <h2>Fehler</h2>
          <p>${escapeHTML(result.error)}</p>
          <a href="#/" class="btn btn--primary btn--lg">Zur Startseite</a>
        </div>
      `;
    }
  } catch (err) {
    console.error('Accept invite error:', err);
    page.querySelector('.invite-status').innerHTML = `
      <div class="invite-error">
        <span class="status-glyph status-glyph--error">${icon('xCircle')}</span>
        <h2>Fehler</h2>
        <p>${escapeHTML(err.message)}</p>
        <a href="#/" class="btn btn--primary btn--lg">Zur Startseite</a>
      </div>
    `;
  }
}

async function renderGenerateInvite(page) {
  // Zurück führt zu den Freunden, von dort kommt man her ("Freunde
  // einladen"). Fehlte bis 15.11.2026 – am Handy hing man hier fest.
  page.innerHTML = `
    ${zurueckLink('#/community')}
    <div class="page-header">
      <h1 class="page-header__title">${icon('link')}Freunde einladen</h1>
      <p class="page-header__subtitle">Teile deinen persönlichen Einladungslink</p>
    </div>

    <div class="invite-card">
      <div class="invite-card__icon">${icon('mail')}</div>
      <h2>Einladungslink erstellen</h2>
      <p class="text-muted">Erstelle einen Link und teile ihn mit Freunden. Sie können damit sofort deinem Profil folgen.</p>
      <button id="generateBtn" class="btn btn--primary btn--lg">Link erstellen</button>
      
      <div id="inviteResult" style="display:none">
        <div class="invite-link-box">
          <input type="text" id="inviteLink" readonly class="invite-link-input" />
          <button id="copyBtn" class="btn btn--accent">${icon('clipboard')} Kopieren</button>
        </div>
        <p class="invite-hint">${icon('calendar', { className: 'icon--meta' })}Der Link ist 30 Tage gültig</p>
      </div>
    </div>

    <div class="invite-info">
      <h3>So funktioniert's</h3>
      <div class="invite-steps">
        <div class="invite-step">
          <span class="invite-step__number">1</span>
          <p>Erstelle einen Einladungslink</p>
        </div>
        <div class="invite-step">
          <span class="invite-step__number">2</span>
          <p>Teile ihn per WhatsApp, E-Mail oder SMS</p>
        </div>
        <div class="invite-step">
          <span class="invite-step__number">3</span>
          <p>Dein Freund registriert sich und ihr folgt euch automatisch</p>
        </div>
      </div>
    </div>
  `;

  page.querySelector('#generateBtn').addEventListener('click', async () => {
    const btn = page.querySelector('#generateBtn');
    btn.disabled = true;
    btn.textContent = 'Wird erstellt...';

    try {
      const code = await sb.createInvite();
      if (!code) {
        btn.textContent = 'Fehler – nicht eingeloggt';
        btn.disabled = false;
        return;
      }
      const link = einladungsLink(code);

      page.querySelector('#inviteLink').value = link;
      page.querySelector('#inviteResult').style.display = 'block';
      btn.innerHTML = icon('check') + ' Link erstellt!';

      // Copy handler
      page.querySelector('#copyBtn').addEventListener('click', async () => {
        const copyBtn = page.querySelector('#copyBtn');
        const ok = await copyToClipboard(link, page.querySelector('#inviteLink'));
        if (!ok) {
          showError('Kopieren nicht möglich – der Link ist markiert, kopiere ihn von Hand.', { melden: false });
          return;
        }
        copyBtn.innerHTML = icon('check') + ' Kopiert!';
        setTimeout(() => {
          copyBtn.innerHTML = icon('clipboard') + ' Kopieren';
        }, 2000);
      });
    } catch (err) {
      btn.textContent = 'Fehler – nochmal versuchen';
      btn.disabled = false;
      console.error('Create invite error:', err);
      // Show error message on page
      let errDiv = page.querySelector('.invite-error-msg');
      if (!errDiv) {
        errDiv = document.createElement('p');
        errDiv.className = 'invite-error-msg';
        errDiv.style.cssText = 'color: #ff6b6b; margin-top: 1rem; font-size: 0.9rem;';
        btn.parentNode.insertBefore(errDiv, btn.nextSibling);
      }
      errDiv.textContent = err.message || 'Unbekannter Fehler';
    }
  });
}
