// Offene Freundschaftsanfragen – erhaltene und gesendete.
//
// Die erhaltenen stehen auf der Startseite und (seit 1.12.2026) auch oben auf
// der Freunde-Seite; die gesendeten nur dort, mit der Möglichkeit, sie
// zurückzuziehen. Vorher sah man eine gesendete Anfrage nur auf dem Profil
// dessen, den man gefragt hatte, und zurückziehen ließ sie sich gar nicht.
//
// Beide Abschnitte bleiben unsichtbar, bis sie etwas zu zeigen haben, und
// verschwinden wieder, wenn die letzte Anfrage erledigt ist.

import { store } from '../store/store.js';
import * as sb from '../store/supabase.js';
import { isSupabaseConfigured } from '../config.js';
import { icon } from './Icon.js';
import { showError } from './Toast.js';
import { escapeHTML } from '../utils.js';
import { renderAvatarHTML } from '../data/profileIcons.js';

const angemeldet = () => !!store.isCloud && isSupabaseConfigured();

/** "vor 3 Std.", "Gestern", "5. Nov." */
export function formatTimeAgo(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const diffMs = new Date() - date;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return 'Gerade eben';
    if (diffMin < 60) return `vor ${diffMin} Min.`;
    if (diffHours < 24) return `vor ${diffHours} Std.`;
    if (diffDays === 1) return 'Gestern';
    if (diffDays < 7) return `vor ${diffDays} Tagen`;
    return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
}

/** Der leere Abschnitt mit Überschrift und Zähler; gefüllt wird er später. */
function abschnitt(klasse, zeichen, titel) {
    const el = document.createElement('section');
    el.className = `section friend-requests-section ${klasse}`;
    el.hidden = true;
    el.innerHTML = `
      <h2 class="friend-requests-section__title">
        ${icon(zeichen)}${titel}
        <span class="friend-requests-section__badge"></span>
      </h2>
      <div class="friend-requests-section__liste"></div>`;
    return el;
}

/** Eine Karte: Avatar und Name führen zum Profil, rechts die Knöpfe. */
function karte(profil, zeit, knoepfe) {
    const card = document.createElement('div');
    card.className = 'friend-request-card fade-in';
    card.innerHTML = `
      <div class="friend-request-card__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)" data-user-id="${escapeHTML(profil?.id || '')}">
        ${renderAvatarHTML(profil?.avatar_initials || '??', profil?.avatar_icon)}
      </div>
      <div class="friend-request-card__info">
        <div class="friend-request-card__name" data-user-id="${escapeHTML(profil?.id || '')}">${escapeHTML(profil?.username || 'Unbekannt')}</div>
        <div class="friend-request-card__time">${escapeHTML(zeit)}</div>
      </div>
      <div class="friend-request-card__actions">${knoepfe}</div>`;
    card.querySelectorAll('[data-user-id]').forEach(e => {
        e.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (e.dataset.userId) window.location.hash = `#/profile/${e.dataset.userId}`;
        });
    });
    return card;
}

/** Karte ausblenden und den Zähler nachziehen; bei null verschwindet der Abschnitt. */
function wegblenden(el, card, beiNull) {
    card.classList.add('friend-request-card--removing');
    setTimeout(() => {
        card.remove();
        const rest = el.querySelectorAll('.friend-request-card').length;
        if (rest === 0) {
            el.hidden = true;
            beiNull?.();
        } else {
            el.querySelector('.friend-requests-section__badge').textContent = rest;
        }
    }, 400);
}

/**
 * Erhaltene Anfragen mit Annehmen und Ablehnen.
 *
 * @param {object} [o]
 * @param {() => void} [o.nachAnnahme]  etwa die Freundesliste neu laden
 */
export function erhalteneAnfragen({ nachAnnahme } = {}) {
    const el = abschnitt('friend-requests-section--erhalten', 'inbox', 'Freundschaftsanfragen');
    if (!angemeldet()) return el;
    const liste = el.querySelector('.friend-requests-section__liste');

    (async () => {
        let anfragen;
        try {
            anfragen = await sb.getPendingRequestsReceived();
        } catch (e) {
            // Nur ein Hinweis, der fehlt – nicht blockierend
            console.error('[Freundschaftsanfragen laden]', e);
            return;
        }
        if (!anfragen.length) return;
        el.hidden = false;
        el.querySelector('.friend-requests-section__badge').textContent = anfragen.length;
        const keinePunkte = () => document.querySelectorAll('.notification-dot').forEach(d => d.remove());

        for (const req of anfragen) {
            const card = karte(req.profiles, formatTimeAgo(req.created_at), `
              <button class="btn--accept" data-accept="${escapeHTML(req.id)}">✓ Annehmen</button>
              <button class="btn--decline" data-decline="${escapeHTML(req.id)}" aria-label="Ablehnen">✕</button>`);

            card.querySelector('[data-accept]').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const btn = ev.currentTarget;
                btn.disabled = true;
                btn.textContent = '...';
                try {
                    await sb.acceptFriendRequest(req.id);
                } catch {
                    btn.textContent = '✓ Annehmen';
                    btn.disabled = false;
                    return;
                }
                card.classList.add('friend-request-card--accepted');
                import('../effekte.js').then(m => m.pausensekt('Ihr seid jetzt befreundet')).catch(() => {});
                card.querySelector('.friend-request-card__actions').innerHTML =
                    `<span class="friend-request-success">${icon('checkCircle')} Freunde!</span>`;
                setTimeout(() => {
                    wegblenden(el, card, keinePunkte);
                    nachAnnahme?.();
                }, 1500);
            });

            card.querySelector('[data-decline]').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const btn = ev.currentTarget;
                btn.disabled = true;
                try {
                    await sb.declineFriendRequest(req.id);
                    wegblenden(el, card, keinePunkte);
                } catch {
                    btn.disabled = false;
                }
            });

            liste.appendChild(card);
        }
    })();

    return el;
}

/** Gesendete, noch offene Anfragen, je mit "Zurückziehen". */
export function gesendeteAnfragen() {
    const el = abschnitt('friend-requests-section--gesendet', 'clock', 'Gesendet');
    if (!angemeldet()) return el;
    const liste = el.querySelector('.friend-requests-section__liste');

    (async () => {
        let anfragen;
        try {
            anfragen = await sb.getPendingRequestsSent();
        } catch (e) {
            console.error('[Gesendete Anfragen laden]', e);
            return;
        }
        if (!anfragen.length) return;
        el.hidden = false;
        el.querySelector('.friend-requests-section__badge').textContent = anfragen.length;

        for (const req of anfragen) {
            const card = karte(req.profiles, formatTimeAgo(req.created_at), `
              <button class="btn btn--ghost btn--sm" data-zurueck="${escapeHTML(req.id)}">Zurückziehen</button>`);

            card.querySelector('[data-zurueck]').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                const btn = ev.currentTarget;
                btn.disabled = true;
                try {
                    await sb.withdrawFriendRequest(req.id);
                    wegblenden(el, card);
                } catch {
                    btn.disabled = false;
                    showError('Die Anfrage ließ sich nicht zurückziehen.');
                }
            });

            liste.appendChild(card);
        }
    })();

    return el;
}
