// Opera Houses Browse Page
import { operaHouses } from '../data/operaHouses.js';
import { icon } from '../components/Icon.js';
import { coverBackground, einblendVerzoegerung, escapeHTML, passtZurSuche, kommazahl, leerbar } from '../utils.js';
import { showToast, showError } from '../components/Toast.js';
import { store } from '../store/store.js';
import { HouseMap } from '../components/HouseMap.js';
import { isSupabaseConfigured } from '../config.js';
import { istAdmin } from '../store/supabase.js';
import { besuchteIds } from '../data/visitedHouses.js';
import { katalogModal } from '../components/KatalogFormular.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { filterKnopf, katalogKopf } from '../components/KatalogKopf.js';

export function HousesPage() {
  const page = document.createElement('div');
  page.className = 'page page--houses';

  // Restore persisted filter state
  const savedState = sessionStorage.getItem('houses_activeState') || '';
  const savedSort = sessionStorage.getItem('houses_sort') || 'name';
  const savedSearch = sessionStorage.getItem('houses_search') || '';
  const savedBesucht = sessionStorage.getItem('houses_besucht') || '';

  page.innerHTML = `
    ${zurueckLink('#/')}
    <div class="page-header">
      <h1 class="page-header__title">${icon('building')}Opernhäuser</h1>
      <p class="page-header__subtitle">${operaHouses.length} Häuser entdecken</p>
      <div class="katalog-vorschlag">
          <button class="btn btn--outline btn--sm" id="suggestHouseBtn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;margin-right:4px;vertical-align:text-bottom;">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Fehlendes Haus vorschlagen
          </button>
      </div>
    </div>
    <div class="filters">
      <div class="such-zeile">
       <div class="search-box">
        <svg class="search-box__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input type="text" class="search-box__input" placeholder="Haus oder Stadt suchen..." id="houseSearch" value="${escapeHTML(savedSearch)}" />
       </div>${filterKnopf('houseFilter')}
      </div>
      <p class="treffer-zahl" role="status"></p>
      <div class="filter-falte" id="houseFilter">
      <div class="filter-chips" id="stateFilter"></div>
      <div class="sort-controls">
        <select class="select" id="besuchtFilter" aria-label="Besichtigt">
          <option value=""${savedBesucht === '' ? ' selected' : ''}>Alle Häuser</option>
          <option value="besucht"${savedBesucht === 'besucht' ? ' selected' : ''}>Schon besichtigt</option>
          <option value="offen"${savedBesucht === 'offen' ? ' selected' : ''}>Noch nicht besichtigt</option>
        </select>
        <select class="select" id="houseSort" aria-label="Sortierung">
          <option value="name"${savedSort === 'name' ? ' selected' : ''}>Name A–Z</option>
          <option value="city"${savedSort === 'city' ? ' selected' : ''}>Stadt A–Z</option>
          <option value="capacity-desc"${savedSort === 'capacity-desc' ? ' selected' : ''}>Kapazität ↓</option>
          <option value="founded"${savedSort === 'founded' ? ' selected' : ''}>Gründungsjahr</option>
          <option value="rating"${savedSort === 'rating' ? ' selected' : ''}>Beste Bewertung</option>
        </select>
      </div>
      </div>
    </div>
    <div id="houseMapSlot"></div>
    <div class="card-grid card-grid--houses" id="housesGrid"></div>
  `;

  // Karte der eigenen Abdeckung, über dem Katalog: hier steht ohnehin die
  // Frage "wo war ich schon".
  const houseMapSlot = page.querySelector('#houseMapSlot');

  // State filter chips
  // Nach deutscher Sortierung: die Vorgabe von sort() vergleicht Zeichencodes
  // und stellte "Österreich" hinter "Thüringen".
  const states = [...new Set(operaHouses.map(h => h.state))]
      .sort((a, b) => a.localeCompare(b, 'de'));
  const stateFilter = page.querySelector('#stateFilter');
  let activeState = savedState || null;

  function saveFilterState() {
    sessionStorage.setItem('houses_activeState', activeState || '');
    sessionStorage.setItem('houses_sort', page.querySelector('#houseSort').value);
    sessionStorage.setItem('houses_search', page.querySelector('#houseSearch').value);
    sessionStorage.setItem('houses_besucht', page.querySelector('#besuchtFilter').value);
  }

  const allChip = document.createElement('button');
  allChip.className = `chip${!activeState ? ' chip--active' : ''}`;
  allChip.textContent = 'Alle';
  allChip.addEventListener('click', () => {
    activeState = null;
    saveFilterState();
    renderHouses();
    page.querySelectorAll('.chip').forEach(c => c.classList.remove('chip--active'));
    allChip.classList.add('chip--active');
  });
  stateFilter.appendChild(allChip);

  states.forEach(state => {
    const chip = document.createElement('button');
    chip.className = `chip${activeState === state ? ' chip--active' : ''}`;
    chip.textContent = state;
    chip.addEventListener('click', () => {
      activeState = state;
      saveFilterState();
      renderHouses();
      page.querySelectorAll('.chip').forEach(c => c.classList.remove('chip--active'));
      chip.classList.add('chip--active');
    });
    stateFilter.appendChild(chip);
  });

  // Community stats cache (populated async from cloud)
  let communityHouseStats = {};

  function renderHouses() {
    const grid = page.querySelector('#housesGrid');
    const search = page.querySelector('#houseSearch').value.toLowerCase();
    const sort = page.querySelector('#houseSort').value;
    const besucht = page.querySelector('#besuchtFilter').value;

    // Bei jedem Zeichnen neu, nicht einmal beim Aufbau der Seite: wer einen
    // Abend loggt und hierher zurückkehrt, soll das Haus sofort als besucht
    // sehen – in der Liste wie auf der Karte.
    //
    // Anders als bei den Werken zählt hier nur der geloggte Abend. Eine
    // Markierung ohne Besuch gibt es für Häuser nicht.
    const besuchteHaeuser = besuchteIds(store.getVisitsByUser('user-me'));

    let filtered = operaHouses.filter(h => {
      const matchesSearch = passtZurSuche(search, h.name, h.city);
      const matchesState = !activeState || h.state === activeState;
      const matchesBesucht = !besucht
        || (besucht === 'besucht' ? besuchteHaeuser.has(h.id) : !besuchteHaeuser.has(h.id));
      return matchesSearch && matchesState && matchesBesucht;
    });

    // Liste und Karte zeigen immer denselben Ergebnisbestand. Die Karte wird
    // bei jeder Filteränderung neu aufgebaut, damit kein Punkt eines anderen
    // Bundeslands sichtbar bleibt.
    houseMapSlot.replaceChildren(HouseMap(besuchteHaeuser, filtered));

    // Sort
    filtered.sort((a, b) => {
      switch (sort) {
        case 'name': return a.name.localeCompare(b.name);
        case 'city': return a.city.localeCompare(b.city);
        case 'capacity-desc': return b.capacity - a.capacity;
        case 'founded': return a.founded - b.founded;
        case 'rating': {
          const rA = (communityHouseStats[a.id]?.avg) || store.getAverageRatingForHouse(a.id) || 0;
          const rB = (communityHouseStats[b.id]?.avg) || store.getAverageRatingForHouse(b.id) || 0;
          return rB - rA;
        }
        default: return 0;
      }
    });

    kopf.stand({ filter: [activeState, besucht].filter(Boolean).length, treffer: filtered.length, suche: search });

    grid.innerHTML = '';
    filtered.forEach((house, i) => {
      const avgRating = (communityHouseStats[house.id]?.avg) || store.getAverageRatingForHouse(house.id);
      const visitCount = (communityHouseStats[house.id]?.count) || store.getVisitsByHouse(house.id).length;

      const bannerStyle = coverBackground(
        house.imageUrl,
        `linear-gradient(135deg, ${house.color}, #14181c)`,
        'rgba(20, 24, 28, 0.4), #14181c',
        house.bildAusschnitt
      );

      const card = document.createElement('a');
      card.className = 'house-card fade-in';
      card.href = `#/house/${house.id}`;
      card.style.animationDelay = einblendVerzoegerung(i, 0.05, 6);
      card.style.textDecoration = 'none';
      card.style.color = 'inherit';
      card.innerHTML = `
        <div class="house-card__banner" style="${bannerStyle}">
          <div class="house-card__city-badge">${house.city}</div>
        </div>
        <div class="house-card__content">
          <h3 class="house-card__name">${house.name}</h3>
          <div class="house-card__meta">
            <span>${icon('pin', { className: 'icon--meta' })}${house.city}</span>
            <span>${icon('seat', { className: 'icon--meta' })}${house.capacity} Plätze</span>
            <span>${icon('calendar', { className: 'icon--meta' })}Seit ${house.founded}</span>
          </div>
          <div class="house-card__footer">
            ${avgRating ? `<span class="house-card__rating">★ ${kommazahl(avgRating)}</span>` : '<span class="house-card__rating house-card__rating--none">Noch keine Bewertung</span>'}
            <span class="house-card__visits">${visitCount} ${visitCount === 1 ? 'Besuch' : 'Besuche'}</span>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });

    if (filtered.length === 0) {
      // "Keine Opernhäuser gefunden" wäre irreführend: gefunden wurde nichts,
      // weil noch kein Abend geloggt ist, nicht weil die Suche danebenging.
      const leer = besucht === 'besucht' && besuchteHaeuser.size === 0
        ? 'Du hast noch keinen Abend geloggt, also auch noch kein Haus besucht.'
        : besucht === 'offen' && !search && !activeState
          ? 'Du warst in jedem Haus im Katalog.'
          : 'Keine Opernhäuser gefunden.';
      grid.innerHTML = `<div class="empty-state">${leer}</div>`;
    }
  }

  // Event listeners
  leerbar(page.querySelector('#houseSearch'));
  const kopf = katalogKopf({
    page, id: 'houseFilter', suche: page.querySelector('#houseSearch'),
    vorschlag: page.querySelector('.katalog-vorschlag'), liste: page.querySelector('#housesGrid'),
  });
  page.querySelector('#houseSearch').addEventListener('input', () => { saveFilterState(); renderHouses(); });
  page.querySelector('#besuchtFilter').addEventListener('change', () => { saveFilterState(); renderHouses(); });
  page.querySelector('#houseSort').addEventListener('change', () => { saveFilterState(); renderHouses(); });

  // Der Admin schlägt nichts vor, er trägt ein. Bis die Antwort da ist,
  // bleibt der Schalter der Vorschlagsschalter – das ist der Normalfall.
  let adminModus = false;
  istAdmin().then(ja => {
    adminModus = ja;
    if (!ja) return;
    const k = page.querySelector('#suggestHouseBtn');
    if (k) k.innerHTML = k.innerHTML.replace('Fehlendes Haus vorschlagen', 'Haus hinzufügen');
    kopf.vorschlagNachOben();
  }).catch(() => {});

  page.querySelector('#suggestHouseBtn').addEventListener('click', () => {
    if (adminModus) {
      document.body.appendChild(katalogModal('haus', () => renderHouses()));
      return;
    }

    if (!store.isCloud) {
      // Angemeldet, aber ohne Netz: die Anmeldung hülfe nicht weiter.
      if (store.hatKonto) {
        showError('Vorschläge brauchen eine Verbindung.', { melden: false });
        return;
      }
      showToast('Für einen Vorschlag brauchst du ein Konto. Melde dich an oder registriere dich.');
      window.location.hash = '#/auth';
      return;
    }

    const modal = document.createElement('div');
    modal.className = 'modal modal--active';

    if (store.hasPendingSuggestion('house')) {
      modal.innerHTML = `
          <div class="modal__overlay"></div>
          <div class="modal__content">
            <h2 class="modal__title">Vorschlag in Prüfung</h2>
            <p>Vielen Dank! Du hast bereits einen Vorschlag für ein fehlendes Haus eingereicht. Sobald die Administratoren deinen Vorschlag bearbeitet haben, hast du wieder einen frei.</p>
            <div class="modal__actions" style="margin-top: 1.5rem;">
              <button class="btn btn--primary close-modal">Verstanden</button>
            </div>
          </div>
        `;
    } else {
      modal.innerHTML = `
          <div class="modal__overlay"></div>
          <div class="modal__content">
            <h2 class="modal__title">Fehlendes Haus vorschlagen</h2>
            <p style="margin-bottom: 1.5rem; color: var(--text-muted); font-size: 0.9rem;">Du kannst jeweils einen Vorschlag einreichen. Ein Administrator wird den Vorschlag prüfen und das Haus ggf. hinzufügen.</p>
            <form id="suggestHouseForm">
              <div class="form-group">
                <label class="form-label">Name des Hauses</label>
                <input class="input" type="text" id="suggName" required />
              </div>
              <div class="form-group">
                <label class="form-label">Stadt / Standort</label>
                <input class="input" type="text" id="suggLocation" required />
              </div>
              <div class="modal__actions" style="margin-top: 1.5rem;">
                <button type="button" class="btn btn--secondary close-modal">Abbrechen</button>
                <button type="submit" class="btn btn--primary" id="submitSuggBtn">Vorschlag senden</button>
              </div>
            </form>
          </div>
        `;

      setTimeout(() => {
        const form = modal.querySelector('#suggestHouseForm');
        if (form) {
          form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = modal.querySelector('#submitSuggBtn');
            btn.disabled = true;
            btn.textContent = 'Wird gespeichert...';

            const name = form.querySelector('#suggName').value.trim();
            const location = form.querySelector('#suggLocation').value.trim();

            try {
              await store.submitSuggestion('house', { name, location });

              modal.innerHTML = `
                          <div class="modal__overlay"></div>
                          <div class="modal__content">
                            <h2 class="modal__title">Vielen Dank!</h2>
                            <p>Dein Vorschlag wurde gespeichert und wird in Kürze geprüft.</p>
                            <div class="modal__actions" style="margin-top: 1.5rem;">
                              <button class="btn btn--primary close-modal">Schließen</button>
                            </div>
                          </div>
                        `;
              modal.querySelector('.close-modal').addEventListener('click', () => modal.remove());
              modal.querySelector('.modal__overlay').addEventListener('click', () => modal.remove());
            } catch (err) {
              showError(`Der Vorschlag ließ sich nicht senden – ${err.userMessage || err.message || 'unbekannter Fehler'}`);
              btn.disabled = false;
              btn.textContent = 'Vorschlag senden';
            }
          });
        }
      }, 0);
    }

    // Fallback for direct close bindings
    setTimeout(() => {
      modal.querySelectorAll('.close-modal').forEach(btn => btn.addEventListener('click', () => modal.remove()));
      const overlay = modal.querySelector('.modal__overlay');
      if (overlay) overlay.addEventListener('click', () => modal.remove());
    }, 0);

    page.appendChild(modal);
  });

  // Initial render
  setTimeout(renderHouses, 0);

  // Load community stats from cloud and re-render with real data
  if (isSupabaseConfigured()) {
    import('../store/supabase.js').then(async (sbModule) => {
      try {
        const { houseStats } = await sbModule.getAllCommunityStats();
        communityHouseStats = houseStats;
        renderHouses();
      } catch (e) {
        // Nicht blockierend: die Seite funktioniert auch ohne
        // Community-Durchschnitte, sie zeigt dann nur keine an.
        console.error('[Community-Statistiken laden]', e);
      }
    });
  }

  return page;
}
