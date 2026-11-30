// Profile Page – Hybrid (local + cloud)
import { escapeHTML, nachDemAbmelden, supportMailLink, kommazahl } from '../utils.js';
import { icon } from '../components/Icon.js';
import { runWithFeedback, showToast } from '../components/Toast.js';
import { store } from '../store/store.js';

/** Die Kennzahlen im Kopf rattern einmal je Sitzung hoch (src/effekte.js). */
function zahlenKlappen(page, schluessel) {
  const zahlen = [...page.querySelectorAll('.profile-stats .stat-card__number')];
  if (!zahlen.length) return;
  import('../effekte.js').then(m => zahlen.forEach((el, i) => m.fallblatt(el, `${schluessel}-${i}`))).catch(() => {});
}
import { ReviewCard } from '../components/ReviewCard.js';
import { fotosAnKarten } from '../components/Andenken.js';
import { RatingsHistogram } from '../components/RatingsHistogram.js';
import * as sb from '../store/supabase.js';
import { operaHouses } from '../data/operaHouses.js';
import { operas } from '../data/operas.js';
import { profileIcons, renderAvatarHTML, profilFoto } from '../data/profileIcons.js';
import { openListModal } from '../components/ListModal.js';
import { seenOperaList } from '../data/seenOperas.js';
import { visitedHouseList } from '../data/visitedHouses.js';
import { topComposer, topHouse } from '../data/favorites.js';
import { composerByName } from '../data/composers.js';
import { lastCompletedSeasonStartYear, seasonsWithVisits } from '../data/season.js';
import { kontoLoeschModal } from '../components/KontoLoeschen.js';
import { passkeyBereich } from '../components/Passkeys.js';
import { datenExportBereich } from '../components/DatenExport.js';
import { mitteilungenBereich } from '../components/Mitteilungen.js';
import { mailBereich } from '../components/MailEinstellungen.js';
import { passkeysMoeglich } from '../passkey.js';
import { eigeneSammlungen, begonnen, sammlungKopf, teilChip } from '../components/SammlungBalken.js';
import { fortschritt } from '../data/sammlungen.js';
import { zurueckLink } from '../components/ZurueckLink.js';

/**
 * Die Kachel "Meistbesuchtes Haus". Ist das Haus bekannt, ist sie ein Link
 * dorthin – wer sein meistbesuchtes Haus sieht, will meist auch hin.
 *
 * Ein echter <a> und kein Knopf mit Klick-Zuhörer: so lässt er sich lange
 * antippen, in einem neuen Tab öffnen und vorlesen.
 *
 * @param {{house: {id: string, name: string}}|null} eintrag
 */
function favoritHausHTML(eintrag) {
    if (!eintrag?.house) {
        return `
      <div class="favorite-item">
        <span class="favorite-item__label">Meistbesuchtes Haus</span>
        <span class="favorite-item__value">-</span>
      </div>`;
    }

    return `
      <a class="favorite-item favorite-item--klickbar"
         href="#/house/${encodeURIComponent(eintrag.house.id)}"
         title="Zum Opernhaus">
        <span class="favorite-item__label">Meistbesuchtes Haus</span>
        <span class="favorite-item__value">${escapeHTML(eintrag.house.name)}</span>
        <span class="favorite-item__hint">${icon('building')}</span>
      </a>`;
}

/**
 * Der Lieblingskomponist als Link auf seine Seite.
 *
 * Wie beim meistbesuchten Haus: wer ihn sieht, will meist auch hin. Und wie
 * dort ein echtes <a href> statt eines Knopfes mit Klick-Zuhörer, damit es
 * sich lange antippen, in einem neuen Tab öffnen und vorlesen lässt.
 *
 * Eine Funktion für beide Profilwege – eigenes und fremdes Profil –, weil
 * genau diese Doppelung hier schon mehrfach dazu geführt hat, dass eine
 * Änderung nur an einer von zwei Stellen ankam.
 *
 * @param {string|null} name Name aus dem Werkkatalog
 */
function favoritKomponistHTML(name) {
    const k = name ? composerByName(name) : null;
    if (!k) {
        return `
      <div class="favorite-item">
        <span class="favorite-item__label">Lieblingskomponist</span>
        <span class="favorite-item__value">${escapeHTML(name || '-')}</span>
      </div>`;
    }

    return `
      <a class="favorite-item favorite-item--klickbar"
         href="#/composer/${encodeURIComponent(k.id)}"
         title="Zum Komponisten">
        <span class="favorite-item__label">Lieblingskomponist</span>
        <span class="favorite-item__value">${escapeHTML(k.name)}</span>
        <span class="favorite-item__hint">${icon('music')}</span>
      </a>`;
}

