// List Detail Page – shows all items of a list
import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { runWithFeedback, showError, showToast } from '../components/Toast.js';
import { teilenLink, listenLink } from '../teilen.js';
import { kalenderHerunterladen } from '../kalender.js';
import { listenKalender, listenTermine, listenDateiname } from '../listenKalender.js';
import { spielplan } from '../data/spielplan.js';
import { escapeHTML, coverBackground, getCachedPosition } from '../utils.js';
import { spielplanBlock, spielplanQuelle, nachStandortOrdnen } from '../components/SpielplanBlock.js';
import { operas } from '../data/operas.js';
import { operaHouses } from '../data/operaHouses.js';
import { hausMitStadt } from '../data/hausOrt.js';
import * as sb from '../store/supabase.js';
import { isSupabaseConfigured } from '../config.js';
import { composerFarbe } from '../data/composerFarben.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { ABEND_TYP, listenAbende } from '../data/abendListe.js';
import { bekannterAbend } from '../data/hausBesetzung.js';
import { abendWahl, hausAngabenLaden, abendStatusText } from '../components/AbendWahl.js';
import { heuteIso, datumKurz } from '../utils.js';

/**
 * Die Abende des Besitzers einer Liste: eigene aus dem Store, fremde aus der
 * Cloud (Abende sind öffentlich). Ohne sie stünde bei keinem Eintrag, ob er
 * gesehen ist – die Liste selbst nennt nur Werk, Haus und Datum.
 */
async function besucheDesBesitzers(list, isOwner) {
  if (isOwner) return store.getAllVisits();
  const besitzer = list.user_id || list.userId;
  if (!besitzer || !isSupabaseConfigured()) return [];
  try {
    return await sb.getUserVisitsCloud(besitzer);
  } catch (e) {
    console.warn('[Liste] Abende des Besitzers', e);
    return [];
  }
}

