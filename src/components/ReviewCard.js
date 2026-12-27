// Review Card Component
import { StarRating } from './StarRating.js';
import { icon } from '../components/Icon.js';
import { renderAvatarHTML } from '../data/profileIcons.js';
import { showError, runWithFeedback } from '../components/Toast.js';
import { escapeHTML, visitCredits, besetzungKurz, ausstehendMarke, sitzungsMenge } from '../utils.js';
import { besetzungLesen, personAdresse } from '../data/besetzung.js';
import { store } from '../store/store.js';
import { operaHouses } from '../data/operaHouses.js';
import { operas } from '../data/operas.js';
import { hausMitStadt } from '../data/hausOrt.js';
import * as sb from '../store/supabase.js';
import { isSupabaseConfigured } from '../config.js';
import { tippen } from '../haptik.js';

// Welche Besetzungen gerade aufgeklappt sind, je Besuch – für die Dauer der
// Sitzung (sitzungsMenge). Beim Zurückkommen (ein Name führt auf die
// Personenseite, "Zurück" zurück) baut die App die Seite neu; vorher war die
// Besetzung dann wieder zu (Jonas, 25.11.2026). Gesetzt wird beim Zeichnen,
// also bevor die Scrollposition zurückkommt – die Stelle stimmt.
const offeneBesetzungen = sitzungsMenge('opernlog:offeneBesetzungen');

