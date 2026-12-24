// Freunde & Social Page
import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { runWithFeedback, showError } from '../components/Toast.js';
import * as sb from '../store/supabase.js';
import { renderAvatarHTML } from '../data/profileIcons.js';
import { escapeHTML } from '../utils.js';
import { leerHTML } from '../components/Leer.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { ziehenZumAktualisieren } from '../ziehenZumAktualisieren.js';
import { erhalteneAnfragen, gesendeteAnfragen } from '../components/Anfragen.js';

// Seit 1.12.2026 ohne Reiter. Der Reiter "Feed" war eine magere Kopie des
// Feeds auf der Startseite, "Einladen" ein zweiter Weg neben dem Knopf
// "Freunde einladen". Dafür stehen die offenen Anfragen jetzt oben – auch die
// gesendeten, die vorher nirgends zu sehen waren.

/**
 * @param {object} [o]
 * @param {(e: Error) => (HTMLElement|null)} [o.ohneNetz]  Hinweis bei einem
 *   Verbindungsfehler, von main.js
 */
export function CommunityPage({ ohneNetz } = {}) {
  const page = document.createElement('div');
  page.className = 'page page--community';

  page.innerHTML = `
    ${zurueckLink('#/')}
    <div class="page-header">
      <h1 class="page-header__title">${icon('users')}Freunde</h1>
      <p class="page-header__subtitle">${store.isCloud ? 'Deine Opernfreunde und offene Anfragen' : 'Deine Opernfreunde'}</p>
    </div>

    <div id="communityContent"></div>
    
    <!-- Add friend modal (local mode) -->
    <div id="addFriendModal" class="modal" style="display:none">
      <div class="modal__overlay"></div>
      <div class="modal__content">
        <h2 class="modal__title">${icon('user')}Freund hinzufügen</h2>
        <div class="form-group">
          <label class="form-label">Name</label>
          <input type="text" class="input" id="friendName" placeholder="z.B. Anna Müller" />
        </div>
        <div class="form-group">
          <label class="form-label">Über (optional)</label>
          <textarea class="input textarea" id="friendBio" rows="2" placeholder="z.B. Gemeinsame Opernbesuche seit 2024"></textarea>
        </div>
        <div class="form-actions">
          <button class="btn btn--primary" id="saveFriendBtn">Freund hinzufügen</button>
          <button class="btn btn--outline" id="closeFriendModalBtn">Abbrechen</button>
        </div>
      </div>
    </div>
  `;

  async function renderContent() {
    const content = page.querySelector('#communityContent');
    content.innerHTML = '';
    if (store.isCloud) {
      content.appendChild(erhalteneAnfragen({ nachAnnahme: () => renderContent() }));
      content.appendChild(gesendeteAnfragen());
    }
    const freunde = document.createElement('div');
    content.appendChild(freunde);
    await renderFriends(freunde, page);
  }

  async function renderFriends(content, page) {
    if (store.isCloud) {
      // Cloud mode: show followed users
      content.innerHTML = '<div class="loading-spinner"><div class="spinner"></div> Lade Freunde...</div>';

      try {
        const following = await sb.getFriends();

        content.innerHTML = '';

        // Action buttons
        const actions = document.createElement('div');
        actions.className = 'community-actions';
        actions.innerHTML = `
                    <a href="#/invite" class="btn btn--primary btn--lg">${icon('link')} Freunde einladen</a>
                    <button type="button" class="btn btn--outline btn--lg community-actions__qr" id="einladungQrBtn"
                      title="Einladung als QR-Code zeigen" aria-label="Einladung als QR-Code zeigen">${icon('qr')}</button>
                `;
        // Daneben der QR-Code, zum Scannen von Handy zu Handy (Jonas, 1.12.2026).
        actions.querySelector('#einladungQrBtn').addEventListener('click', (e) => {
          import('../components/EinladungQr.js').then(m => m.einladungQrZeigen(e.currentTarget));
        });
        content.appendChild(actions);

        if (following.length === 0) {
          // Ohne eigenen Knopf: "Freunde einladen" steht direkt darüber.
          content.insertAdjacentHTML('beforeend', leerHTML({
            zeichen: 'users',
            titel: 'Noch keine Freunde',
            text: 'Mit Freunden siehst du ihre Abende im Feed – und sie deine.',
          }));
        } else {
          const grid = document.createElement('div');
          grid.className = 'community-grid';

          for (const friend of following) {
            const card = document.createElement('div');
            card.className = 'user-card fade-in';
            card.innerHTML = `
                            <div class="user-card__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">${renderAvatarHTML(friend.avatar_initials || '??', friend.avatar_icon)}</div>
                            <div class="user-card__info">
                                <h3 class="user-card__name">${escapeHTML(friend.username)}</h3>
                                <p class="user-card__bio">${escapeHTML(friend.bio || '')}</p>
                                <div class="user-card__stats">
                                    <span>Dabei seit ${new Date(friend.created_at).toLocaleDateString('de-DE', { month: 'short', year: 'numeric' })}</span>
                                </div>
                            </div>
                            <div class="user-card__actions">
                                <button class="btn--friend unfollow-btn">✓ Befreundet</button>
                            </div>
                        `;

            card.querySelector('.unfollow-btn').addEventListener('click', async (e) => {
              e.stopPropagation();
              if (confirm(`Freundschaft mit ${friend.username} beenden?`)) {
                try {
                  await sb.unfriend(friend.id);
                  renderContent();
                } catch (err) {
                  showError('Die Freundschaft ließ sich nicht beenden.');
                }
              }
            });

            // Click on card to view profile
            card.addEventListener('click', () => {
              window.location.hash = `#/profile/${friend.id}`;
            });
            card.style.cursor = 'pointer';

            grid.appendChild(card);
          }

          content.appendChild(grid);
        }
      } catch (err) {
        const hinweis = ohneNetz?.(err);
        if (hinweis) {
          page.replaceWith(hinweis);
          return;
        }
        content.innerHTML = `<div class="empty-state"><p>Fehler beim Laden: ${escapeHTML(err.message)}</p></div>`;
      }
    } else {
      // Local mode: same as before
      const friends = store.getFriends();

      const addBtn = document.createElement('button');
      addBtn.className = 'btn btn--primary btn--lg create-list-btn';
      addBtn.textContent = '+ Freund hinzufügen';
      addBtn.addEventListener('click', () => {
        page.querySelector('#friendName').value = '';
        page.querySelector('#friendBio').value = '';
        page.querySelector('#addFriendModal').style.display = 'flex';
      });
      content.appendChild(addBtn);

      if (friends.length === 0) {
        content.insertAdjacentHTML('beforeend', leerHTML({
          zeichen: 'users',
          titel: 'Noch keine Freunde',
          text: 'Füge Freunde hinzu, mit denen du Opernabende teilst.',
        }));
      } else {
        const grid = document.createElement('div');
        grid.className = 'community-grid';

        friends.forEach(friend => {
          const isFollowing = store.isFollowing(friend.id);
          const card = document.createElement('div');
          card.className = 'user-card fade-in';
          card.innerHTML = `
                        <div class="user-card__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">${escapeHTML(friend.avatar)}</div>
                        <div class="user-card__info">
                            <h3 class="user-card__name">${escapeHTML(friend.name)}</h3>
                            <p class="user-card__bio">${escapeHTML(friend.bio || '')}</p>
                        </div>
                        <div class="user-card__actions">
                            <button class="btn ${isFollowing ? 'btn--outline' : 'btn--primary'} btn--sm follow-btn">${isFollowing ? '✓ Folgst du' : '+ Folgen'}</button>
                            <button class="btn btn--ghost btn--sm remove-btn" title="Freund entfernen">${icon('trash')}</button>
                        </div>
                    `;

          card.querySelector('.follow-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            store.toggleFollow(friend.id);
            renderContent();
          });

          card.querySelector('.remove-btn').addEventListener('click', async (e) => {
            e.stopPropagation();
            if (!confirm(`${friend.name} wirklich als Freund entfernen?`)) return;
            const ok = await runWithFeedback(() => store.removeFriend(friend.id), {
              failure: 'Freund konnte nicht entfernt werden',
            });
            if (ok) renderContent();
          });

          grid.appendChild(card);
        });

        content.appendChild(grid);
      }
    }
  }

  // Von Hand aktualisieren wie im Feed (Jonas, 15.11.2026): oben ziehen.
  ziehenZumAktualisieren(page, () => renderContent());

  // Modal handlers
  const modal = page.querySelector('#addFriendModal');
  page.querySelector('#closeFriendModalBtn').addEventListener('click', () => { modal.style.display = 'none'; });
  page.querySelector('.modal__overlay').addEventListener('click', () => { modal.style.display = 'none'; });

  page.querySelector('#saveFriendBtn').addEventListener('click', () => {
    const name = page.querySelector('#friendName').value.trim();
    const bio = page.querySelector('#friendBio').value.trim();

    if (!name) {
      page.querySelector('#friendName').classList.add('shake');
      setTimeout(() => page.querySelector('#friendName').classList.remove('shake'), 500);
      return;
    }

    store.addFriend(name, bio);
    modal.style.display = 'none';
    renderContent();

    const toast = document.createElement('div');
    toast.className = 'toast fade-in';
    toast.textContent = `${name} als Freund hinzugefügt!`;
    document.body.appendChild(toast);
    setTimeout(() => { toast.classList.add('toast--hide'); }, 2000);
    setTimeout(() => { toast.remove(); }, 2500);
  });

  setTimeout(renderContent, 0);

  return page;
}
