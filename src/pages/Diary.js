// Diary Page
import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { runWithFeedback, showToast, showError } from '../components/Toast.js';
import { einladenFragen, einladenHinweis } from '../einladenHinweis.js';
import { einladungsLink } from '../einladung.js';
import { teilenLink } from '../teilen.js';
import * as sb from '../store/supabase.js';
import { operaHouses } from '../data/operaHouses.js';
import { operas } from '../data/operas.js';
import { StarRating } from '../components/StarRating.js';
import { abendStempel } from '../components/AbendStempel.js';
import { visitCredits, passtZurSuche, ausstehendMarke, escapeHTML, leerbar } from '../utils.js';
import { verlaufStand } from '../components/ZurueckLink.js';
import { seasonLabel } from '../data/season.js';
import { abendZahl } from '../data/abende.js';
import { rundeAbende } from '../data/abendRang.js';
import { hausMitStadt } from '../data/hausOrt.js';
import { gruppiereBesuche, nachNote } from '../data/tagebuch.js';
import { alsSuchfeld } from '../formular.js';
import { loeschFrage } from '../data/loeschFrage.js';

export function DiaryPage() {
  const page = document.createElement('div');
  page.className = 'page page--diary';

  const myVisits = store.getVisitsByUser('user-me');
  // Suche, Jahr und Sortierung bleiben beim Blick auf einen Abend und Zurück
  // erhalten. Neu geöffnet – auch nach dem Loggen – steht alles da.
  const gemerkt = verlaufStand.lesen('tagebuch', {});

  page.innerHTML = `
    <div class="page-header">
      <h1 class="page-header__title">${icon('book')}Mein Tagebuch</h1>
      <p class="page-header__subtitle" id="diarySubtitle">Lade Besuche...</p>
    </div>
    
    <div id="diaryFilters" style="display:none">
    <div class="filters">
      <div class="filter-row">
        <input type="text" class="input search-input" id="diarySearch" value="${escapeHTML(gemerkt.suche)}" placeholder="Oper, Komponist, Haus, Mitwirkende …" />
        <select class="select" id="diaryYear" aria-label="Jahr">
          <option value="">Alle Jahre</option>
        </select>
        <select class="select" id="diarySort" aria-label="Sortierung">
          <option value="date-desc">Neueste zuerst</option>
          <option value="date-asc">Älteste zuerst</option>
          <option value="rating-desc">Beste Bewertung zuerst</option>
          <option value="rating-asc">Schlechteste zuerst</option>
        </select>
      </div>
    </div>
    </div>
    
    <div id="diaryContent"></div>
  `;

  // Removed top-level empty check; Handled inside renderDiary

  // Einmal, gleich nach dem dritten (oder späteren) Abend: jemanden einladen?
  if (einladenFragen({ anzahl: myVisits.length, cloud: !!store.isCloud })) {
    page.querySelector('#diaryFilters').before(einladenHinweis({
      einladen: async () => teilenLink({
        titel: 'OpernLog – Dein Operntagebuch',
        url: einladungsLink(await sb.createInvite()),
        protokoll: 'Einladen',
      }),
      melden: (ergebnis) => {
        if (ergebnis === 'kopiert') showToast('Einladungslink kopiert');
        else if (ergebnis === 'fehlgeschlagen') showError('Der Einladungslink ließ sich nicht erstellen.', { melden: false });
      },
    }));
  }

  // Year filter
  const years = [...new Set(myVisits.map(v => new Date(v.date).getFullYear()))].sort((a, b) => b - a);
  const yearSelect = page.querySelector('#diaryYear');
  years.forEach(y => {
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    yearSelect.appendChild(opt);
  });
  const sortSelect = page.querySelector('#diarySort');
  const searchInput = page.querySelector('#diarySearch');
  leerbar(searchInput);
  alsSuchfeld(searchInput);
  // Ein Jahr, in dem es keinen Abend mehr gibt, ergibt wieder "Alle Jahre".
  if (years.includes(Number(gemerkt.jahr))) yearSelect.value = gemerkt.jahr;
  if (gemerkt.sortierung) sortSelect.value = gemerkt.sortierung;

  function renderDiary() {
    const myVisits = store.getVisitsByUser('user-me');

    const subtitle = page.querySelector('#diarySubtitle');
    if (subtitle) {
      // Zwei Werke an einem Abend sind ein Besuch mit zwei Einträgen.
      const besuche = abendZahl(myVisits);
      subtitle.textContent = `${besuche} ${besuche === 1 ? 'Besuch' : 'Besuche'} geloggt`
        + (besuche < myVisits.length ? ` · ${myVisits.length} Einträge` : '');
    }

    if (myVisits.length === 0) {
      page.querySelector('#diaryFilters').style.display = 'none';
      page.querySelector('#diaryContent').innerHTML = `
                <div class="empty-state">
                    <!-- Der Souffleur (seit 30.11.2026): flüstert das Stichwort. Bewegt nur ohne "Bewegung reduzieren". -->
                    <div class="souffleur" aria-hidden="true">
                      <span class="souffleur__blase">Psst … dein erster Abend?</span>
                      <div class="souffleur__kasten">
                        <span class="souffleur__haube"></span>
                        <svg class="souffleur__kopf" viewBox="0 0 70 80"><circle cx="35" cy="30" r="22" fill="#e8c9a8"/><path d="M13 26 Q35 0 57 26 Q50 14 35 14 Q20 14 13 26" fill="#3a2a1a"/><circle cx="27" cy="31" r="2.5" fill="#222"/><circle cx="43" cy="31" r="2.5" fill="#222"/><path d="M30 41 Q35 44 40 41" stroke="#8a4a3a" stroke-width="2" fill="none"/><path d="M20 45 L35 52 L50 45 L50 80 L20 80 Z" fill="#1a1a1a"/></svg>
                      </div>
                    </div>
                    <h3>Dein Tagebuch ist noch leer</h3>
                    <p>Logge deinen ersten Opernbesuch, um dein Tagebuch zu starten!</p>
                    <a href="#/log" class="btn btn--primary btn--lg">+ Ersten Besuch loggen</a>
                </div>
            `;
      return;
    }

    page.querySelector('#diaryFilters').style.display = 'block';

    const content = page.querySelector('#diaryContent');
    const yearFilter = page.querySelector('#diaryYear').value;
    const sort = page.querySelector('#diarySort').value;
    const searchFilter = page.querySelector('#diarySearch').value.toLowerCase().trim();

    let filtered = [...myVisits];

    if (searchFilter) {
      filtered = filtered.filter(v => {
        const house = operaHouses.find(h => h.id === v.houseId);
        const opera = operas.find(o => o.id === v.operaId);
        const credits = visitCredits(v);

        // Alles Durchsuchbare an einer Stelle. Vorher stand für jedes Feld
        // eine eigene Variable in der Rückgabezeile – mit den Mitwirkenden
        // wären daraus sieben geworden.
        //
        // Die Besetzung ist mehrzeilig; includes läuft über den ganzen Text,
        // also findet eine Suche nach einem Namen auch die Zeile mittendrin.
        const durchsuchbar = [
          opera?.title, opera?.composer,
          house?.name, house?.city,
          credits.conductor, credits.director, credits.castList,
        ];

        return passtZurSuche(searchFilter, ...durchsuchbar);
      });
    }

    if (yearFilter) {
      filtered = filtered.filter(v => new Date(v.date).getFullYear() === parseInt(yearFilter));
    }

    content.innerHTML = '';

    // Sortieren und Gruppieren gehören zusammen: nach Bewertung sortiert
    // stehen über den Blöcken die Noten, nicht die Monate. Warum, steht in
    // src/data/tagebuch.js.
    const gruppen = gruppiereBesuche(filtered, sort);
    // Aus allen Abenden, nicht aus den gefilterten: der 10. bleibt der 10.
    const runde = rundeAbende(myVisits);

    const monatsNamen = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
      'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

    // Die Spielzeit läuft von August bis Juli, nicht von Januar bis Dezember.
    // Zwischen Juli und August liegt also der Einschnitt, den ein Opernjahr
    // kennt – die Monatsüberschriften allein zeigen ihn nicht.
    //
    // Nur bei chronologischer Sortierung. Nach Bewertung geordnet gibt es gar
    // keine Monatsblöcke mehr, zwischen die eine Linie passte.
    const chronologisch = !nachNote(sort);
    let vorigeSpielzeit = null;

    gruppen.forEach(gruppe => {
      if (chronologisch && vorigeSpielzeit !== null && gruppe.spielzeit !== vorigeSpielzeit) {
        const trenner = document.createElement('div');
        trenner.className = 'saison-trenner';
        // Beschriftet wird die Spielzeit, die unterhalb der Linie beginnt –
        // egal ob von neu nach alt sortiert wird oder umgekehrt.
        trenner.innerHTML = `<span class="saison-trenner__text">Spielzeit ${seasonLabel(gruppe.spielzeit)}</span>`;
        content.appendChild(trenner);
      }
      vorigeSpielzeit = gruppe.spielzeit;

      // Ein Block heißt nach dem, was über ihm steht: bei chronologischer
      // Sortierung ein Monat, sonst eine Note.
      const block = document.createElement('div');
      block.className = `${chronologisch ? 'diary-month' : 'diary-bewertung'} fade-in`;
      const titelKlasse = chronologisch ? 'diary-month__title' : 'diary-bewertung__title';
      block.innerHTML = `<h3 class="${titelKlasse}">${gruppe.titel}</h3>`;

      const list = document.createElement('div');
      list.className = 'diary-list';

      gruppe.besuche.forEach(visit => {
        const house = operaHouses.find(h => h.id === visit.houseId);
        const opera = operas.find(o => o.id === visit.operaId);
        const date = new Date(visit.date);

        const entry = document.createElement('div');
        entry.className = 'diary-entry';
        entry.innerHTML = `
          <div class="diary-entry__date${chronologisch ? '' : ' diary-entry__date--lang'}">
            <span class="diary-entry__day">${date.getDate()}</span>
            <span class="diary-entry__weekday">${chronologisch
              ? ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][date.getDay()]
              : `${monatsNamen[date.getMonth()]} ${date.getFullYear()}`}</span>
          </div>
          <div class="diary-entry__color" style="background: linear-gradient(135deg, ${house ? house.color : '#8b1a2b'}, #14181c)"></div>
          <div class="diary-entry__info">
            <div class="diary-entry__title">${opera ? opera.title : 'Unbekannt'}</div>
            <div class="diary-entry__house">${house ? hausMitStadt(house) : 'Unbekannt'}</div>
            ${ausstehendMarke(visit)}
          </div>
          ${runde.has(String(visit.id)) ? abendStempel(runde.get(String(visit.id))) : ''}
          <div class="diary-entry__rating" id="rating-${visit.id}"></div>
          ${visit.review ? `<div class="diary-entry__review-icon" title="Review geschrieben">${icon('note')}</div>` : ''}
          <div class="diary-entry__actions">
            <button class="btn-icon diary-entry__edit" data-visit-id="${visit.id}" title="Eintrag bearbeiten">${icon('pencil')}</button>
            <button class="btn-icon diary-entry__delete" data-visit-id="${visit.id}" title="Eintrag löschen">${icon('trash')}</button>
          </div>
        `;

        const ratingEl = entry.querySelector(`#rating-${visit.id}`);
        ratingEl.appendChild(StarRating(visit.rating, false, null, 'sm'));

        // Antippen führt immer zur Seite des Abends (seit 1.12.2026). Vorher
        // nur mit Review; ohne ging es zur Werkseite, und man wusste nie,
        // wo man landet. Die Abendseite hat inzwischen alles: Besetzung,
        // Fotos, Bearbeiten und Löschen – und führt selbst zum Werk.
        const zumAbend = () => { window.location.hash = `#/visit/${visit.id}`; };
        entry.querySelector('.diary-entry__info').addEventListener('click', zumAbend);
        entry.querySelector('.diary-entry__info').style.cursor = 'pointer';
        entry.querySelector('.diary-entry__review-icon')?.addEventListener('click', zumAbend);

        // Edit
        entry.querySelector('.diary-entry__edit').addEventListener('click', (e) => {
          e.stopPropagation();
          window.location.hash = `#/log?edit=${visit.id}`;
        });

        // Delete
        entry.querySelector('.diary-entry__delete').addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!confirm(loeschFrage(visit))) return;
          const ok = await runWithFeedback(() => store.deleteVisit(visit.id), {
            failure: 'Eintrag konnte nicht gelöscht werden',
          });
          if (ok) renderDiary();
        });

        list.appendChild(entry);
      });

      block.appendChild(list);
      content.appendChild(block);
    });

    if (filtered.length === 0) {
      // Ein Jahr allein ist nie leer: zur Wahl stehen nur Jahre mit Abenden.
      const gesucht = page.querySelector('#diarySearch').value.trim();
      content.innerHTML = `<div class="empty-state">${gesucht
        ? `Kein Abend${yearFilter ? ` aus ${escapeHTML(yearFilter)}` : ''} passt zu „${escapeHTML(gesucht)}“.`
        : 'Keine Einträge für diesen Zeitraum.'}</div>`;
    }
  }

  function filterGeaendert() {
    verlaufStand.merken('tagebuch', { suche: searchInput.value, jahr: yearSelect.value, sortierung: sortSelect.value });
    renderDiary();
  }
  yearSelect.addEventListener('change', filterGeaendert);
  sortSelect.addEventListener('change', filterGeaendert);
  searchInput.addEventListener('input', filterGeaendert);

  setTimeout(renderDiary, 0);

  return page;
}