/** Eine Karte je Abend – das Werk im Bild, darunter wann, wo, wer. */
function abendKarte(a, { isOwner, entfernen }) {
  const card = document.createElement('div');
  card.className = 'list-detail-card list-detail-card--abend';
  card.dataset.schluessel = a.schluessel;
  const color = composerFarbe(a.opera.composer);
  const status = abendStatusText(a);
  const mitwirkende = [
    a.regie ? `Regie: ${a.regie}` : '',
    a.dirigent ? `Dirigat: ${a.dirigent}` : '',
  ].filter(Boolean);
  card.innerHTML = `
    <div class="list-detail-card__image" style="${coverBackground(a.opera.image, `linear-gradient(135deg, ${color}, #14181c)`, 'rgba(0,0,0,0.1), rgba(20,24,28,0.85)', a.opera.bildAusschnitt)}">
      ${status ? `<span class="list-detail-card__status list-detail-card__status--${a.status}">${escapeHTML(status)}</span>` : ''}
      ${isOwner ? `<button class="list-detail-card__remove" title="Aus der Liste nehmen" aria-label="Aus der Liste nehmen">✕</button>` : ''}
    </div>
    <div class="list-detail-card__body">
      <h3 class="list-detail-card__title">${escapeHTML(a.opera.title)}</h3>
      <p class="list-detail-card__subtitle">${icon('calendar', { className: 'icon--meta' })}${escapeHTML(datumKurz(a.datum))} · ${escapeHTML(hausMitStadt(a.haus))}</p>
      ${mitwirkende.length ? `<div class="list-detail-card__meta list-detail-card__meta--mitwirkende">${mitwirkende.map(m => `<span>${escapeHTML(m)}</span>`).join('')}</div>` : ''}
      <div class="list-detail-card__actions">
        ${a.besuch?.id && (isOwner || store.isCloud) ? `<a href="#/visit/${encodeURIComponent(a.besuch.id)}" class="btn btn--primary btn--sm">Zum Abend</a>` : ''}
        <a href="#/opera/${encodeURIComponent(a.operaId)}" class="btn btn--outline btn--sm">Werk</a>
        <a href="#/house/${encodeURIComponent(a.houseId)}" class="btn btn--outline btn--sm">Haus</a>
      </div>
    </div>
  `;
  card.querySelector('.list-detail-card__remove')?.addEventListener('click', (e) => {
    e.stopPropagation();
    entfernen(a);
  });
  return card;
}

/** Fenster zum Ergänzen einer Liste von Abenden. */
function abendeErgaenzen(list, { fertig }) {
  const neu = [];
  const modal = document.createElement('div');
  modal.className = 'modal modal--active';
  modal.innerHTML = `
    <div class="modal__overlay"></div>
    <div class="modal__content">
      <h2 class="modal__title">Abende hinzufügen</h2>
      <div id="abendWahlOrt"></div>
      <div class="form-actions" style="margin-top: 1rem;">
        <button class="btn btn--primary" id="abendeUebernehmenBtn" disabled>Hinzufügen</button>
        <button class="btn btn--outline" id="abendeAbbrechenBtn">Abbrechen</button>
      </div>
    </div>
  `;
  const knopf = modal.querySelector('#abendeUebernehmenBtn');
  const wahl = abendWahl({
    istGewaehlt: k => list.items.includes(k) || neu.includes(k),
    waehlen: keys => {
      neu.push(...keys.filter(k => !neu.includes(k) && !list.items.includes(k)));
      knopf.disabled = !neu.length;
      knopf.textContent = neu.length ? `${neu.length} hinzufügen` : 'Hinzufügen';
    },
  });
  modal.querySelector('#abendWahlOrt').appendChild(wahl);
  const schliessen = () => modal.remove();
  modal.querySelector('.modal__overlay').addEventListener('click', schliessen);
  modal.querySelector('#abendeAbbrechenBtn').addEventListener('click', schliessen);
  knopf.addEventListener('click', async () => {
    knopf.disabled = true;
    const ok = await runWithFeedback(() => store.updateList(list.id, { items: [...list.items, ...neu] }), {
      failure: 'Abende konnten nicht hinzugefügt werden',
    });
    if (!ok) { knopf.disabled = false; return; }
    schliessen();
    fertig();
  });
  document.body.appendChild(modal);
  modal.querySelector('#abendSuche')?.focus();
}

export function ListDetailPage(listId) {
  const page = document.createElement('div');
  page.className = 'page page--list-detail fade-in';

  async function render() {
    // Try local first, then cloud
    const allLists = store.getMyLists();
    let list = allLists.find(l => l.id === listId);

    if (!list && isSupabaseConfigured()) {
      page.innerHTML = '<div class="loading-spinner"><div class="spinner"></div> Lade Liste...</div>';
      try {
        list = await sb.getListByIdCloud(listId);
      } catch (e) {
        console.error('[Liste laden]', e);
        showError('Liste konnte nicht geladen werden.');
      }
    }

    if (!list) {
      page.innerHTML = `
        <div class="empty-state">
          <p>Liste nicht gefunden.</p>
          <a href="#/lists" class="btn btn--primary">← Zurück zu Listen</a>
        </div>
      `;
      return;
    }

    const isWishlist = list.type === 'wishlist';
    const isAbende = list.type === ABEND_TYP;
    const isOwner = list.userId === 'user-me' || list.user_id === store._profile?.id;

    // Resolve items based on type
    const isOpera = list.type === 'operas' || list.type === 'wishlist';
    const besucheBesitzer = isAbende ? await besucheDesBesitzers(list, isOwner) : [];
    const abendeAufloesen = () => listenAbende(list.items, { besuche: besucheBesitzer, heute: heuteIso(), hausAngaben: bekannterAbend });
    const items = isAbende
      ? abendeAufloesen()
      : isOpera
        ? list.items.map(id => operas.find(o => o.id === id)).filter(Boolean)
        : list.items.map(id => operaHouses.find(h => h.id === id)).filter(Boolean);

    const isLiked = list.liked_by && list.liked_by.includes('user-me');
    // Öffentliche Listen in der Datenbank lassen sich per Link teilen
    // (opernlog.de/liste/<id>, api/liste.mjs) – auch die anderer.
    const teilLink = listenLink(list);

    page.innerHTML = `
      <div class="page-header">
        ${zurueckLink('#/lists')}
        <h1 class="page-header__title">${isWishlist ? icon('star') : icon('list')}${escapeHTML(list.name)}</h1>
        ${list.description ? `<p class="page-header__subtitle">${escapeHTML(list.description)}</p>` : ''}
        <div style="display: flex; align-items: center; gap: 1rem; margin-top: 0.5rem">
          <p class="list-detail-count" style="margin: 0">${items.length} ${items.length === 1 ? 'Eintrag' : 'Einträge'}</p>
          ${!isWishlist ? `
            <button class="btn-icon ${isLiked ? 'btn-icon--active' : ''}" id="listLikeBtn">
              ${icon('heart', { filled: isLiked, label: 'Gefällt mir' })}
              <span class="btn-icon__count" id="listLikeCount">${list.likes || 0}</span>
            </button>
          ` : ''}
          ${teilLink ? `<button type="button" class="btn btn--outline btn--sm" id="listTeilenBtn">${icon('share')}Teilen</button>` : ''}
        </div>
      </div>
      <div id="listDetailContent"></div>
    `;

    page.querySelector('#listTeilenBtn')?.addEventListener('click', async () => {
      const ergebnis = await teilenLink({ titel: list.name, url: teilLink, protokoll: 'Liste teilen' });
      if (ergebnis === 'kopiert') showToast('Link zur Liste kopiert');
      else if (ergebnis === 'fehlgeschlagen') showError('Teilen hat nicht geklappt.', { melden: false });
    });

    const likeBtn = page.querySelector('#listLikeBtn');
    if (likeBtn) {
      likeBtn.addEventListener('click', async () => {
        if (!store.isCloud || !isSupabaseConfigured()) {
          showError('Zum Liken musst du angemeldet sein.', { melden: false });
          return;
        }
        if (likeBtn.disabled) return;

        const countSpan = page.querySelector('#listLikeCount');
        // Das Herz ist ein SVG (.icon). Hier stand span:first-child – das
        // fand nichts, der Klick warf, und die Zahl blieb stehen, obwohl
        // der Like gespeichert war.
        const zeigen = (liked, zahl) => {
          likeBtn.classList.toggle('btn-icon--active', liked);
          likeBtn.querySelector('.icon').outerHTML = icon('heart', { filled: liked, label: 'Gefällt mir' });
          countSpan.textContent = zahl;
        };
        const warGeliked = likeBtn.classList.contains('btn-icon--active');
        const vorher = countSpan.textContent;

        zeigen(!warGeliked, Math.max(0, parseInt(vorher, 10) + (warGeliked ? -1 : 1)));
        likeBtn.disabled = true;
        try {
          await sb.toggleLike('list', list.id);
        } catch (e) {
          // Anzeige zurückdrehen – sonst zeigt sie einen Like, den es nicht gibt
          console.error('Like fehlgeschlagen', e);
          zeigen(warGeliked, vorher);
          showError('Like konnte nicht gespeichert werden');
        } finally {
          likeBtn.disabled = false;
        }
      });
    }

    const content = page.querySelector('#listDetailContent');

    if (isAbende) {
      // Abende: nach Datum, mit Status; Besitzer ergänzen und streichen hier.
      // Kommentare gibt es wie bei jeder Liste (unten).
      const aktionen = document.createElement('div');
      aktionen.className = 'list-detail-add';
      if (isOwner) {
        const plus = document.createElement('button');
        plus.className = 'btn btn--primary';
        plus.id = 'abendeHinzufuegenBtn';
        plus.textContent = '+ Abende hinzufügen';
        plus.addEventListener('click', () => abendeErgaenzen(list, { fertig: render }));
        aktionen.appendChild(plus);
      }
      // Alle kommenden Abende in einer Kalenderdatei (src/listenKalender.js).
      // Auf iPhone und iPad kommt sie vom Server, sonst bliebe sie in
      // "Dateien" – das geht nur bei öffentlichen Listen in der Datenbank.
      const kalenderOptionen = () => ({ spielplan, plaene: isOwner ? store.getGeplant() : [], heute: heuteIso(), hausAngaben: bekannterAbend });
      const kommend = listenTermine(items, kalenderOptionen()).length;
      if (kommend) {
        const kalender = document.createElement('button');
        kalender.type = 'button';
        kalender.className = 'btn btn--outline';
        kalender.id = 'abendeKalenderBtn';
        kalender.innerHTML = `${icon('calendar')}${kommend === 1 ? 'In den Kalender' : `Alle ${kommend} in den Kalender`}`;
        kalender.addEventListener('click', () => {
          const text = listenKalender(list, abendeAufloesen(), kalenderOptionen());
          if (!text) return;
          kalenderHerunterladen(text, listenDateiname(list), globalThis, {
            aufDemServer: listenLink(list) ? `/liste/${encodeURIComponent(list.id)}/kalender.ics` : null,
          });
          showToast(kommend === 1 ? 'Kalendereintrag erstellt' : `Kalenderdatei mit ${kommend} Abenden erstellt`);
        });
        aktionen.appendChild(kalender);
      }
      if (aktionen.children.length) content.appendChild(aktionen);
      const grid = document.createElement('div');
      grid.className = 'list-detail-grid';
      const zeichnen = (abende) => {
        grid.innerHTML = '';
        if (!abende.length) {
          grid.innerHTML = `<div class="empty-state"><p>Diese Liste ist noch leer.</p>${isOwner ? '<p class="text-muted">Nimm Abende auf, die du gesehen oder vorgemerkt hast.</p>' : ''}</div>`;
          return;
        }
        abende.forEach(a => grid.appendChild(abendKarte(a, {
          isOwner,
          entfernen: async (x) => {
            const ok = await runWithFeedback(() => store.updateList(list.id, { items: list.items.filter(k => k !== x.schluessel) }), {
              failure: 'Abend konnte nicht aus der Liste genommen werden',
            });
            if (ok) render();
          },
        })));
      };
      zeichnen(items);
      content.appendChild(grid);
      // Regie und Dirigat aus den Angaben der Häuser – nachgeladen, dann neu.
      hausAngabenLaden(items).then(() => { if (grid.isConnected) zeichnen(abendeAufloesen()); });
    } else if (items.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <p>Diese Liste ist noch leer.</p>
          ${isWishlist && isOwner
          ? '<p class="text-muted">Stöbere durch die <a href="#/operas" class="link">Opernwerke</a> und füge Werke hinzu!</p>'
          : ''}
        </div>
      `;
      return;
    }

    // Werke und Häuser. Abende stehen schon oben, nur die Kommentare folgen.
    const katalogEintraege = isAbende ? [] : items;
    const grid = document.createElement('div');
    grid.className = 'list-detail-grid';
    // Auf der Wunschliste steht bei jedem Werk, wo es demnächst läuft, die
    // nächsten Häuser zuerst. Sofort mit dem gespeicherten Standort; dazu
    // wird nach dem aktuellen gefragt (siehe unten).
    const position = isWishlist ? getCachedPosition() : null;

    katalogEintraege.forEach(item => {
      const card = document.createElement('div');
      card.className = 'list-detail-card';

      if (isOpera) {
        const color = composerFarbe(item.composer);

        card.innerHTML = `
          <div class="list-detail-card__image" style="${coverBackground(item.image, `linear-gradient(135deg, ${color}, #14181c)`, 'rgba(0,0,0,0.1), rgba(20,24,28,0.85)', item.bildAusschnitt)}">
            ${isWishlist && isOwner ? `<button class="list-detail-card__remove" title="Entfernen">✕</button>` : ''}
          </div>
          <div class="list-detail-card__body">
            <h3 class="list-detail-card__title">${item.title}</h3>
            <p class="list-detail-card__subtitle">${icon('music', { className: 'icon--meta' })}${item.composer}</p>
            <div class="list-detail-card__meta">
              <span>${item.genre || ''}</span>
              <span>${item.yearComposed || ''}</span>
              <span>${item.language || ''}</span>
            </div>
            <div class="list-detail-card__actions">
              <a href="#/opera/${item.id}" class="btn btn--outline btn--sm">Details</a>
              ${isWishlist && isOwner ? `<a href="#/log?opera=${item.id}" class="btn btn--primary btn--sm">+ Loggen</a>` : ''}
            </div>
            ${isWishlist ? spielplanBlock(item.id, position) : ''}
          </div>
        `;

        if (isWishlist && isOwner) {
          const removeBtn = card.querySelector('.list-detail-card__remove');
          if (removeBtn) {
            removeBtn.addEventListener('click', async (e) => {
              e.stopPropagation();
              const ok = await runWithFeedback(() => store.removeFromWishlist(item.id), {
                failure: 'Konnte nicht von der Wunschliste entfernt werden',
              });
              if (ok) render();
            });
          }
        }
      } else {
        // Opera house
        card.innerHTML = `
          <div class="list-detail-card__image" style="${coverBackground(item.imageUrl, `linear-gradient(135deg, ${item.color || '#8b1a2b'}, #14181c)`, 'rgba(0,0,0,0.1), rgba(20,24,28,0.85)', item.bildAusschnitt)}">
          </div>
          <div class="list-detail-card__body">
            <h3 class="list-detail-card__title">${escapeHTML(item.name)}</h3>
            <p class="list-detail-card__subtitle">${icon('pin', { className: 'icon--meta' })}${escapeHTML([item.city, item.state].filter(Boolean).join(', '))}</p>
            ${item.capacity || item.founded ? `<div class="list-detail-card__meta">${item.capacity ? `<span>${icon('seat', { className: 'icon--meta' })}${item.capacity} Plätze</span>` : ''}${item.founded ? `<span>${icon('calendar', { className: 'icon--meta' })}Gegründet ${item.founded}</span>` : ''}</div>` : ''}
            <div class="list-detail-card__actions">
              <a href="#/house/${item.id}" class="btn btn--outline btn--sm">Details</a>
            </div>
          </div>
        `;
      }

      grid.appendChild(card);
    });

    if (!isAbende) content.appendChild(grid);
    if (isWishlist) content.appendChild(spielplanQuelle());

    // Die Häuser nach dem Standort ordnen, wo er schon erlaubt ist.
    if (isWishlist && items.length) nachStandortOrdnen(grid, position);

    // Comments Section (if not wishlist)
    if (!isWishlist) {
      const commentsDiv = document.createElement('div');
      commentsDiv.className = 'list-detail-comments';
      commentsDiv.style.marginTop = '3rem';

      const commentsHtml = (list.comments || []).map(c => {
        let commenter = store.getUser(c.userId);
        if (!commenter && c.user) commenter = c.user;
        const isOwner = c.userId === store.getCurrentUser().id || c.userId === 'user-me';

        return `
          <div class="comment" style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <span class="comment__user">${commenter ? escapeHTML(commenter.name) : 'Unbekannt'}</span>
              <span class="comment__text">${escapeHTML(c.text)}</span>
            </div>
            ${isOwner ? `<button class="btn-icon comment__delete" data-comment-id="${c.id}" title="Kommentar löschen" style="opacity: 0.6; padding: 0.2rem;">${icon('trash')}</button>` : ''}
          </div>
        `;
      }).join('');

      commentsDiv.innerHTML = `
        <h3 style="margin-bottom: 1rem;">Kommentare (${list.comments ? list.comments.length : 0})</h3>
        <div class="comments-list" style="margin-bottom: 1.5rem;">
          ${commentsHtml || '<p class="text-muted">Noch keine Kommentare. Schreibe den ersten!</p>'}
        </div>
        <div class="comment-input-area" style="display: flex; gap: 0.5rem;">
          <input type="text" class="input input--sm" id="newCommentText" placeholder="Kommentar schreiben..." style="flex: 1;" />
          <button class="btn btn--sm btn--accent" id="submitCommentBtn">Senden</button>
        </div>
      `;

      // Attach event listeners for delete buttons
      const deleteBtns = commentsDiv.querySelectorAll('.comment__delete');
      deleteBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const deleteBtn = e.target.closest('.comment__delete');
          if (!deleteBtn) return;
          const commentId = deleteBtn.dataset.commentId;
          const commentEl = deleteBtn.closest('.comment');
          if (!confirm('Kommentar wirklich löschen?')) return;

          if (isSupabaseConfigured()) {
            const ok = await runWithFeedback(() => sb.deleteCommentCloud(commentId), {
              failure: 'Kommentar konnte nicht gelöscht werden',
            });
            if (!ok) return;
          }

          store.removeComment(list.id, commentId);
          commentEl.remove();
          const header = commentsDiv.querySelector('h3');
          const match = header.textContent.match(/\d+/);
          if (match) {
            header.textContent = `Kommentare (${Math.max(0, parseInt(match[0]) - 1)})`;
          }
        });
      });

      content.appendChild(commentsDiv);

      const submitBtn = commentsDiv.querySelector('#submitCommentBtn');
      const input = commentsDiv.querySelector('#newCommentText');

      submitBtn.addEventListener('click', async () => {
        const text = input.value.trim();
        if (!text) return;

        if (!isSupabaseConfigured()) {
          showError('Kommentare gehen nur mit Konto und Verbindung.', { melden: false });
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = '...';

        try {
          const newComment = await sb.addCommentCloud(list.id, text);
          store.addComment(list.id, text, newComment.id);
          render(); // Re-render to show new comment
        } catch (e) {
          console.error('Comment failed:', e);
          showError('Der Kommentar ließ sich nicht speichern.');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Senden';
        }
      });

      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitBtn.click();
      });
    }
  }

  setTimeout(() => render(), 0);
  return page;
}