export function ReviewCard(visit, options = {}) {
  const { showHouse = true, showOpera = true, compact = false, standalone = false } = options;

  // Normalize snake_case data from Supabase
  visit.userId = visit.userId || visit.user_id;
  visit.houseId = visit.houseId || visit.house_id;
  visit.operaId = visit.operaId || visit.opera_id;
  visit.likedBy = visit.likedBy || visit.liked_by || [];
  if (!visit.date && visit.created_at) visit.date = visit.created_at;

  let user = store.getUser(visit.userId);
  if (!user && visit.user) {
    user = visit.user;
  } else if (!user && visit.profiles) {
    user = {
      id: visit.profiles.id,
      name: visit.profiles.username,
      avatar: visit.profiles.avatar_initials,
      avatarIcon: visit.profiles.avatar_icon
    };
  }

  const house = operaHouses.find(h => h.id === visit.houseId);
  const opera = operas.find(o => o.id === visit.operaId);

  // Dirigent, Regie, Besetzung – jedes für sich optional. Leere Felder
  // erzeugen keine Zeile, ein Besuch ganz ohne Angaben keinen Block.
  const credits = visitCredits(visit);
  // Jeder Name führt auf die Personenseite: alle eigenen Abende mit dieser
  // Person (src/pages/PersonDetail.js).
  //
  // Seit 25.11.2026 als kleine Liste, Rolle links und Name rechts – egal ob
  // "Anna Netrebko (Tosca)" oder "Tosca: Anna Netrebko" eingetragen wurde.
  // Vorher stand jede Zeile so da, wie sie getippt war, und die beiden
  // Schreibweisen wechselten sich in derselben Besetzung ab.
  const personLink = name => `<a class="person-link" href="${personAdresse(name)}">${escapeHTML(name)}</a>`;
  const besetzungHTML = (castList) => {
    const personen = besetzungLesen(castList);
    if (!personen.length) return '';
    const mitRollen = personen.some(p => p.rolle);
    // Ohne Leerraum zwischen den Elementen: .credit__value bricht an
    // Zeilenumbrüchen um (white-space: pre-line).
    return `<span class="besetzung-liste${mitRollen ? '' : ' besetzung-liste--ohne-rollen'}">${personen.map(p =>
      (mitRollen ? `<span class="besetzung-liste__rolle">${escapeHTML(p.rolle)}</span>` : '')
      + `<span class="besetzung-liste__name">${personLink(p.name)}</span>`).join('')}</span>`;
  };
  const creditRow = (label, html) => html ? `
        <div class="credit">
          <span class="credit__label">${label}</span>
          <span class="credit__value">${html}</span>
        </div>` : '';

  // Die Besetzung ist oft die längste Angabe der Karte – sechs Zeilen und
  // mehr schieben die Review aus dem Blick. Ab drei Zeilen steht deshalb
  // eingeklappt nur eine Kurzfassung da. Dirigent und Regie bleiben offen:
  // sie sind je eine Zeile.
  //
  // Auf der Seite eines einzelnen Besuchs ist sie von Anfang an aufgeklappt.
  // Dort ist man hingegangen, um alles zu lesen.
  const besetzung = besetzungKurz(credits.castList);
  const besetzungRow = () => {
    if (!besetzung.einklappen) return creditRow('Besetzung', besetzungHTML(credits.castList));
    return `
        <div class="credit">
          <span class="credit__label">Besetzung</span>
          <details class="besetzung"${standalone || offeneBesetzungen.has(visit.id) ? ' open' : ''}>
            <summary class="besetzung__summary">
              <span class="besetzung__kurz">${escapeHTML(besetzung.kurz)}</span>
              <span class="besetzung__offen">${besetzung.zeilen.length} Mitwirkende</span>
            </summary>
            <span class="credit__value">${besetzungHTML(credits.castList)}</span>
          </details>
        </div>`;
  };

  const card = document.createElement('div');
  card.className = `review-card ${compact ? 'review-card--compact' : ''} ${standalone ? 'review-card--standalone' : 'review-card--clickable'} fade-in`;

  const isLiked = visit.likedBy && visit.likedBy.includes('user-me');

  card.innerHTML = `
    <div class="review-card__header">
      <div class="review-card__user" data-action="profile" data-user-id="${visit.userId}">
        <div class="avatar avatar--sm" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">${user ? renderAvatarHTML(user.avatar, user.avatarIcon) : '??'}</div>
        <div class="review-card__user-info">
          <span class="review-card__username">${user ? escapeHTML(user.name) : 'Unbekannt'}</span>
          <span class="review-card__date">${formatDate(visit.date)}</span>
        </div>
      </div>
      <div class="review-card__rating"></div>
    </div>
    ${ausstehendMarke(visit)}
    <div class="review-card__koerper"><div class="review-card__inhalt">
    ${showOpera && opera ? `
      <div class="review-card__opera" data-action="opera" data-opera-id="${opera.id}">
        <span class="review-card__opera-info">
          <span class="review-card__opera-title">${opera.title}</span>
          <span class="review-card__opera-composer">${opera.composer}</span>
        </span>
        ${standalone ? `<div class="btn btn--sm btn--outline" style="margin-left: auto;">Zur Oper ›</div>` : ''}
      </div>
    ` : ''}
    ${showHouse && house ? `
      <div class="review-card__house" data-action="house" data-house-id="${house.id}">
        ${icon('pin', { className: 'icon--meta' })}${hausMitStadt(house)}
      </div>
    ` : ''}
    ${credits.any && !compact ? `
      <div class="review-card__credits">
        ${creditRow('Dirigent', credits.conductor && personLink(credits.conductor))}
        ${creditRow('Regie', credits.director && personLink(credits.director))}
        ${besetzungRow()}
      </div>
    ` : ''}
    ${visit.review && !compact ? `
      <p class="review-card__text">${escapeHTML(visit.review)}</p>
    ` : ''}
    </div></div>
    ${visit.ausstehend ? '' : `
    <div class="review-card__actions">
      <button class="btn-icon ${isLiked ? 'btn-icon--active' : ''}" data-action="like" data-haptik data-visit-id="${visit.id}">
        ${icon('heart', { filled: isLiked, label: 'Gefällt mir' })}
        <span class="btn-icon__count">${visit.likes || 0}</span>
      </button>
      <button class="btn-icon" data-action="comment" data-visit-id="${visit.id}">
        ${icon('message', { label: 'Kommentare' })}
        <span class="btn-icon__count">${visit.comments ? visit.comments.length : 0}</span>
      </button>
    </div>`}
    ${visit.comments && visit.comments.length > 0 && !compact ? `
      <div class="review-card__comments">
        ${visit.comments.map(c => {
    let commenter = store.getUser(c.userId);
    if (!commenter && c.user) commenter = c.user;
    const currentUser = store.getCurrentUser();
    const isOwner = currentUser && (c.userId === currentUser.id || c.userId === 'user-me');
    return `
            <div class="comment" style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <span class="comment__user">${commenter ? escapeHTML(commenter.name) : 'Unbekannt'}</span>
                <span class="comment__text">${escapeHTML(c.text)}</span>
              </div>
              ${isOwner ? `<button class="btn-icon comment__delete" data-action="delete-comment" data-comment-id="${c.id}" data-visit-id="${visit.id}" title="Kommentar löschen" style="opacity: 0.6; padding: 0.2rem;">${icon('trash')}</button>` : ''}
            </div>
          `;
  }).join('')}
      </div>
    ` : ''}
    <div class="review-card__comment-input" style="display:none">
      <input type="text" placeholder="Kommentar schreiben..." class="input input--sm comment-input" />
      <button class="btn btn--sm btn--accent submit-comment">Senden</button>
    </div>
  `;

  // Aufgeklappte Besetzung merken (offeneBesetzungen oben).
  card.querySelector('details.besetzung')?.addEventListener('toggle', (e) => {
    if (standalone) return;
    if (e.target.open) offeneBesetzungen.add(visit.id);
    else offeneBesetzungen.delete(visit.id);
  });

  // Rating
  const ratingContainer = card.querySelector('.review-card__rating');
  ratingContainer.appendChild(StarRating(visit.rating, false, null, 'sm'));

  // Event listeners
  card.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]');
    
    if (!action) {
        // If clicking on an input or button, don't navigate
        if (e.target.closest('input') || e.target.closest('button')) return;
        // Auf- und Zuklappen der Besetzung ist kein Klick auf den Besuch.
        if (e.target.closest('summary')) return;
        // Ein Name führt auf die Personenseite, nicht zum Besuch.
        if (e.target.closest('a[href]')) return;
        
        // If it's not standalone, navigate to the visit detail
        if (!standalone) {
            window.location.hash = `#/visit/${visit.id}`;
        }
        return;
    }

    const actionType = action.dataset.action;

    if (actionType === 'like') {
      tippen();
      const btn = action;
      const visitId = action.dataset.visitId;

      if (isSupabaseConfigured() && store.isCloud) {
        // Optimistic UI update
        const wasLiked = btn.classList.contains('btn-icon--active');
        const countEl = btn.querySelector('.btn-icon__count');
        const previousCount = countEl.textContent;
        btn.classList.toggle('btn-icon--active');
        btn.querySelector('.icon').outerHTML = icon('heart', { filled: !wasLiked, label: 'Gefällt mir' });
        countEl.textContent = Math.max(0, parseInt(countEl.textContent) + (wasLiked ? -1 : 1));

        sb.toggleLike('visit', visitId).catch(e => {
          // Anzeige zurückdrehen – sonst zeigt sie einen Like, den es nicht gibt
          btn.classList.toggle('btn-icon--active', wasLiked);
          btn.querySelector('.icon').outerHTML = icon('heart', { filled: wasLiked, label: 'Gefällt mir' });
          countEl.textContent = previousCount;
          console.error('Like fehlgeschlagen', e);
          showError('Like konnte nicht gespeichert werden');
        });
      } else {
        store.toggleLikeVisit(visitId);
        const isNowLiked = visit.likedBy && visit.likedBy.includes('user-me');
        btn.querySelector('.icon').outerHTML = icon('heart', { filled: isNowLiked, label: 'Gefällt mir' });
        btn.querySelector('.btn-icon__count').textContent = visit.likes || 0;
        btn.classList.toggle('btn-icon--active', isNowLiked);
      }
    }

    if (actionType === 'comment') {
      const input = card.querySelector('.review-card__comment-input');
      input.style.display = input.style.display === 'none' ? 'flex' : 'none';
      if (input.style.display === 'flex') {
        input.querySelector('input').focus();
      }
    }

    if (actionType === 'profile') {
      window.location.hash = `#/profile/${action.dataset.userId}`;
    }

    if (actionType === 'opera') {
      window.location.hash = `#/opera/${action.dataset.operaId}`;
    }

    if (actionType === 'house') {
      window.location.hash = `#/house/${action.dataset.houseId}`;
    }
    if (actionType === 'delete-comment') {
      const commentId = action.dataset.commentId;
      const visitId = action.dataset.visitId;
      if (!confirm('Kommentar wirklich löschen?')) return;

      const commentEl = action.closest('.comment');
      const countSpan = card.querySelector('[data-action="comment"] .btn-icon__count');

      (async () => {
        if (store.isCloud && isSupabaseConfigured()) {
          const ok = await runWithFeedback(() => sb.deleteCommentCloud(commentId), {
            failure: 'Kommentar konnte nicht gelöscht werden',
          });
          if (!ok) return;
        }
        store.removeComment(visitId, commentId);
        commentEl.remove();
        if (countSpan) countSpan.textContent = Math.max(0, parseInt(countSpan.textContent) - 1);
      })();
    }
  });

  // Comment submit
  const submitBtn = card.querySelector('.submit-comment');
  if (submitBtn) {
    submitBtn.addEventListener('click', async () => {
      const input = card.querySelector('.comment-input');
      const text = input.value.trim();
      if (text) {
        // Optimistic UI update
        input.value = '';
        card.querySelector('.review-card__comment-input').style.display = 'none';

        const commentsDiv = card.querySelector('.review-card__comments') || document.createElement('div');
        commentsDiv.className = 'review-card__comments';
        const user = store.getCurrentUser();
        commentsDiv.innerHTML += `
          <div class="comment fade-in">
            <span class="comment__user">${escapeHTML(user.name)}</span>
            <span class="comment__text">${escapeHTML(text)}</span>
          </div>
        `;
        if (!card.querySelector('.review-card__comments')) {
          card.querySelector('.review-card__actions').after(commentsDiv);
        }

        const countEl = card.querySelector('[data-action="comment"] .btn-icon__count');
        countEl.textContent = parseInt(countEl.textContent) + 1;

        // Save to backend or local
        if (store.isCloud && isSupabaseConfigured()) {
          try {
            const newComment = await sb.addCommentCloud(visit.id, text);
            store.addComment(visit.id, text, newComment.id);
            // Re-render entirely is better but for now let's just trigger a reload of the UI by calling render again from parent, or simply replacing the dom element ID.
            // Since ReviewCard is a component, it relies on its parent to redraw usually, but it performs optimistic UI updates above.
          } catch (err) {
            // Optimistisch eingefügten Kommentar wieder entfernen
            console.error('Kommentar senden fehlgeschlagen', err);
            commentsDiv.lastElementChild?.remove();
            countEl.textContent = Math.max(0, parseInt(countEl.textContent) - 1);
            // Der Text kommt zurück ins Feld – außer, es steht schon Neues darin.
            if (!input.value.trim()) input.value = text;
            card.querySelector('.review-card__comment-input').style.display = 'flex';
            showError('Kommentar konnte nicht gesendet werden');
          }
        } else {
          store.addComment(visit.id, text);
        }
      }
    });

    const commentInput = card.querySelector('.comment-input');
    if (commentInput) {
      commentInput.addEventListener('keydown', (e) => {
        // Nicht mitten in einer Eingabe mit Zeichenauswahl (Japanisch,
        // Chinesisch, Wortvorschläge mancher Tastaturen): dort bestätigt
        // Enter erst das Wort, und der Kommentar ginge halb fertig ab.
        if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) submitBtn.click();
      });
    }
  }

  return card;
}

function formatDate(dateStr) {
  if (!dateStr) return 'Unbekannt';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return 'Unbekannt';
  const months = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  return `${date.getDate()}. ${months[date.getMonth()]} ${date.getFullYear()}`;
}