function renderGroupedVisits(visitsArray, container) {
  if (visitsArray.length === 0) {
    container.innerHTML = '<div class="empty-state">Noch keine Besuche geloggt.</div>';
    return;
  }

  const sorted = [...visitsArray].sort((a, b) => {
    const da = new Date(a.date || a.created_at || 0);
    const db = new Date(b.date || b.created_at || 0);
    return db - da;
  });

  const months = {};
  sorted.forEach(visit => {
    const dateStr = visit.date || visit.created_at;
    if (!dateStr) return;
    const date = new Date(dateStr);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    if (!months[key]) months[key] = [];
    months[key].push(visit);
  });

  const monthNames = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  container.innerHTML = '';
  const paare = [];

  Object.keys(months).sort().reverse().forEach(key => {
    const visitsGroup = months[key];
    const [year, month] = key.split('-');
    
    const monthSection = document.createElement('div');
    monthSection.className = 'diary-month fade-in';
    monthSection.innerHTML = `<h3 class="diary-month__title">${monthNames[parseInt(month) - 1]} ${year}</h3>`;
    
    const feedList = document.createElement('div');
    feedList.className = 'feed-list';
    
    visitsGroup.forEach(visit => {
      const karte = ReviewCard(visit, { compact: false });
      feedList.appendChild(karte);
      paare.push({ karte, visit });
    });
    
    monthSection.appendChild(feedList);
    container.appendChild(monthSection);
  });
  fotosAnKarten(paare);
}

export function ProfilePage(userId) {
  const page = document.createElement('div');
  page.className = 'page page--profile';

  const isMe = userId === 'user-me' || userId === store._profile?.id;

  if (store.isCloud && !isMe) {
    // Cloud mode: load remote profile
    renderCloudProfile(page, userId);
  } else {
    // Local mode or own profile
    renderLocalProfile(page, userId, isMe);
  }

  if (isMe) wireSeasonEasterEgg(page);

  return page;
}

/**
 * Osterei: Cmd+Ü im eigenen Profil öffnet den Rückblick auf die zuletzt
 * abgeschlossene Spielzeit – auch außerhalb des Zeitfensters im Sommer.
 *
 * Erkannt wird die Taste auf zwei Wegen. e.key ist auf deutschem Layout 'ü';
 * auf anderen Layouts liegt an derselben Stelle ein anderes Zeichen, deshalb
 * zusätzlich e.code === 'BracketLeft'. Strg gilt wie Cmd, damit das Osterei
 * nicht nur auf dem Mac zu finden ist.
 */
function wireSeasonEasterEgg(page) {
  function onKeydown(e) {
    // Der Router kennt keinen Aufräum-Haken, also meldet sich der Zuhörer
    // selbst ab, sobald die Seite nicht mehr im Dokument hängt.
    if (!page.isConnected) {
      document.removeEventListener('keydown', onKeydown);
      return;
    }
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const passt = e.key?.toLowerCase() === 'ü' || e.code === 'BracketLeft';
    if (!passt) return;

    e.preventDefault();

    const besuche = store.getVisitsByUser('user-me') || [];
    const vorhanden = seasonsWithVisits(besuche);
    if (!vorhanden.length) {
      showToast('Noch keine Besuche – da gibt es nichts zurückzublicken');
      return;
    }

    // Bevorzugt die zuletzt abgeschlossene Spielzeit; ist die leer geblieben,
    // die jüngste, in der etwas steht.
    const letzte = lastCompletedSeasonStartYear();
    const ziel = vorhanden.includes(letzte) ? letzte : vorhanden[0];
    window.location.hash = `#/season/${ziel}`;
  }

  document.addEventListener('keydown', onKeydown);
}

