// Lists Page
import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { renderAvatarHTML } from '../data/profileIcons.js';
import { runWithFeedback } from '../components/Toast.js';
import { escapeHTML, leerbar, passtZurSuche } from '../utils.js';
import { operas } from '../data/operas.js';
import { operaHouses } from '../data/operaHouses.js';
import { hausMitStadt } from '../data/hausOrt.js';
import { leerHTML } from '../components/Leer.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { abendWahl } from '../components/AbendWahl.js';
import { ABEND_TYP, listenAbende, abendKurz, vorschauTitel } from '../data/abendListe.js';
import { heuteIso } from '../utils.js';
import { alsSuchfeld } from '../formular.js';

export function ListsPage() {
  const page = document.createElement('div');
  page.className = 'page page--lists';

  page.innerHTML = `
    ${zurueckLink('#/')}
    <div class="page-header">
      <h1 class="page-header__title">${icon('list')}Listen</h1>
      <p class="page-header__subtitle">Werke, Häuser und Abende, von dir zusammengestellt</p>
    </div>
    
    <div id="listsContent"></div>
    
    <div id="createListModal" class="modal" style="display:none">
      <div class="modal__overlay"></div>
      <div class="modal__content">
        <h2 class="modal__title">Neue Liste erstellen</h2>
        <div class="form-group">
          <label class="form-label">Name</label>
          <input type="text" class="input" id="listName" placeholder="z.B. Meine Mozart-Favoriten" />
        </div>
        <div class="form-group">
          <label class="form-label">Beschreibung</label>
          <textarea class="input textarea" id="listDesc" rows="2" placeholder="Worum geht es in dieser Liste?"></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Typ</label>
          <select class="select" id="listType">
            <option value="operas">Opern</option>
            <option value="houses">Opernhäuser</option>
            <option value="${ABEND_TYP}">Abende – gesehen oder vorgemerkt</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Einträge hinzufügen</label>
          <div id="abendWahlOrt" hidden></div>
          <div class="autocomplete" id="katalogSuche">
            <input type="text" class="input" id="listItemSearch" placeholder="Suchen..." autocomplete="off" />
            <div class="autocomplete__list" id="listItemResults"></div>
          </div>
          <div class="selected-items" id="selectedItems"></div>
        </div>
        <div class="form-actions">
          <button class="btn btn--primary" id="saveListBtn">Liste erstellen</button>
          <button class="btn btn--outline" id="closeListModalBtn">Abbrechen</button>
        </div>
      </div>
    </div>
  `;

  let selectedItems = [];

  function renderContent() {
    const content = page.querySelector('#listsContent');
    content.innerHTML = '';

    const myLists = store.getMyLists();

    const createBtn = document.createElement('button');
    createBtn.className = 'btn btn--primary btn--lg create-list-btn';
    createBtn.textContent = '+ Neue Liste erstellen';
    createBtn.addEventListener('click', () => {
      selectedItems = [];
      typWechseln();
      page.querySelector('#createListModal').style.display = 'flex';
    });
    content.appendChild(createBtn);

    if (myLists.length === 0) {
      // Ohne eigenen Knopf: "Neue Liste erstellen" steht direkt darüber.
      content.insertAdjacentHTML('beforeend', leerHTML({
        zeichen: 'list',
        titel: 'Noch keine Listen',
        text: 'Stell Werke, Häuser oder Abende zusammen – deine Lieblingsopern etwa, die Häuser einer Reise oder alle Kosky-Abende des Jahres.',
      }));
    } else {
      const grid = document.createElement('div');
      grid.className = 'lists-grid';
      myLists.forEach(list => renderListCard(grid, list, true));
      content.appendChild(grid);
    }
  }

  function renderListCard(container, list, canDelete) {
    const user = store.getUser(list.userId);
    const titel = vorschauTitel(list);

    const card = document.createElement('div');
    card.className = 'list-card fade-in';
    card.innerHTML = `
      <div class="list-card__header">
        <h3 class="list-card__name">${escapeHTML(list.name)}</h3>
        ${canDelete && list.type !== 'wishlist' ? `<button class="btn-icon list-card__delete" data-list-id="${list.id}" title="Liste löschen">${icon('trash')}</button>` : ''}
      </div>
      <p class="list-card__desc">${escapeHTML(list.description || '')}</p>
      <div class="list-card__user">
        <div class="avatar avatar--xs" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)">${user ? renderAvatarHTML(user.avatar, user.avatarIcon) : '??'}</div>
        <span>${user ? escapeHTML(user.name) : 'Unbekannt'}</span>
      </div>
      <div class="list-card__items">
        ${titel.slice(0, 5).map(t => `
          <span class="list-card__item">${escapeHTML(t)}</span>
        `).join('')}
        ${titel.length > 5 ? `<span class="list-card__more">+${titel.length - 5} weitere</span>` : ''}
      </div>
      <div class="list-card__meta">
        <span>${list.items.length} Einträge</span>
        <span>${icon('heart', { className: 'icon--meta' })}${list.likes || 0}</span>
        ${list.type !== 'wishlist' ? `<span>${icon('message', { className: 'icon--meta' })}${list.comments ? list.comments.length : 0}</span>` : ''}
      </div>
    `;

    if (canDelete) {
      const delBtn = card.querySelector('.list-card__delete');
      if (delBtn) {
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!confirm('Liste wirklich löschen?')) return;
          const ok = await runWithFeedback(() => store.deleteList(list.id), {
            failure: 'Liste konnte nicht gelöscht werden',
          });
          if (ok) renderContent();
        });
      }
    }

    // Click card to open list detail
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      window.location.hash = `#/list/${list.id}`;
    });

    container.appendChild(card);
  }

  // Modal
  const modal = page.querySelector('#createListModal');
  page.querySelector('#closeListModalBtn').addEventListener('click', () => { modal.style.display = 'none'; });
  page.querySelector('.modal__overlay').addEventListener('click', () => { modal.style.display = 'none'; });

  // Item search
  const itemSearch = page.querySelector('#listItemSearch');
  leerbar(itemSearch);
  alsSuchfeld(itemSearch);
  const itemResults = page.querySelector('#listItemResults');

  itemSearch.addEventListener('input', () => {
    const query = itemSearch.value.toLowerCase();
    const type = page.querySelector('#listType').value;

    if (query.length < 1) { itemResults.style.display = 'none'; return; }

    const source = type === 'operas' ? operas : operaHouses;
    const matches = source.filter(item => {
      const name = item.title || item.name;
      const extra = item.composer || item.city || '';
      return passtZurSuche(query, name, extra) && !selectedItems.includes(item.id);
    }).slice(0, 6);

    itemResults.innerHTML = '';
    itemResults.style.display = matches.length ? 'block' : 'none';

    matches.forEach(item => {
      const el = document.createElement('div');
      el.className = 'autocomplete__item';
      el.textContent = item.title ? `${item.title}${item.composer ? ` – ${item.composer}` : ''}` : hausMitStadt(item, '()');
      el.addEventListener('click', () => {
        selectedItems.push(item.id);
        renderSelectedItems();
        itemSearch.value = '';
        itemResults.style.display = 'none';
      });
      itemResults.appendChild(el);
    });
  });

  // Abende werden anders gewählt als Werke und Häuser: aus den eigenen,
  // mit eigener Suche (components/AbendWahl.js).
  const abendOrt = page.querySelector('#abendWahlOrt');
  let wahl = null;

  function typWechseln() {
    const abende = page.querySelector('#listType').value === ABEND_TYP;
    page.querySelector('#katalogSuche').hidden = abende;
    abendOrt.hidden = !abende;
    abendOrt.innerHTML = '';
    wahl = null;
    if (abende) {
      wahl = abendWahl({
        istGewaehlt: k => selectedItems.includes(k),
        waehlen: keys => {
          selectedItems.push(...keys.filter(k => !selectedItems.includes(k)));
          renderSelectedItems();
        },
      });
      abendOrt.appendChild(wahl);
    }
    renderSelectedItems();
  }

  function renderSelectedItems() {
    const container = page.querySelector('#selectedItems');
    const type = page.querySelector('#listType').value;

    container.innerHTML = '';
    if (type === ABEND_TYP) {
      listenAbende(selectedItems, { besuche: store.getAllVisits(), heute: heuteIso() }).forEach(a => {
        const tag = document.createElement('span');
        tag.className = 'tag tag--removable';
        tag.innerHTML = `${escapeHTML(abendKurz(a))} <span class="tag__remove" role="button" aria-label="Entfernen">×</span>`;
        tag.querySelector('.tag__remove').addEventListener('click', () => {
          selectedItems = selectedItems.filter(k => k !== a.schluessel);
          renderSelectedItems();
          wahl?.neuZeichnen();
        });
        container.appendChild(tag);
      });
      return;
    }

    const source = type === 'operas' ? operas : operaHouses;
    selectedItems.forEach(id => {
      const item = source.find(i => i.id === id);
      if (!item) return;
      const tag = document.createElement('span');
      tag.className = 'tag tag--removable';
      tag.innerHTML = `${item.title || item.name} <span class="tag__remove" data-id="${id}">×</span>`;
      tag.querySelector('.tag__remove').addEventListener('click', () => {
        selectedItems = selectedItems.filter(i => i !== id);
        renderSelectedItems();
      });
      container.appendChild(tag);
    });
  }

  // Type change resets items
  page.querySelector('#listType').addEventListener('change', () => {
    selectedItems = [];
    typWechseln();
  });

  // Save list
  page.querySelector('#saveListBtn').addEventListener('click', async () => {
    const name = page.querySelector('#listName').value.trim();
    const desc = page.querySelector('#listDesc').value.trim();
    const type = page.querySelector('#listType').value;

    if (!name) return;
    if (selectedItems.length === 0) return;

    const created = await runWithFeedback(
      () => store.addList({ name, description: desc, type, items: [...selectedItems] }),
      { failure: 'Liste konnte nicht angelegt werden' }
    );
    if (!created) return;
    modal.style.display = 'none';

    // Reset form
    page.querySelector('#listName').value = '';
    page.querySelector('#listDesc').value = '';
    selectedItems = [];

    renderContent();
  });

  setTimeout(renderContent, 0);

  return page;
}