async function renderCloudProfile(page, userId) {
  page.innerHTML = '<div class="loading-spinner"><div class="spinner"></div> Lade Profil...</div>';

  try {
    const profile = await sb.getProfile(userId);
    if (!profile) {
      page.innerHTML = '<div class="empty-state">Benutzer nicht gefunden.</div>';
      return;
    }

    const [stats, visits, relationshipInitial, userLists, privacy] = await Promise.all([
      sb.getUserStatsCloud(userId),
      sb.getUserVisitsCloud(userId),
      sb.getRelationship(userId),
      sb.getUserListsCloud(userId),
      sb.getFriendRequestPrivacy(userId),
    ]);
    let relationship = relationshipInitial;

    const user = {
      id: profile.id,
      name: profile.username,
      avatar: profile.avatar_initials,
      avatarIcon: profile.avatar_icon || '',
      bio: profile.bio || '',
      joined: profile.created_at?.split('T')[0] || '',
    };

    // Separate wishlist from other lists
    const wishlist = userLists.find(l => l.type === 'wishlist');
    const regularLists = userLists.filter(l => l.type !== 'wishlist');

    // Lieblingskomponist und meistbesuchtes Haus – dieselbe Rechnung wie im
    // eigenen Profil, siehe src/data/favorites.js. Sie stand hier lange ein
    // zweites Mal Zeile für Zeile.
    const lieblingsKomponist = topComposer(visits);
    const meistbesuchtesHaus = topHouse(visits);

    // Build the relationship button HTML
    function getRelationshipButtonHTML(rel, priv) {
      switch (rel) {
        case 'friends':
          return '<button class="btn--friend" id="friendActionBtn" title="Freundschaft beenden">✓ Befreundet</button>';
        case 'request_sent':
          return '<button class="btn--pending" id="friendActionBtn" title="Anfrage zurückziehen">⏳ Anfrage gesendet</button>';
        case 'request_received':
          return `<div class="friend-request-card__actions" id="friendActionBtns">
            <button class="btn--accept" id="acceptRequestBtn">✓ Annehmen</button>
            <button class="btn--decline" id="declineRequestBtn">✕ Ablehnen</button>
          </div>`;
        case 'none':
        default:
          if (priv === 'nobody') return '<span class="text-muted" style="font-size:0.85rem">Nimmt keine Anfragen an</span>';
          if (priv === 'link_only') return `<span class="text-muted" style="font-size:0.85rem">${icon('link', { className: 'icon--meta' })}Nur über Einladungslink</span>`;
          return `<button class="btn--send-request" id="friendActionBtn">${icon('users')} Freundschaftsanfrage</button>`;
      }
    }

    page.innerHTML = `
      ${zurueckLink('#/community')}
      <div class="profile-hero">
        <div class="profile-hero__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">
          ${renderAvatarHTML(user.avatar, user.avatarIcon)}
        </div>
        <div class="profile-hero__info">
          <h1 class="profile-hero__name">${escapeHTML(user.name)}</h1>
          <p class="profile-hero__bio">${escapeHTML(user.bio)}</p>
          <span class="profile-hero__joined">Dabei seit ${formatJoinDate(user.joined)}</span>
          <div id="relationshipArea">
            ${getRelationshipButtonHTML(relationship, privacy)}
          </div>
        </div>
      </div>
      
      <div class="profile-stats">
        <div class="stat-card">
          <span class="stat-card__number">${stats.totalVisits || 0}</span>
          <span class="stat-card__label">Besuche</span>
        </div>
        <div class="stat-card">
          <span class="stat-card__number">${stats.averageRating ? kommazahl(stats.averageRating) : '0'}</span>
          <span class="stat-card__label">Ø Bewertung</span>
        </div>
        <div class="stat-card">
          <span class="stat-card__number">${stats.uniqueHouses || 0}</span>
          <span class="stat-card__label">Häuser besucht</span>
        </div>
        <div class="stat-card">
          <span class="stat-card__number">${stats.uniqueOperas || 0}</span>
          <span class="stat-card__label">Werke gesehen</span>
        </div>
      </div>
      
      <div id="cloudHistogram" class="profile-histogram"></div>

      ${lieblingsKomponist ? `
      <div class="profile-favorites">
        ${favoritKomponistHTML(lieblingsKomponist.composer)}
        ${favoritHausHTML(meistbesuchtesHaus)}
      </div>
      ` : ''}

      ${fremdeSammlungen(visits, stats?.gesehen)}

      <div class="profile-tabs">
        <button class="tab tab--active" data-cloud-tab="reviews">Reviews (${visits.length})</button>
        <button class="tab" data-cloud-tab="lists">Listen (${regularLists.length + (wishlist && wishlist.items.length > 0 ? 1 : 0)})</button>
      </div>

      <div id="cloudTabReviews">
        <div id="cloudVisits"></div>
      </div>

      <div id="cloudTabLists" style="display: none;">
        ${wishlist && wishlist.items.length > 0 ? `
          <h2 class="section-title">${icon('star')}Wunschliste</h2>
          <div id="cloudWishlist" class="lists-grid"></div>
        ` : ''}

        ${regularLists.length > 0 ? `
          <h2 class="section-title">${icon('list')}Listen</h2>
          <div id="cloudLists" class="lists-grid"></div>
        ` : ''}

        ${!(wishlist && wishlist.items.length > 0) && regularLists.length === 0 ? `
          <div class="empty-state">Noch keine Listen.</div>
        ` : ''}
      </div>
    `;

    // Tab switching logic
    const cloudTabs = page.querySelectorAll('[data-cloud-tab]');
    const tabReviews = page.querySelector('#cloudTabReviews');
    const tabLists = page.querySelector('#cloudTabLists');

    cloudTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        cloudTabs.forEach(t => t.classList.remove('tab--active'));
        tab.classList.add('tab--active');
        
        if (tab.dataset.cloudTab === 'reviews') {
          tabReviews.style.display = 'block';
          tabLists.style.display = 'none';
        } else {
          tabReviews.style.display = 'none';
          tabLists.style.display = 'block';
        }
      });
    });

    // Friend request / relationship buttons
    const area = page.querySelector('#relationshipArea');

    function attachRelationshipHandlers() {
      const actionBtn = area.querySelector('#friendActionBtn');
      const acceptBtn = area.querySelector('#acceptRequestBtn');
      const declineBtn = area.querySelector('#declineRequestBtn');

      if (actionBtn) {
        if (relationship === 'friends') {
          // Unfriend
          actionBtn.addEventListener('click', async () => {
            if (confirm(`Freundschaft mit ${user.name} wirklich beenden?`)) {
              actionBtn.disabled = true;
              actionBtn.textContent = '...';
              try {
                await sb.unfriend(userId);
                area.innerHTML = getRelationshipButtonHTML('none', privacy);
                relationship = 'none';
                attachRelationshipHandlers();
              } catch (e) {
                actionBtn.textContent = '✓ Befreundet';
                actionBtn.disabled = false;
              }
            }
          });
        } else if (relationship === 'request_sent') {
          // Cancel request (not directly supported by RPC, but user can click)
          actionBtn.addEventListener('click', () => {
            // Show subtle feedback that request is pending
            actionBtn.style.animation = 'pulse 1s ease-in-out';
            setTimeout(() => actionBtn.style.animation = '', 1000);
          });
        } else if (relationship === 'none') {
          // Send friend request
          actionBtn.addEventListener('click', async () => {
            actionBtn.disabled = true;
            actionBtn.textContent = 'Wird gesendet...';
            try {
              await sb.sendFriendRequest(userId);
              // Check if auto-accepted (if they had sent us a request)
              const newRel = await sb.getRelationship(userId);
              if (newRel === 'friends') {
                area.innerHTML = `<div class="friend-request-success">${icon('checkCircle')} Ihr seid jetzt Freunde!</div>`;
              import('../effekte.js').then(m => m.pausensekt('Ihr seid jetzt befreundet')).catch(() => {});
                setTimeout(() => {
                  area.innerHTML = getRelationshipButtonHTML('friends', privacy);
                  relationship = 'friends';
                  attachRelationshipHandlers();
                }, 2000);
              } else {
                area.innerHTML = getRelationshipButtonHTML('request_sent', privacy);
                relationship = 'request_sent';
                attachRelationshipHandlers();
              }
            } catch (e) {
              const msg = e.message || '';
              if (msg.includes('link')) {
                actionBtn.innerHTML = icon('link', { className: 'icon--meta' }) + 'Nur über Einladungslink';
                actionBtn.className = 'btn--pending';
              } else if (msg.includes('not accept')) {
                actionBtn.textContent = 'Nimmt keine Anfragen an';
                actionBtn.className = 'btn--pending';
              } else {
                actionBtn.innerHTML = icon('users') + ' Freundschaftsanfrage';
                actionBtn.disabled = false;
              }
            }
          });
        }
      }

      if (acceptBtn && declineBtn) {
        acceptBtn.addEventListener('click', async () => {
          acceptBtn.disabled = true;
          acceptBtn.textContent = '...';
          try {
            // Get the request ID
            const reqs = await sb.getPendingRequestsReceived();
            const req = reqs.find(r => r.sender_id === userId);
            if (req) {
              await sb.acceptFriendRequest(req.id);
              area.innerHTML = `<div class="friend-request-success">${icon('checkCircle')} Ihr seid jetzt Freunde!</div>`;
              import('../effekte.js').then(m => m.pausensekt('Ihr seid jetzt befreundet')).catch(() => {});
              setTimeout(() => {
                area.innerHTML = getRelationshipButtonHTML('friends', privacy);
                relationship = 'friends';
                attachRelationshipHandlers();
              }, 2000);
            }
          } catch (e) {
            acceptBtn.textContent = '✓ Annehmen';
            acceptBtn.disabled = false;
          }
        });

        declineBtn.addEventListener('click', async () => {
          declineBtn.disabled = true;
          try {
            const reqs = await sb.getPendingRequestsReceived();
            const req = reqs.find(r => r.sender_id === userId);
            if (req) {
              await sb.declineFriendRequest(req.id);
              area.innerHTML = getRelationshipButtonHTML('none', privacy);
              relationship = 'none';
              attachRelationshipHandlers();
            }
          } catch (e) {
            declineBtn.disabled = false;
          }
        });
      }
    }

    attachRelationshipHandlers();
    zahlenKlappen(page, `profil-${userId}`);

    // Render ratings histogram
    const histogramContainer = page.querySelector('#cloudHistogram');
    const cloudRatings = visits.filter(v => v.rating).map(v => parseFloat(v.rating));
    if (cloudRatings.length > 0) {
      histogramContainer.appendChild(RatingsHistogram(cloudRatings));
    }

    // Render wishlist items
    if (wishlist && wishlist.items.length > 0) {
      const wlContainer = page.querySelector('#cloudWishlist');
      const wishlistItems = wishlist.items.map(id => operas.find(o => o.id === id)).filter(Boolean);
      wishlistItems.forEach(opera => {
        const card = document.createElement('div');
        card.className = 'list-card fade-in';
        card.style.cursor = 'pointer';
        card.innerHTML = `
          <h3 class="list-card__name">${opera.title}</h3>
          <p class="list-card__desc">${icon('music', { className: 'icon--meta' })}${opera.composer}</p>
          <div class="list-card__meta"><span>${opera.genre || ''}</span></div>
        `;
        card.addEventListener('click', () => window.location.hash = `#/opera/${opera.id}`);
        wlContainer.appendChild(card);
      });
    }

    // Render regular lists
    if (regularLists.length > 0) {
      const listsContainer = page.querySelector('#cloudLists');
      regularLists.forEach(list => {
        const isOpera = list.type === 'operas';
        const items = isOpera
          ? list.items.map(id => operas.find(o => o.id === id)).filter(Boolean)
          : list.items.map(id => operaHouses.find(h => h.id === id)).filter(Boolean);

        const card = document.createElement('div');
        card.className = 'list-card fade-in';
        card.style.cursor = 'pointer';
        card.innerHTML = `
          <h3 class="list-card__name">${escapeHTML(list.name)}</h3>
          <p class="list-card__desc">${escapeHTML(list.description || '')}</p>
          <div class="list-card__items">
            ${items.slice(0, 5).map(item => `<span class="list-card__item">${item.title || item.name}</span>`).join('')}
            ${items.length > 5 ? `<span class="list-card__more">+${items.length - 5} weitere</span>` : ''}
          </div>
          <div class="list-card__meta">
            <span>${list.items.length} Einträge</span>
            ${list.likes && list.type !== 'wishlist' ? `<span>${icon('heart', { className: 'icon--meta' })}${list.likes}</span>` : ''}
          </div>
        `;
        card.addEventListener('click', () => window.location.hash = `#/list/${list.id}`);
        listsContainer.appendChild(card);
      });
    }

    // Render visits
    const visitsContainer = page.querySelector('#cloudVisits');
    renderGroupedVisits(visits, visitsContainer);
  } catch (err) {
    page.innerHTML = `<div class="empty-state">Fehler beim Laden: ${err.message}</div>`;
  }
}

/**
 * Die drei vordersten begonnenen Sammlungen (src/data/sammlungen.js) als
 * knappe Zeilen mit Balken; alle unter #/sammlungen. Ohne Treffer in keiner
 * Sammlung: kein Abschnitt – eine Reihe "0 von 3" demotiviert nur.
 */
function sammlungenAbschnitt() {
  const vorn = eigeneSammlungen().filter(begonnen).slice(0, 3);
  if (!vorn.length) return '';
  return `
    <section class="profil-sammlungen">
      <div class="profil-sammlungen__kopf">
        <h2 class="profil-sammlungen__titel">${icon('layers')}Sammlungen</h2>
        <a class="profil-sammlungen__alle" href="#/sammlungen">Alle</a>
      </div>
      <div class="sammlung">
        ${vorn.map(stand => `
        <div class="sammlung__zeile">
          <a class="sammlung__kopf sammlung__kopf--verweis" href="#/sammlungen/${encodeURIComponent(stand.sammlung.id)}">${sammlungKopf(stand)}</a>
        </div>`).join('')}
      </div>
    </section>`;
}

/**
 * Die begonnenen Sammlungen eines anderen – aus seinen Abenden und
 * Markierungen, die beide öffentlich sind. Aufklappbar, ohne die Hinweise auf
 * Termine: die gelten dem, der schaut, nicht dem Profil.
 */
function fremdeSammlungen(visits, gesehen) {
  const seine = fortschritt(visits, gesehen).filter(begonnen);
  if (!seine.length) return '';
  return `
    <section class="profil-sammlungen">
      <div class="profil-sammlungen__kopf">
        <h2 class="profil-sammlungen__titel">${icon('layers')}Sammlungen</h2>
      </div>
      <div class="sammlung">
        ${seine.map(stand => `
        <details class="sammlung__zeile">
          <summary class="sammlung__kopf">${sammlungKopf(stand)}</summary>
          <div class="sammlung__werke">${stand.teile.map(t => teilChip(stand.sammlung, t)).join('')}</div>
        </details>`).join('')}
      </div>
    </section>`;
}

function renderLocalProfile(page, userId, isMe) {
  const user = store.getCurrentUser();

  if (!user) {
    page.innerHTML = '<div class="empty-state">Benutzer nicht gefunden.</div>';
    return;
  }

  const stats = store.getStats(userId);
  const visits = store.getVisitsByUser(userId);
  const lists = store.getListsByUser(userId);
  const isFollowing = !isMe && store.isFollowing(userId);

  page.innerHTML = `
    ${isMe ? '' : zurueckLink('#/community')}
    <div class="profile-hero">
      <div class="profile-hero__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">
        ${renderAvatarHTML(user.avatar, user.avatarIcon)}
      </div>
      <div class="profile-hero__info">
        <h1 class="profile-hero__name">${escapeHTML(user.name)}</h1>
        <p class="profile-hero__bio">${escapeHTML(user.bio || '')}</p>
        <span class="profile-hero__joined">Dabei seit ${formatJoinDate(user.joined)}</span>
        ${!isMe ? `
          <button class="btn ${isFollowing ? 'btn--outline' : 'btn--primary'} btn--sm" id="followBtn">
            ${isFollowing ? '✓ Folgst du' : '+ Folgen'}
          </button>
        ` : `
          <div class="profile-actions">
            <button class="btn btn--outline btn--sm" id="editProfileBtn">${icon('pencil')} Profil bearbeiten</button>
            ${store.isConfigured ? `<button class="btn btn--ghost btn--sm" id="logoutBtn">Abmelden</button>` : ''}
          </div>
        `}
      </div>
    </div>
    
    <div class="profile-stats">
      <a href="#/diary" class="stat-card stat-card--klickbar" title="Zum Tagebuch">
        <span class="stat-card__number">${stats?.totalVisits || 0}</span>
        <span class="stat-card__label">Besuche</span>
        <span class="stat-card__hint">${icon('calendar')}</span>
      </a>
      <!-- Führt wie "Besuche" ins Tagebuch: der Schnitt ist eine Zahl über
           genau diesen Abenden, und wer ihn ansieht, will meist wissen, woraus
           er sich ergibt. Nur im eigenen Profil – im fremden zeigte der Link
           auf das eigene Tagebuch und damit auf fremde Zahlen. -->
      <a href="#/diary" class="stat-card stat-card--klickbar" title="Zum Tagebuch">
        <span class="stat-card__number">${kommazahl(stats?.avgRating) || '0'}</span>
        <span class="stat-card__label">Ø Bewertung</span>
        <span class="stat-card__hint">${icon('calendar')}</span>
      </a>
      <button type="button" class="stat-card stat-card--klickbar" id="visitedHousesCard"
        title="Häuser, in denen du warst – anklicken für die Liste">
        <span class="stat-card__number">${stats?.uniqueHouses || 0}</span>
        <span class="stat-card__label">Häuser besucht</span>
        <span class="stat-card__hint">${icon('list')}</span>
      </button>
      <button type="button" class="stat-card stat-card--klickbar" id="seenOperasCard"
        title="Geloggte Werke und solche, die du als bereits gesehen markiert hast – anklicken für die Liste">
        <span class="stat-card__number">${stats?.uniqueOperas || 0}</span>
        <span class="stat-card__label">Werke gesehen</span>
        <span class="stat-card__hint">${icon('list')}</span>
      </button>
    </div>
    
    <div id="profileHistogram" class="profile-histogram"></div>
    
    ${stats?.topComposer && stats.topComposer !== '-' ? `
    <div class="profile-favorites">
      ${favoritKomponistHTML(stats?.topComposer)}
      ${favoritHausHTML(stats?.topHouseId
        ? { house: { id: stats.topHouseId, name: stats.topHouse } }
        : null)}
    </div>
    ` : ''}

    ${isMe ? sammlungenAbschnitt() : ''}
    
    <div class="profile-tabs">
      <button class="tab tab--active" data-tab="reviews">Reviews (${visits.length})</button>
      <button class="tab" data-tab="lists">Listen (${lists.length})</button>
    </div>
    
    <div class="profile-tab-content" id="tabContent"></div>
    
    ${isMe ? `
    <div id="editProfileModal" class="modal" style="display:none">
      <div class="modal__overlay"></div>
      <div class="modal__content">
        <h2 class="modal__title">Profil bearbeiten</h2>
        <div class="form-group">
          <label class="form-label">Name</label>
          <input type="text" class="input" id="editName" value="${escapeHTML(user.name)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Bio</label>
          <textarea class="input textarea" id="editBio" rows="3">${escapeHTML(user.bio || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Initialen (Avatar)</label>
          <input type="text" class="input" id="editAvatar" value="${escapeHTML(user.avatar)}" maxlength="2" />
        </div>
        <div class="form-group">
          <label class="form-label">Profilbild</label>
          <div class="icon-picker" id="iconPicker">
            <button type="button" class="icon-picker__option icon-picker__option--none${!user.avatarIcon ? ' icon-picker__option--active' : ''}" data-icon="" title="Kein Icon" aria-label="Kein Icon">✕</button>
            ${profilFoto(user.avatarIcon) ? `
              <button type="button" class="icon-picker__option icon-picker__option--active" data-icon="${escapeHTML(user.avatarIcon)}" title="Profilfoto" aria-label="Profilfoto">
                <img src="${escapeHTML(profilFoto(user.avatarIcon))}" alt="">
              </button>` : ''}
            ${Object.entries(profileIcons).map(([key, icon]) => `
              <button type="button" class="icon-picker__option${user.avatarIcon === key ? ' icon-picker__option--active' : ''}" data-icon="${key}" title="${icon.label}" aria-label="${icon.label}">
                ${icon.svg}
              </button>
            `).join('')}
          </div>
        </div>
        ${store.isCloud ? `
        <div class="form-group">
          <label class="form-label">Freundschaftsanfragen</label>
          <select class="privacy-select" id="editPrivacy">
            <option value="everyone">Jeder kann anfragen</option>
            <option value="link_only">Nur über Einladungslink</option>
            <option value="nobody">Niemand</option>
          </select>
          <p class="privacy-hint">Bestimme, wer dir Freundschaftsanfragen senden darf.</p>
        </div>
        ` : ''}
        <div class="form-actions">
          <button class="btn btn--primary" id="saveProfileBtn">Speichern</button>
          <button class="btn btn--outline" id="closeModalBtn">Abbrechen</button>
        </div>
        ${store.isConfigured && store.isCloud ? `
        <!-- Passkeys und Konto löschen: gefüllt beim ersten Öffnen, siehe unten.
             Unter Speichern/Abbrechen, weil beides sofort wirkt und mit dem
             Speichern der Felder darüber nichts zu tun hat. -->
        <div class="profil-konto" id="profilKonto"></div>
        ` : ''}
      </div>
    </div>
    ` : ''}
  `;
  zahlenKlappen(page, `profil-${userId}`);

  // Tab switching
  let activeTab = 'reviews';
  const tabs = page.querySelectorAll('.tab');

  function renderTab() {
    const content = page.querySelector('#tabContent');
    content.innerHTML = '';
    tabs.forEach(t => t.classList.toggle('tab--active', t.dataset.tab === activeTab));

    if (activeTab === 'reviews') {
      if (visits.length === 0) {
        content.innerHTML = `<div class="empty-state">${isMe ? 'Du hast noch keine Besuche geloggt.' : 'Noch keine Besuche.'}</div>`;
      } else {
        renderGroupedVisits(visits, content);
      }
    } else if (activeTab === 'lists') {
      if (lists.length === 0) {
        content.innerHTML = `<div class="empty-state">${isMe ? 'Du hast noch keine Listen erstellt.' : 'Noch keine Listen.'}</div>`;
      } else {
        const listGrid = document.createElement('div');
        listGrid.className = 'lists-grid';
        lists.forEach(list => {
          const card = document.createElement('div');
          card.className = 'list-card fade-in';
          card.innerHTML = `
            <h3 class="list-card__name">${escapeHTML(list.name)}</h3>
            <p class="list-card__desc">${escapeHTML(list.description || '')}</p>
            <div class="list-card__meta">
              <span>${list.items.length} Einträge</span>
              <span>${icon('heart', { className: 'icon--meta' })}${list.likes || 0}</span>
            </div>
          `;
          card.addEventListener('click', () => window.location.hash = `#/list/${list.id}`);
          listGrid.appendChild(card);
        });
        content.appendChild(listGrid);
      }
    }
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab;
      renderTab();
    });
  });

  // Follow button
  const followBtn = page.querySelector('#followBtn');
  if (followBtn) {
    followBtn.addEventListener('click', () => {
      store.toggleFollow(userId);
      const nowFollowing = store.isFollowing(userId);
      followBtn.textContent = nowFollowing ? '✓ Folgst du' : '+ Folgen';
      followBtn.className = `btn ${nowFollowing ? 'btn--outline' : 'btn--primary'} btn--sm`;
    });
  }

  // Listen hinter den Kacheln. Beide bauen ihre Zeilen aus denselben
  // Funktionen, die auch die Zahlen darüber liefern – sonst könnte die Zahl
  // acht sagen und die Liste sieben zeigen.
  const seenCard = page.querySelector('#seenOperasCard');
  if (seenCard) {
    seenCard.addEventListener('click', () => {
      const werke = seenOperaList(visits, store.getSeenOperas());
      openListModal({
        titel: 'Gesehene Werke',
        symbol: 'music',
        fussnote: '„markiert“ heißt: als gesehen vermerkt, aber ohne geloggten Abend.',
        leerText: 'Noch kein Werk geloggt oder als gesehen markiert.',
        zeilen: werke.map(e => ({
          href: `#/opera/${encodeURIComponent(e.opera.id)}`,
          titel: e.opera.title,
          unterzeile: e.opera.composer,
          rechts: e.abende ? `${e.abende} ${e.abende === 1 ? 'Abend' : 'Abende'}` : 'markiert',
          betont: !e.abende,
        })),
      });
    });
  }

  const housesCard = page.querySelector('#visitedHousesCard');
  if (housesCard) {
    housesCard.addEventListener('click', () => {
      const haeuser = visitedHouseList(visits);
      openListModal({
        titel: 'Besuchte Häuser',
        symbol: 'building',
        leerText: 'Noch kein Besuch geloggt.',
        zeilen: haeuser.map(e => ({
          href: `#/house/${encodeURIComponent(e.house.id)}`,
          titel: e.house.name,
          unterzeile: e.house.city,
          rechts: `${e.besuche} ${e.besuche === 1 ? 'Abend' : 'Abende'}`,
        })),
      });
    });
  }

  // Edit profile modal
  const editBtn = page.querySelector('#editProfileBtn');
  if (editBtn) {
    const modal = page.querySelector('#editProfileModal');
    editBtn.addEventListener('click', () => {
      kontoBereichFuellen();
      modal.style.display = 'flex';
    });
    page.querySelector('#closeModalBtn').addEventListener('click', () => { modal.style.display = 'none'; });
    page.querySelector('.modal__overlay').addEventListener('click', () => { modal.style.display = 'none'; });

    // Icon picker click handling
    const iconPicker = page.querySelector('#iconPicker');
    if (iconPicker) {
      iconPicker.addEventListener('click', (e) => {
        const btn = e.target.closest('.icon-picker__option');
        if (!btn) return;
        iconPicker.querySelectorAll('.icon-picker__option').forEach(b => b.classList.remove('icon-picker__option--active'));
        btn.classList.add('icon-picker__option--active');
      });
    }

    // Load current privacy setting into dropdown
    if (store.isCloud) {
      sb.getFriendRequestPrivacy(store._profile?.id).then(priv => {
        const privSelect = page.querySelector('#editPrivacy');
        if (privSelect) privSelect.value = priv;
      });
    }

    page.querySelector('#saveProfileBtn').addEventListener('click', async () => {
      const name = page.querySelector('#editName').value.trim();
      const bio = page.querySelector('#editBio').value.trim();
      const avatar = page.querySelector('#editAvatar').value.trim().toUpperCase();
      const activeIconBtn = page.querySelector('.icon-picker__option--active');
      const avatarIcon = activeIconBtn ? activeIconBtn.dataset.icon : '';
      if (!name) return;

      const saveBtn = page.querySelector('#saveProfileBtn');
      saveBtn.disabled = true;
      const ok = await runWithFeedback(async () => {
        await store.updateProfile({ name, bio, avatar: avatar || name.substring(0, 2).toUpperCase(), avatarIcon });

        // Save privacy setting if in cloud mode
        const privSelect = page.querySelector('#editPrivacy');
        if (privSelect && store.isCloud) {
          await sb.updateFriendRequestPrivacy(privSelect.value);
        }
      }, { failure: 'Profil konnte nicht gespeichert werden', success: 'Profil gespeichert' });
      saveBtn.disabled = false;

      // Anzeige nur aktualisieren, wenn wirklich gespeichert wurde
      if (!ok) return;

      modal.style.display = 'none';
      page.querySelector('.profile-hero__name').textContent = name;
      page.querySelector('.profile-hero__bio').textContent = bio;
      const avatarEl = page.querySelector('.profile-hero__avatar');
      avatarEl.innerHTML = renderAvatarHTML(avatar || name.substring(0, 2).toUpperCase(), avatarIcon);
    });
  }

  // Logout button
  const logoutBtn = page.querySelector('#logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      // Ohne Netz geloggte Besuche liegen nur auf diesem Gerät. Erst ein
      // Versuch, sie hochzuschicken; bleibt etwas übrig, wird gefragt.
      await store.ausstehendeUebertragen().catch(() => {});
      const wartend = store.getAusstehendeBesuche().length;
      if (wartend && !confirm(`${wartend === 1 ? 'Ein Besuch ist' : `${wartend} Besuche sind`} noch nicht übertragen `
          + `und ${wartend === 1 ? 'ginge' : 'gingen'} beim Abmelden verloren. Trotzdem abmelden?`)) return;
      await store.logout();
      nachDemAbmelden();
    });
  }

  // Ratings histogram
  const histogramEl = page.querySelector('#profileHistogram');
  if (histogramEl && visits.length > 0) {
    const ratings = visits.filter(v => v.rating).map(v => parseFloat(v.rating));
    if (ratings.length > 0) {
      histogramEl.appendChild(RatingsHistogram(ratings));
    }
  }

  // Passkeys und Konto löschen stehen im Fenster "Profil bearbeiten", nicht
  // am Ende der Profilseite. Dort musste man erst an allen Reviews vorbei
  // scrollen, um sie zu finden.
  //
  // Gefüllt wird erst beim ersten Öffnen: die Passkey-Liste ist eine Anfrage
  // an Supabase, und die braucht nur, wer das Fenster wirklich aufmacht.
  function kontoBereichFuellen() {
    const ziel = page.querySelector('#profilKonto');
    if (!ziel || ziel.dataset.gefuellt) return;
    ziel.dataset.gefuellt = '1';

    // Mitteilungen zuerst: sie betreffen den Alltag, Passkeys und Löschen
    // braucht man selten. Kann der Browser keine, bleibt der Bereich weg.
    const mitteilungen = mitteilungenBereich();
    if (mitteilungen) ziel.appendChild(mitteilungen);

    // Mails gelten fürs Konto, nicht fürs Gerät – deshalb gleich darunter,
    // aber auch dann, wenn der Browser keine Push-Mitteilungen kann.
    ziel.appendChild(mailBereich());

    // Passkeys nur in Browsern, die WebAuthn können. Sonst stünde da ein
    // Knopf, der beim Drücken bloß "geht nicht" sagt.
    if (passkeysMoeglich()) {
      ziel.appendChild(passkeyBereich(user.id));
    }

    // Die eigenen Daten als Datei, direkt über dem Löschen: wer geht, will
    // sie oft vorher mitnehmen.
    ziel.appendChild(datenExportBereich());

    // Konto löschen: zuunterst, abgesetzt von allem anderen. Das eigentliche
    // Löschen verlangt im nächsten Fenster noch den abgetippten Namen.
    const bereich = document.createElement('div');
    bereich.className = 'konto-loeschen';
    bereich.innerHTML = `
      <button class="btn btn--ghost btn--sm konto-loeschen__knopf" id="deleteAccountBtn">
        Konto löschen
      </button>
      <p class="form-hint">Endgültig, mit allem, was du geloggt hast.</p>
      <p class="rechtstext-zeile">
        <a class="rechtstext-link" href="${escapeHTML(supportMailLink())}">Feedback</a>
        <a class="rechtstext-link" href="#/datenschutz">Datenschutz</a>
        <a class="rechtstext-link" href="#/bildnachweise">Bildnachweise</a>
      </p>`;

    bereich.querySelector('#deleteAccountBtn').addEventListener('click', () => {
      document.body.appendChild(kontoLoeschModal(user.name || '', {
        abende: visits.length,
        markierungen: seenOperaList(visits, store.getSeenOperas())
          .filter(e => e.abende === 0).length,
        listen: lists.length,
      }));
    });

    ziel.appendChild(bereich);
  }

  setTimeout(renderTab, 0);
}

function formatJoinDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const months = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
}
