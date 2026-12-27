// Log Visit Page
import { operaHouses, nearestOperaHouse } from '../data/operaHouses.js';
import { icon } from '../components/Icon.js';
import { operas } from '../data/operas.js';
import { store } from '../store/store.js';
import { escapeHTML, getCachedPosition, requestPosition, requestPositionByIP, visitCredits, passtZurSuche, heuteIso, leerbar } from '../utils.js';
import { showToast, showError, runWithFeedback } from '../components/Toast.js';
import { andenkenAuswahl } from '../components/Andenken.js';
import { StarRating } from '../components/StarRating.js';
import { besetzungsNamen, besetzungLesen, personSchluessel, zeileAnMarke, mitwirkendeVorschlag, besetzungsZeile } from '../data/besetzung.js';
import { werkeAmAbend, gespielteTage, terminMitWochentag } from '../data/spielplanAbfrage.js';
import { tippen } from '../haptik.js';
import { geradeGeloggtMerken } from '../einladenHinweis.js';
import { hausMitwirkende } from '../data/hausBesetzung.js';
import { fortschritt } from '../data/sammlungen.js';
import { hausMitStadt, stadtDazu } from '../data/hausOrt.js';
import { entwurfFinden, entwurfMerken, entwurfVergessen, lohntSich, neueEntwurfsKennung } from '../entwurf.js';
import { simulation } from '../simulation.js';
import { alsSuchfeld, feldFehler, zumFehler } from '../formular.js';
import { istNachDemAbend, logTag } from '../data/logTag.js';

export function LogVisitPage(params = {}) {
  const page = document.createElement('div');
  page.className = 'page page--log';

  let selectedRating = 0;
  let editVisit = null;
  if (params.edit) {
    editVisit = store.getVisitsByUser('user-me').find(v => v.id === params.edit);
    if (editVisit) selectedRating = editVisit.rating;
  }

  // Dirigent, Regie, Besetzung. Alle drei dürfen leer bleiben – deshalb stehen
  // sie zusammengeklappt hinter einer eigenen Zeile und verlängern das
  // Formular nicht für alle, die sie nicht ausfüllen wollen. Beim Bearbeiten
  // klappt der Block auf, sobald eines der Felder etwas enthält.
  const credits = visitCredits(editVisit || {});

  // Heute in Ortszeit. Mit toISOString() stand zwischen Mitternacht und
  // 2 Uhr (im Winter 1 Uhr) der Vortag im Feld, und der heutige Tag galt
  // beim Speichern als "in der Zukunft".
  const heute = heuteIso();
  // Vorgeschlagen wird bis fünf Uhr früh der Abend davor (data/logTag.js).
  const vorschlagsTag = logTag();
  // Aus "Wie war …?" auf der Startseite: das Datum des vorgemerkten Abends.
  // Nur ein gültiges und keins in der Zukunft – das Formular verweigert die.
  const vorDatum = /^\d{4}-\d{2}-\d{2}$/.test(params.datum || '') && params.datum <= heute ? params.datum : null;

  page.innerHTML = `
    <div class="page-header">
      <h1 class="page-header__title">${editVisit ? icon('pencil') + 'Besuch bearbeiten' : icon('plus') + 'Besuch loggen'}</h1>
      <p class="page-header__subtitle">${editVisit ? 'Korrigiere deine Eintragung' : 'Halte deinen Opernbesuch fest'}</p>
    </div>
    ${store.isOffline ? `
    <p class="log-offline">${icon('globe', { className: 'icon--meta' })}Gerade kein Netz. Der Besuch wird auf diesem Gerät
      gespeichert und übertragen, sobald wieder Verbindung besteht.</p>` : ''}
    
    <form class="log-form" id="logForm" novalidate>
      <div class="form-group">
        <label class="form-label" for="houseInput">${icon('building', { className: 'icon--meta' })}Opernhaus</label>
        <div class="autocomplete" id="houseAutocomplete">
          <input type="text" class="input" id="houseInput" placeholder="Opernhaus suchen..." autocomplete="off" aria-required="true" />
          <div class="autocomplete__list" id="houseList"></div>
        </div>
        <input type="hidden" id="houseId" />
        <p class="form-hint" id="houseHint" hidden></p>
      </div>
      
      <div class="form-group">
        <label class="form-label" for="operaInput">${icon('music', { className: 'icon--meta' })}Opernwerk</label>
        <div class="autocomplete" id="operaAutocomplete">
          <input type="text" class="input" id="operaInput" placeholder="Oper suchen..." autocomplete="off" aria-required="true" />
          <div class="autocomplete__list" id="operaList"></div>
        </div>
        <input type="hidden" id="operaId" />
        <div class="form-vorschlag" id="operaVorschlag" hidden></div>
      </div>
      
      <div class="form-group">
        <label class="form-label" for="visitDate">${icon('calendar', { className: 'icon--meta' })}Datum</label>
        <input type="date" class="input" id="visitDate" value="${editVisit ? editVisit.date : (vorDatum || vorschlagsTag)}" max="${heute}" aria-required="true" />
        <div class="form-vorschlag" id="datumVorschlag" hidden></div>
      </div>
      
      <div class="form-vorschlag form-vorschlag--mitwirkende" id="mitwirkendeVorschlag" aria-live="polite"></div>
      <details class="form-collapse" id="mitwirkendeBlock"${credits.any ? ' open' : ''}>
        <summary class="form-collapse__summary">
          ${icon('users', { className: 'icon--meta' })}Mitwirkende <span class="form-collapse__optional">(optional)</span>
        </summary>
        <div class="form-collapse__body">
          <div class="form-group">
            <label class="form-label" for="conductorInput">${icon('music', { className: 'icon--meta' })}Dirigent</label>
            <div class="autocomplete" id="conductorAutocomplete">
              <input type="text" class="input" id="conductorInput" placeholder="z.B. Kirill Petrenko"
                autocomplete="off" value="${escapeHTML(credits.conductor)}" />
              <div class="autocomplete__list" id="conductorList"></div>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="directorInput">${icon('bookOpen', { className: 'icon--meta' })}Regie</label>
            <div class="autocomplete" id="directorAutocomplete">
              <input type="text" class="input" id="directorInput" placeholder="z.B. Barrie Kosky"
                autocomplete="off" value="${escapeHTML(credits.director)}" />
              <div class="autocomplete__list" id="directorList"></div>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="castInput">${icon('users', { className: 'icon--meta' })}Besetzung</label>
            <div class="autocomplete" id="castAutocomplete">
              <textarea class="input textarea" id="castInput" rows="3"
                placeholder="Eine Zeile pro Person, z.B.&#10;Anna Netrebko (Tosca)&#10;Jonas Kaufmann (Cavaradossi)">${escapeHTML(credits.castList)}</textarea>
              <div class="autocomplete__list" id="castVorschlaege"></div>
            </div>
          </div>
        </div>
      </details>

      <div class="form-group">
        <span class="form-label" id="ratingLabel">${icon('star', { className: 'icon--meta' })}Bewertung <span class="form-label__pflicht">Pflicht</span></span>
        <div id="ratingWidget" role="group" aria-labelledby="ratingLabel" tabindex="-1"></div>
      </div>
      
      <div class="form-group">
        <label class="form-label" for="reviewText">${icon('note', { className: 'icon--meta' })}Review (optional)</label>
        <textarea class="input textarea" id="reviewText" rows="4" placeholder="Wie war die Vorstellung? Was hat dir gefallen? Was nicht?">${editVisit && editVisit.review ? escapeHTML(editVisit.review) : ''}</textarea>
      </div>
      
      <div class="form-actions">
        <button type="submit" class="btn btn--primary btn--lg" data-haptik>${editVisit ? 'Änderungen speichern' : 'Besuch speichern'}</button>
        <button type="button" class="btn btn--outline" id="cancelBtn">Abbrechen</button>
      </div>
    </form>
  `;

  // Was beim letzten Mal angefangen und nicht gespeichert wurde
  // (src/entwurf.js). In der Simulation nicht: das Gerät ist das des Admins.
  const nutzer = simulation() || (params.edit && !editVisit) ? null : store.getCurrentUser()?.id;
  const entwurf = params.ohneEntwurf ? null
    : entwurfFinden({ nutzer, params: { ...params, datum: vorDatum } });
  if (entwurf?.felder.sterne) selectedRating = entwurf.felder.sterne;

  // Rating widget
  const ratingWidget = page.querySelector('#ratingWidget');
  const starWidget = StarRating(selectedRating, true, (rating) => { selectedRating = rating; feldFehler(ratingWidget, ''); }, 'lg');
  ratingWidget.appendChild(starWidget);

  // Autocomplete for houses
  const houseInput = page.querySelector('#houseInput');
  leerbar(houseInput);
  const houseList = page.querySelector('#houseList');
  const houseIdInput = page.querySelector('#houseId');
  const operaInput = page.querySelector('#operaInput');
  leerbar(operaInput);
  const operaList = page.querySelector('#operaList');
  const operaIdInput = page.querySelector('#operaId');
  const dateInput = page.querySelector('#visitDate');

  // Pre-select if passed via URL
  if (params.house) {
    const preHouse = operaHouses.find(h => h.id === params.house);
    if (preHouse) {
      houseInput.value = hausMitStadt(preHouse, '()');
      houseIdInput.value = preHouse.id;
    }
  }
  if (params.opera) {
    const preOpera = operas.find(o => o.id === params.opera);
    if (preOpera) {
      operaInput.value = `${preOpera.title} – ${preOpera.composer}`;
      operaIdInput.value = preOpera.id;
    }
  }

  // Pre-fill if editing
  if (editVisit) {
    const preHouse = operaHouses.find(h => h.id === editVisit.houseId);
    if (preHouse) {
      houseInput.value = hausMitStadt(preHouse, '()');
      houseIdInput.value = preHouse.id;
    }
    const preOpera = operas.find(o => o.id === editVisit.operaId);
    if (preOpera) {
      operaInput.value = `${preOpera.title} – ${preOpera.composer}`;
      operaIdInput.value = preOpera.id;
    }
  }

  if (entwurf) {
    const f = entwurf.felder;
    houseInput.value = f.hausText;
    houseIdInput.value = f.haus;
    operaInput.value = f.werkText;
    operaIdInput.value = f.werk;
    if (f.datum && f.datum <= heute) dateInput.value = f.datum;
    page.querySelector('#conductorInput').value = f.dirigent;
    page.querySelector('#directorInput').value = f.regie;
    page.querySelector('#castInput').value = f.besetzung;
    page.querySelector('#reviewText').value = f.review;
    if (f.dirigent || f.regie || f.besetzung) page.querySelector('#mitwirkendeBlock').open = true;
  }

  // ── Vorschläge aus dem Spielplan ────────────────────────────────────
  //
  // Stehen Haus und Tag, weiß der Spielplan oft, welches Werk lief; stehen
  // Haus und Werk, weiß er die Tage. Beides nur als Knopf zum Übernehmen, nie
  // von selbst: der Spielplan kennt nur Werke aus dem Katalog, und wer an dem
  // Abend im Ballett war, soll nicht plötzlich eine Oper im Formular haben.
  const operaVorschlag = page.querySelector('#operaVorschlag');
  const datumVorschlag = page.querySelector('#datumVorschlag');

  // Ein von Hand gewähltes Datum steht fest; dann schlägt niemand mehr andere
  // Tage vor. Sonst würde, wer einen Besuch von 2019 nachträgt, auf die Abende
  // dieser Spielzeit gelenkt. Beim Bearbeiten gilt das Datum von Anfang an,
  // ebenso das eines vorgemerkten Abends.
  let dateTouched = !!editVisit || !!vorDatum || !!entwurf?.felder.datumFest;

  function vorschlagsKnopf(text, { aktiv = false, onClick }) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = `chip${aktiv ? ' chip--active' : ''}`;
    knopf.textContent = text;
    knopf.addEventListener('click', onClick);
    return knopf;
  }

  function zeigeVorschlag(ziel, titel, knoepfe) {
    ziel.replaceChildren();
    ziel.hidden = !knoepfe.length;
    if (!knoepfe.length) return;
    const text = document.createElement('span');
    text.className = 'form-vorschlag__text';
    text.textContent = titel;
    ziel.append(text, ...knoepfe);
  }

  function zeigeVorschlaege() {
    const hausId = houseIdInput.value;
    const datum = dateInput.value;

    // Was inzwischen ausgefüllt ist, braucht seinen roten Satz nicht mehr.
    if (hausId) feldFehler(houseInput, '');
    if (operaIdInput.value) feldFehler(operaInput, '');
    if (datum && datum <= heuteIso()) feldFehler(dateInput, '');

    // Das Werk: nur solange keines gewählt ist.
    const werke = hausId && datum && !operaIdInput.value
      ? werkeAmAbend(hausId, datum)
          .map(a => ({ ...a, opera: operas.find(o => o.id === a.werk) }))
          .filter(a => a.opera)
      : [];
    zeigeVorschlag(operaVorschlag,
      datum === heuteIso() ? 'Laut Spielplan heute hier:'
        : datum === vorschlagsTag && istNachDemAbend() ? 'Laut Spielplan gestern hier:'
        : 'Laut Spielplan an dem Tag hier:',
      werke.map(a => vorschlagsKnopf(
        // Nur der Beginn: er unterscheidet Nachmittag und Abend, das Ende nicht.
        a.zeit ? `${a.opera.title} · ${a.zeit.slice(0, 5)}` : a.opera.title,
        { onClick: () => {
          operaInput.value = `${a.opera.title} – ${a.opera.composer}`;
          operaIdInput.value = a.opera.id;
          operaList.style.display = 'none';
          zeigeVorschlaege();
        } })));

    // Die Tage: die letzten vier, der gewählte hervorgehoben.
    const tage = hausId && operaIdInput.value && !dateTouched
      ? gespielteTage(hausId, operaIdInput.value).slice(0, 4)
      : [];
    zeigeVorschlag(datumVorschlag, 'Laut Spielplan hier gespielt:',
      tage.map(tag => vorschlagsKnopf(terminMitWochentag(tag), {
        aktiv: tag === datum,
        onClick: () => { dateInput.value = tag; zeigeVorschlaege(); },
      })));

    ladeMitwirkende();
  }

  dateInput.addEventListener('input', () => { dateTouched = true; zeigeVorschlaege(); });

  // ── Mitwirkende von anderen Besuchern desselben Abends ───────────────
  //
  // Hat schon jemand dasselbe Werk am selben Tag im selben Haus geloggt und
  // Dirigent, Regie oder Besetzung notiert, steht das als Vorschlag über dem
  // Block "Mitwirkende" – auch wenn er zugeklappt ist. Wie beim Spielplan
  // nur als Knopf, nie von selbst, und nur, was im eigenen Formular noch
  // fehlt. Wer es eingetragen hat, steht nirgends (Datenschutzseite).
  const mitwirkendeVorschlagEl = page.querySelector('#mitwirkendeVorschlag');
  const mitwirkendeBlock = page.querySelector('#mitwirkendeBlock');
  const conductorFeld = page.querySelector('#conductorInput');
  const directorFeld = page.querySelector('#directorInput');
  leerbar(conductorFeld, { suche: false });
  leerbar(directorFeld, { suche: false });
  const castFeld = page.querySelector('#castInput');
  // Das Feld wächst mit den Namen; drei Zeilen zeigten von zehn nur ein
  // Drittel. Wo der Browser es selbst kann (field-sizing in style.css), zählt
  // rows nicht.
  const besetzungsHoehe = () => { castFeld.rows = Math.min(12, Math.max(3, castFeld.value.split('\n').length + 1)); };
  castFeld.addEventListener('input', besetzungsHoehe);
  besetzungsHoehe();
  const mitwirkendeCache = new Map(); // "haus|werk|datum" -> { andere: Einträge anderer, haus: Angabe des Hauses }
  let mitwirkendeSchluessel = '';

  function zeigeMitwirkende() {
    // Was das Haus angibt (Beta, data/hausBesetzung.js), steht vorn: bei
    // gleich vielen Stimmen gewinnt bei mitwirkendeVorschlag der erste Eintrag.
    const { andere = [], haus = null } = mitwirkendeCache.get(mitwirkendeSchluessel) || {};
    const eintraege = haus ? [haus, ...andere] : andere;
    const v = mitwirkendeVorschlag(eintraege, {
      conductor: conductorFeld.value, director: directorFeld.value, castList: castFeld.value,
    });
    const oeffnen = () => { mitwirkendeBlock.open = true; };
    const besetzungErgaenzen = () => {
      const zeilen = v.besetzung.map(besetzungsZeile);
      const bisher = castFeld.value.replace(/\s+$/, '');
      castFeld.value = bisher ? `${bisher}\n${zeilen.join('\n')}` : zeilen.join('\n');
      besetzungsHoehe();
    };
    const knoepfe = [
      // Uneinig: höchstens zwei Kandidaten, der häufigere zuerst.
      ...v.dirigenten.slice(0, 2).map(name => vorschlagsKnopf(`Dirigent: ${name}`, {
        onClick: () => { conductorFeld.value = name; oeffnen(); zeigeMitwirkende(); },
      })),
      ...v.regie.slice(0, 2).map(name => vorschlagsKnopf(`Regie: ${name}`, {
        onClick: () => { directorFeld.value = name; oeffnen(); zeigeMitwirkende(); },
      })),
    ];
    if (v.besetzung.length) {
      const n = v.besetzung.length;
      const text = castFeld.value.trim()
        ? `Besetzung: ${n === 1 ? `${v.besetzung[0].name} ergänzen` : `${n} weitere ergänzen`}`
        : `Besetzung: ${n === 1 ? v.besetzung[0].name : `${n} Namen`}`;
      knoepfe.push(vorschlagsKnopf(text, { onClick: () => { besetzungErgaenzen(); oeffnen(); zeigeMitwirkende(); } }));
    }
    // Mehr als ein Feld offen: alles auf einmal, je Feld der erste Kandidat.
    const felder = (v.dirigenten.length ? 1 : 0) + (v.regie.length ? 1 : 0) + (v.besetzung.length ? 1 : 0);
    if (felder > 1) {
      knoepfe.push(vorschlagsKnopf('Alle übernehmen', {
        aktiv: true,
        onClick: () => {
          if (v.dirigenten.length) conductorFeld.value = v.dirigenten[0];
          if (v.regie.length) directorFeld.value = v.regie[0];
          if (v.besetzung.length) besetzungErgaenzen();
          oeffnen();
          zeigeMitwirkende();
        },
      }));
    }
    zeigeVorschlag(mitwirkendeVorschlagEl, haus && andere.length ? 'Laut Spielplan des Hauses und anderen Besuchern:'
      : haus ? 'Laut Spielplan des Hauses (Beta):' : 'Andere Besucher dieses Abends notierten:', knoepfe);
    // Die Live-Region bleibt im Dokument und wird nur geleert: eine, die mit
    // ihrem Inhalt zugleich auftaucht, lesen Screenreader oft nicht vor.
    mitwirkendeVorschlagEl.hidden = false;
  }

  async function ladeMitwirkende() {
    const hausId = houseIdInput.value;
    const werkId = operaIdInput.value;
    const datum = dateInput.value;
    const schluessel = hausId && werkId && /^\d{4}-\d{2}-\d{2}$/.test(datum) ? `${hausId}|${werkId}|${datum}` : '';
    mitwirkendeSchluessel = schluessel;
    if (!schluessel) { zeigeMitwirkende(); return; }
    if (!mitwirkendeCache.has(schluessel)) {
      const abend = { houseId: hausId, operaId: werkId, date: datum };
      const [andere, haus] = await Promise.all([store.mitwirkendeAmAbend(abend), hausMitwirkende(abend)]);
      mitwirkendeCache.set(schluessel, { andere: andere || [], haus });
    }
    // Inzwischen ein anderer Abend gewählt: die alte Antwort zeigt nichts mehr.
    if (schluessel === mitwirkendeSchluessel) zeigeMitwirkende();
  }

  // Was man selbst einträgt, verschwindet aus dem Vorschlag.
  for (const feld of [conductorFeld, directorFeld, castFeld]) feld.addEventListener('input', () => zeigeMitwirkende());

  // ── Opernhaus vorbelegen ────────────────────────────────────────────
  //
  // Nur im leeren Formular: kommt das Haus aus der URL (#/log?house=...) oder
  // aus dem bearbeiteten Besuch, bleibt es unangetastet. Die Vorbelegung ist
  // ein Vorschlag, keine Korrektur.
  //
  // Drei Quellen, absteigend nach Verlässlichkeit. Jede darf nur überschreiben,
  // was eine gleich gute oder schlechtere Quelle gesetzt hat – und nichts, was
  // von Hand eingetragen wurde.
  const QUELLEN = {
    // Standortfreigabe: auf wenige Meter genau, das Haus steht damit fest.
    standort: {
      rang: 3,
      maxKm: 150,
      hinweis: (km) => `${icon('pin', { className: 'icon--meta' })}Nächstgelegenes Haus`
        + ` (${formatDistance(km)}) – nach deinem Standort vorausgewählt.`,
    },
    // Eigenes Tagebuch: keine Ortung, sondern Gewohnheit. Wer regelmäßig geht,
    // hat meist ein Stammhaus.
    tagebuch: {
      rang: 2,
      hinweis: () => `${icon('book', { className: 'icon--meta' })}Zuletzt besucht`
        + ` – aus deinem Tagebuch vorausgewählt.`,
    },
    // IP-Ortung: stadtgenau im besten Fall, im Mobilfunk oft weit daneben.
    // Deshalb ein engerer Umkreis als beim echten Standort – lieber gar kein
    // Vorschlag als ein falscher – und ein Hinweis, der zum Prüfen auffordert.
    ip: {
      rang: 1,
      maxKm: 60,
      hinweis: () => `${icon('globe', { className: 'icon--meta' })}Grobe Schätzung nach deiner`
        + ` Internetverbindung – bitte prüfen.`,
    },
  };

  const houseHint = page.querySelector('#houseHint');

  // Merkt sich, was die Automatik gesetzt hat und aus welcher Quelle. Nur das
  // darf sie später selbst wieder überschreiben – eine Eingabe von Hand ist tabu.
  let autoSelected = null;

  function clearAutoSelection() {
    autoSelected = null;
    houseHint.hidden = true;
  }

  // Sobald das Feld einmal von Hand angefasst wurde, hält sich die Automatik
  // vollständig heraus – auch wenn es danach leer ist. Eine spät eintreffende
  // Ortung soll nicht wieder hineinschreiben, was gerade gelöscht wurde.
  let houseTouched = !!entwurf;

  function fieldIsFree() {
    if (houseTouched) return false;
    if (!houseIdInput.value && !houseInput.value.trim()) return true;
    return !!autoSelected
      && houseIdInput.value === autoSelected.id
      && houseInput.value === autoSelected.label;
  }

  function fillHouse(house, quelle, distanzKm) {
    if (!house || !fieldIsFree()) return false;
    if (autoSelected && autoSelected.rang > quelle.rang) return false;

    const label = hausMitStadt(house, '()');
    houseInput.value = label;
    houseIdInput.value = house.id;
    autoSelected = { id: house.id, label, rang: quelle.rang };

    houseHint.innerHTML = quelle.hinweis(distanzKm);
    houseHint.hidden = false;
    zeigeVorschlaege();
    return true;
  }

  function fillFromPosition(position, quelle) {
    if (!position) return false;
    const nearest = nearestOperaHouse(position.lat, position.lon, quelle.maxKm);
    if (!nearest) return false;
    return fillHouse(nearest.house, quelle, nearest.distanceKm);
  }

  // Zuletzt besuchtes Haus. Liegen mehrere Besuche auf demselben – also dem
  // jüngsten – Datum, gewinnt das Haus, in dem insgesamt am häufigsten war.
  function lastVisitedHouse() {
    const visits = store.getVisitsByUser('user-me') || [];
    if (!visits.length) return null;

    const neuestesDatum = visits.reduce((max, v) => (v.date > max ? v.date : max), '');
    const haeufigkeit = {};
    visits.forEach(v => { haeufigkeit[v.houseId] = (haeufigkeit[v.houseId] || 0) + 1; });

    const kandidaten = visits
      .filter(v => v.date === neuestesDatum)
      .sort((a, b) => (haeufigkeit[b.houseId] || 0) - (haeufigkeit[a.houseId] || 0));

    for (const v of kandidaten) {
      const house = operaHouses.find(h => h.id === v.houseId);
      if (house) return house;
    }
    return null;
  }

  async function preselectHouse() {
    // 1. Gespeicherter Standort: die Vorauswahl steht damit sofort und auch
    //    offline, ohne dass jemand auf das GPS wartet.
    fillFromPosition(getCachedPosition(), QUELLEN.standort);

    // 2. Tagebuch, solange noch nichts steht.
    if (!autoSelected) fillHouse(lastVisitedHouse(), QUELLEN.tagebuch);

    // 3. Frische Standortabfrage – sie darf das Tagebuch überstimmen.
    const position = await requestPosition();
    if (!page.isConnected) return;   // Seite längst verlassen
    if (position && fillFromPosition(position, QUELLEN.standort)) return;

    // 4. Erst wenn gar nichts greift, die grobe Ortung über die IP. Damit
    //    bleibt sie für alle mit Tagebucheinträgen unangetastet – der Dienst
    //    wird dann überhaupt nicht kontaktiert.
    if (autoSelected || houseIdInput.value || houseInput.value.trim()) return;

    const ipPosition = await requestPositionByIP();
    if (!page.isConnected) return;
    fillFromPosition(ipPosition, QUELLEN.ip);
  }

  // Haus oder Werk aus der Adresse, oder der bearbeitete Besuch.
  zeigeVorschlaege();
  if (!params.house && !editVisit && !entwurf) preselectHouse();

  // Namen ohne Autokorrektur. Die Eingabetaste wählt den einzigen Treffer;
  // gibt es mehrere, schließt sie nur die Tastatur und die Liste bleibt.
  const einzigerTreffer = (liste) => () => {
    const treffer = liste.style.display === 'block' ? liste.querySelectorAll('.autocomplete__item') : [];
    if (treffer.length === 1) treffer[0].click();
  };
  alsSuchfeld(houseInput, { beiEingabe: einzigerTreffer(houseList) });
  alsSuchfeld(operaInput, { beiEingabe: einzigerTreffer(operaList) });
  alsSuchfeld(conductorFeld);
  alsSuchfeld(directorFeld);
  alsSuchfeld(castFeld, { taste: false });

  // Löschtaste räumt die gewählte Zeile am Stück – siehe selectionField().
  const houseField = selectionField({
    input: houseInput,
    idInput: houseIdInput,
    list: houseList,
    labelFor: (id) => {
      const house = operaHouses.find(h => h.id === id);
      return house ? hausMitStadt(house, '()') : null;
    },
    onChange: () => { houseTouched = true; clearAutoSelection(); zeigeVorschlaege(); },
  });

  houseInput.addEventListener('input', () => {
    if (houseField.consumedInput()) return;

    const query = houseInput.value.toLowerCase();
    if (query.length < 1) { houseList.innerHTML = ''; houseList.style.display = 'none'; return; }

    const matches = operaHouses.filter(h => passtZurSuche(query, h.name, h.city)).slice(0, 8);

    houseList.innerHTML = matches.length ? '' : nichtsGefunden(houseInput.value);
    houseList.style.display = 'block';

    matches.forEach(house => {
      const item = document.createElement('div');
      item.className = 'autocomplete__item';
      item.innerHTML = `<strong>${house.name}</strong>${stadtDazu(house) ? ` <span class="text-muted">– ${stadtDazu(house)}</span>` : ''}`;
      item.addEventListener('click', () => {
        houseTouched = true;
        clearAutoSelection();
        houseInput.value = hausMitStadt(house, '()');
        houseIdInput.value = house.id;
        houseList.style.display = 'none';
        zeigeVorschlaege();
      });
      houseList.appendChild(item);
    });
  });

  // Autocomplete for operas
  const operaField = selectionField({
    input: operaInput,
    idInput: operaIdInput,
    list: operaList,
    labelFor: (id) => {
      const opera = operas.find(o => o.id === id);
      return opera ? `${opera.title} – ${opera.composer}` : null;
    },
    onChange: zeigeVorschlaege,
  });

  operaInput.addEventListener('input', () => {
    if (operaField.consumedInput()) return;

    const query = operaInput.value.toLowerCase();
    if (query.length < 1) { operaList.innerHTML = ''; operaList.style.display = 'none'; return; }

    const matches = operas.filter(o => passtZurSuche(query, o.title, o.composer)).slice(0, 8);

    operaList.innerHTML = matches.length ? '' : nichtsGefunden(operaInput.value);
    operaList.style.display = 'block';

    matches.forEach(opera => {
      const item = document.createElement('div');
      item.className = 'autocomplete__item';
      item.innerHTML = `<strong>${opera.title}</strong> <span class="text-muted">– ${opera.composer}</span>`;
      item.addEventListener('click', () => {
        operaInput.value = `${opera.title} – ${opera.composer}`;
        operaIdInput.value = opera.id;
        operaList.style.display = 'none';
        zeigeVorschlaege();
      });
      operaList.appendChild(item);
    });
  });

  // ── Vorschläge für Dirigent und Regie ───────────────────────────────
  // Gespeist aus dem eigenen Tagebuch. Freitext driftet sonst auseinander –
  // "Kirill Petrenko", "K. Petrenko", "Petrenko" –, und dann findet die Suche
  // nur noch die Hälfte und der "Dirigent der Saison" zählt falsch.
  const eigeneBesuche = store.getVisitsByUser('user-me') || [];

  suggestField({
    input: page.querySelector('#conductorInput'),
    list: page.querySelector('#conductorList'),
    werte: () => eigeneBesuche.map(v => visitCredits(v).conductor),
  });

  suggestField({
    input: page.querySelector('#directorInput'),
    list: page.querySelector('#directorList'),
    werte: () => eigeneBesuche.map(v => visitCredits(v).director),
  });

  // ── Vorschläge in der Besetzung ─────────────────────────────────────
  // Eine Person je Zeile. Vorgeschlagen wird für die Zeile, in der die
  // Schreibmarke steht, solange sie im Namen steht und nicht in der Rolle
  // dahinter – aus den Namen der eigenen bisherigen Besetzungen. So bleibt
  // "Anna Netrebko" eine Person und wird nicht mal "A. Netrebko"; sonst
  // zerfiele sie auf der Personenseite in zwei.
  const castInput = page.querySelector('#castInput');
  const castVorschlaege = page.querySelector('#castVorschlaege');
  const castNamen = besetzungsNamen(eigeneBesuche);

  function zeichneBesetzung() {
    const text = castInput.value;
    const marke = castInput.selectionStart ?? text.length;
    const zeile = zeileAnMarke(text, marke);
    const klammer = text.slice(zeile.anfang, zeile.ende).search(/\s*\(/);
    const imNamen = klammer === -1 || marke - zeile.anfang <= klammer;
    const schonDa = new Set(besetzungLesen(text).map(p => personSchluessel(p.name)));
    const treffer = imNamen && zeile.name.length >= 2
      ? castNamen
        .filter(k => !schonDa.has(personSchluessel(k.name)) && passtZurSuche(zeile.name, k.name))
        .slice(0, 6)
      : [];

    castVorschlaege.innerHTML = '';
    castVorschlaege.style.display = treffer.length ? 'block' : 'none';
    treffer.forEach(k => {
      const item = document.createElement('div');
      item.className = 'autocomplete__item';
      item.innerHTML = `<strong>${escapeHTML(k.name)}</strong>`
        + (k.anzahl > 1 ? ` <span class="text-muted">– ${k.anzahl}×</span>` : '');
      // mousedown statt click, wie bei Dirigent und Regie.
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const aktuell = zeileAnMarke(castInput.value, castInput.selectionStart ?? castInput.value.length);
        castInput.value = castInput.value.slice(0, aktuell.anfang) + k.name + aktuell.rest + castInput.value.slice(aktuell.ende);
        // Die Marke hinter den Namen: dort geht es mit " (Rolle)" weiter.
        const neu = aktuell.anfang + k.name.length;
        castInput.setSelectionRange(neu, neu);
        castVorschlaege.style.display = 'none';
      });
      castVorschlaege.appendChild(item);
    });
  }

  castInput.addEventListener('input', zeichneBesetzung);
  castInput.addEventListener('focus', zeichneBesetzung);
  castInput.addEventListener('blur', () => {
    setTimeout(() => { castVorschlaege.style.display = 'none'; }, 120);
  });

  // Close dropdowns when clicking elsewhere (scoped to page to prevent leaks)
  page.addEventListener('click', (e) => {
    if (!e.target.closest('#houseAutocomplete')) houseList.style.display = 'none';
    if (!e.target.closest('#operaAutocomplete')) operaList.style.display = 'none';
    if (!e.target.closest('#conductorAutocomplete')) page.querySelector('#conductorList').style.display = 'none';
    if (!e.target.closest('#directorAutocomplete')) page.querySelector('#directorList').style.display = 'none';
    if (!e.target.closest('#castAutocomplete')) castVorschlaege.style.display = 'none';
  });

  // Form submit
  const form = page.querySelector('#logForm');

  // Andenken gleich beim Loggen – nur für einen neuen Abend und mit Netz:
  // ohne Netz bleibt der Abend zunächst auf dem Gerät, und an ihm kann noch
  // kein Foto hängen. Beim Bearbeiten stehen die Fotos auf der Seite des
  // Abends.
  const auswahl = !editVisit && store.isCloud && !store.isOffline && !simulation() ? andenkenAuswahl() : null;
  if (auswahl) form.querySelector('.form-actions').before(auswahl.element);

  // ── Angefangenes merken ─────────────────────────────────────────────
  //
  // Nach jeder Eingabe, nicht erst beim Verlassen: das iPhone beendet eine App
  // im Hintergrund, ohne sich noch einmal zu melden. Mitgehört wird am ganzen
  // Formular, denn Sterne, Vorschläge und das × im Suchfeld ändern Werte, ohne
  // dass ein input-Ereignis käme. setTimeout, damit sie zuerst dran sind.
  const entwurfsId = entwurf?.id || neueEntwurfsKennung();
  let erledigt = !nutzer;
  const felder = () => ({
    haus: houseIdInput.value, hausText: houseInput.value,
    werk: operaIdInput.value, werkText: operaInput.value,
    datum: dateInput.value, datumFest: dateTouched,
    dirigent: conductorFeld.value, regie: directorFeld.value, besetzung: castFeld.value,
    sterne: selectedRating, review: page.querySelector('#reviewText').value,
    fotos: auswahl ? auswahl.fotos().length : 0,
  });
  // Beim Bearbeiten ist nur ein Entwurf, was vom gespeicherten Abend abweicht.
  const inhalt = (f) => JSON.stringify([f.haus, f.werk, f.datum, f.dirigent.trim(), f.regie.trim(), f.besetzung.trim(), Number(f.sterne) || 0, f.review.trim()]);
  const gespeichert = editVisit && inhalt({
    haus: editVisit.houseId, werk: editVisit.operaId, datum: editVisit.date,
    dirigent: credits.conductor, regie: credits.director, besetzung: credits.castList,
    sterne: editVisit.rating, review: editVisit.review || '',
  });
  const angefangen = () => {
    const f = felder();
    return editVisit ? inhalt(f) !== gespeichert : lohntSich(f);
  };
  const merken = () => {
    if (erledigt) return;
    if (angefangen()) entwurfMerken({ id: entwurfsId, nutzer, edit: editVisit ? params.edit : null, felder: felder() });
    else entwurfVergessen(entwurfsId);
  };
  for (const art of ['input', 'change', 'click', 'mousedown']) form.addEventListener(art, () => setTimeout(merken, 0));

  if (entwurf) {
    const hinweis = document.createElement('p');
    hinweis.className = 'log-entwurf';
    hinweis.setAttribute('role', 'status');
    hinweis.innerHTML = `<span>${editVisit ? 'Deine ungespeicherten Änderungen sind wieder da.' : 'Dein angefangener Eintrag ist wieder da.'}${
      entwurf.felder.fotos ? ' Fotos bitte neu auswählen.' : ''}</span>
      <button type="button" class="log-entwurf__weg">Verwerfen</button>`;
    hinweis.querySelector('button').addEventListener('click', () => {
      erledigt = true;
      entwurfVergessen(entwurfsId);
      // Ein leeres Formular, nicht der nächstältere Entwurf.
      page.replaceWith(LogVisitPage({ ...params, ohneEntwurf: true }));
    });
    form.before(hinweis);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const houseId = houseIdInput.value;
    const operaId = operaIdInput.value;
    const date = page.querySelector('#visitDate').value;
    const review = page.querySelector('#reviewText').value.trim();

    // Was fehlt, steht am Feld selbst, und das erste davon kommt ins Bild.
    // Bis 27.12.2026 wackelte das Feld nur kurz – weit über dem Knopf, wo es
    // am Handy niemand sah.
    const fehlt = [
      [houseInput, houseId ? '' : houseInput.value.trim()
        ? 'Bitte das Opernhaus aus der Liste wählen.' : 'Bitte ein Opernhaus wählen.'],
      [operaInput, operaId ? '' : operaInput.value.trim()
        ? 'Bitte das Werk aus der Liste wählen.' : 'Bitte ein Werk wählen.'],
      // Als Zeichenkette verglichen: new Date('JJJJ-MM-TT') wäre UTC-Mitternacht.
      [dateInput, !date ? 'Bitte das Datum angeben.'
        : date > heuteIso() ? 'Das Datum liegt in der Zukunft.' : ''],
      [ratingWidget, selectedRating ? '' : 'Bitte Sterne vergeben – ein halber genügt.'],
    ];
    fehlt.forEach(([feld, text]) => feldFehler(feld, text));
    const erstes = fehlt.find(([, text]) => text)?.[0];
    if (erstes) { zumFehler(erstes); return; }
    // Gleich beim Tippen, nicht erst nach dem Speichern: danach zählt es
    // auf dem iPhone nicht mehr als Berührung.
    tippen();

    const payload = {
      houseId, operaId, date, rating: selectedRating, review,
      // Dürfen leer sein – dann werden sie später schlicht nicht angezeigt.
      conductor: page.querySelector('#conductorInput').value.trim(),
      director: page.querySelector('#directorInput').value.trim(),
      castList: page.querySelector('#castInput').value.trim(),
    };
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    // Welche Sammlungen schon vollständig waren – was danach dazukommt, bekommt
    // seine Plakette (src/effekte.js).
    const komplett = () => new Set(fortschritt(store.getAllVisits(), store.data.seenOperas || []).filter(s => s.vollstaendig).map(s => s.sammlung.id));
    const vorher = editVisit ? null : komplett();

    let ergebnis;
    const ok = await runWithFeedback(
      async () => {
        ergebnis = editVisit ? await store.updateVisit(editVisit.id, payload) : await store.addVisit(payload);
      },
      {
        failure: editVisit ? 'Änderungen konnten nicht gespeichert werden'
                           : 'Besuch konnte nicht gespeichert werden',
      }
    );

    if (!ok) {
      submitBtn.disabled = false;
      return;
    }
    // Der Abend steht im Tagebuch, der Entwurf hat ausgedient.
    erledigt = true;
    entwurfVergessen(entwurfsId);

    // Ohne Netz (oder ohne Antwort vom Server) wartet der Besuch auf dem Gerät.
    showToast(ergebnis?.ausstehend
      ? 'Auf diesem Gerät gespeichert – wird übertragen, sobald wieder Netz da ist.'
      : editVisit ? 'Besuch erfolgreich aktualisiert!' : 'Besuch erfolgreich geloggt!');
    // Ein guter Moment für "Kennst du jemanden …?" – das Tagebuch fragt (einladenHinweis.js).
    if (!editVisit && !ergebnis?.ausstehend) geradeGeloggtMerken();

    // Die Fotos hängen am jetzt gespeicherten Abend. Scheitert eines, bleibt
    // der Abend trotzdem – die Fotos lassen sich auf seiner Seite nachreichen.
    const fotos = auswahl ? auswahl.fotos() : [];
    if (fotos.length && ergebnis?.ausstehend) {
      showError('Die Fotos gehen ohne Netz nicht mit – füge sie später auf der Seite des Abends hinzu.', { melden: false });
    } else if (fotos.length) {
      submitBtn.textContent = fotos.length === 1 ? 'Foto wird hochgeladen …' : 'Fotos werden hochgeladen …';
      let gescheitert = 0;
      for (const foto of fotos) {
        try {
          await store.andenkenHinzufuegen(ergebnis.id, foto);
        } catch (e) {
          console.warn('[Loggen] Foto hochladen', e);
          gescheitert++;
        }
      }
      if (gescheitert) {
        showError(`${gescheitert} von ${fotos.length} Fotos ließen sich nicht hochladen – auf der Seite des Abends erneut versuchen.`);
      }
    }

    // Ins Tagebuch – mit Vorhang, wo Bewegung erlaubt ist (src/effekte.js):
    // er schließt sich über dem Formular und öffnet sich auf den neuen Abend.
    const neuKomplett = vorher ? fortschritt(store.getAllVisits(), store.data.seenOperas || []).filter(s => s.vollstaendig && !vorher.has(s.sammlung.id)) : [];
    const effekte = await import('../effekte.js').catch(() => null);
    if (!effekte?.effekteAn()) {
      setTimeout(() => { window.location.hash = '#/diary'; }, 800);
      return;
    }
    await new Promise(r => setTimeout(r, 300));
    await effekte.vorhangWechsel(async () => {
      window.location.hash = '#/diary';
      // Das Tagebuch wird beim ersten Mal nachgeladen; höchstens 2 s warten.
      for (let i = 0; i < 40 && !document.querySelector('.page--diary .diary-entry, .page--diary .empty-state'); i++) {
        await new Promise(r => setTimeout(r, 50));
      }
    });
    effekte.eintragHervorheben(ergebnis?.id);
    if (neuKomplett.length) {
      const s = neuKomplett[0].sammlung;
      setTimeout(() => effekte.plakette(s.titel, `Komplett gesehen · ${new Date().toLocaleDateString('de-DE')}`), 900);
    }
  });

  // Cancel
  page.querySelector('#cancelBtn').addEventListener('click', () => {
    // Abbrechen heißt verwerfen. Ein Fehlgriff soll aber keinen Text kosten.
    if (!erledigt && angefangen()) {
      const alt = { id: entwurfsId, nutzer, edit: editVisit ? params.edit : null, felder: felder() };
      const ziel = window.location.hash;
      showToast(editVisit ? 'Änderungen verworfen.' : 'Eintrag verworfen.', 'info', {
        aktion: { text: 'Rückgängig', ausfuehren: () => { entwurfMerken(alt); window.location.hash = ziel; } },
      });
    }
    erledigt = true;
    entwurfVergessen(entwurfsId);
    // Direkt auf dieser Seite gestartet: es gibt kein Zurück.
    if (window.history.length > 1) window.history.back();
    else window.location.hash = '#/diary';
  });

  return page;
}

/** Eine Zeile statt einer leeren Liste: sonst sah es aus, als käme noch etwas. */
const nichtsGefunden = (text) => `<div class="autocomplete__leer">Nichts zu „${escapeHTML(text.trim())}“ gefunden.</div>`;

function formatDistance(km) {
  if (km < 1) return 'unter 1 km';
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

/**
 * Verdrahtet ein Autocomplete-Feld so, dass eine fertige Auswahl mit einem
 * Druck auf die Löschtaste am Stück verschwindet.
 *
 * Solange im Feld genau der Name des gewählten Eintrags steht, ist der Inhalt
 * keine frei getippte Zeichenkette, sondern eine Auswahl – und die löscht man
 * am Stück. Sich durch „Bayerische Staatsoper (München)“ zurückzulöschen, nur
 * um ein anderes Haus einzutragen, sind 31 Anschläge für nichts. Wer die
 * Löschtaste ansetzt, will den Eintrag ohnehin ersetzen. Weicht der Text von
 * der Auswahl ab, arbeitet sie wieder Zeichen für Zeichen wie überall sonst.
 *
 * @param {object}   o
 * @param {HTMLInputElement} o.input     sichtbares Textfeld
 * @param {HTMLInputElement} o.idInput   verstecktes Feld mit der gewählten ID
 * @param {HTMLElement}      o.list      Vorschlagsliste
 * @param {(id: string) => string|null} o.labelFor  Name zur ID
 * @param {() => void} [o.onChange]      läuft bei jeder Änderung von Hand
 */
function selectionField({ input, idInput, list, labelFor, onChange = () => {} }) {
  // Der Stand unmittelbar vor dem Tastendruck – gebraucht für den Rückfall
  // in consumedInput().
  let labelBefore = null;

  function selectedLabel() {
    const label = idInput.value ? labelFor(idInput.value) : null;
    return label && input.value === label ? label : null;
  }

  function clear() {
    input.value = '';
    idInput.value = '';
    list.innerHTML = '';
    list.style.display = 'none';
    onChange();
  }

  input.addEventListener('keydown', (e) => {
    labelBefore = selectedLabel();
    if (e.key !== 'Backspace' && e.key !== 'Delete') return;
    if (!labelBefore) return;   // frei getippter Text: Zeichen für Zeichen

    e.preventDefault();
    labelBefore = null;
    clear();
  });

  // Fehlt gegenüber der Auswahl genau ein Zeichen, war das die Löschtaste.
  function oneCharShorter(short, long) {
    if (short.length !== long.length - 1) return false;
    let i = 0;
    while (i < short.length && short[i] === long[i]) i++;
    return short.slice(i) === long.slice(i + 1);
  }

  return {
    /**
     * Am Anfang jedes input-Ereignisses aufrufen. true heißt: die Eingabe war
     * ein Löschen und ist bereits erledigt, der Rest des Handlers entfällt.
     */
    consumedInput() {
      const before = labelBefore;
      labelBefore = null;

      // Rückfall für Bildschirmtastaturen: Android meldet für die Löschtaste
      // oft key 'Unidentified', der keydown-Zweig oben greift dann nicht.
      // Der Vergleich mit dem Stand vor dem Tastendruck erkennt sie trotzdem.
      if (before && oneCharShorter(input.value, before)) {
        clear();
        return true;
      }

      // Der Text ist von Hand geändert, die gemerkte ID gehört nicht mehr
      // dazu. Ohne das würde beim Speichern der alte Eintrag landen, während
      // im Feld längst ein anderer Name steht.
      idInput.value = '';
      onChange();
      return false;
    },
  };
}

/**
 * Schlägt beim Tippen Namen vor, die schon einmal eingetragen wurden.
 *
 * Anders als selectionField() geht es hier um freien Text: es gibt keine
 * Kennung im Hintergrund, nichts wird erzwungen, und die Löschtaste arbeitet
 * ganz normal. Der Vorschlag ist reine Schreibhilfe – er soll verhindern, dass
 * derselbe Mensch als "Kirill Petrenko", "K. Petrenko" und "Petrenko" im
 * Tagebuch steht und damit in Suche und Statistik dreimal zählt.
 *
 * Beim Hineinklicken ins leere Feld erscheinen die häufigsten Namen. Genau das
 * ist der Nutzen im Alltag: einmal tippen statt jedes Mal ausschreiben.
 *
 * @param {HTMLInputElement} o.input
 * @param {HTMLElement}      o.list
 * @param {() => string[]}   o.werte  Rohwerte, dürfen leer und doppelt sein
 */
function suggestField({ input, list, werte }) {
  // Häufigste Schreibweise gewinnt: wer den Namen dreimal so und einmal anders
  // geschrieben hat, bekommt die dreifache Fassung vorgeschlagen.
  function kandidaten() {
    const zaehler = new Map();
    for (const roh of werte()) {
      const name = String(roh || '').trim();
      if (!name) continue;
      const schluessel = name.toLowerCase();
      const bisher = zaehler.get(schluessel);
      if (bisher) {
        bisher.anzahl += 1;
        if (bisher.schreibweisen.get(name) === undefined) bisher.schreibweisen.set(name, 0);
        bisher.schreibweisen.set(name, bisher.schreibweisen.get(name) + 1);
      } else {
        zaehler.set(schluessel, { anzahl: 1, schreibweisen: new Map([[name, 1]]) });
      }
    }

    return [...zaehler.values()]
      .map(e => ({
        name: [...e.schreibweisen.entries()].sort((a, b) => b[1] - a[1])[0][0],
        anzahl: e.anzahl,
      }))
      .sort((a, b) => (b.anzahl - a.anzahl) || a.name.localeCompare(b.name, 'de'));
  }

  function zeichne() {
    const query = input.value.trim().toLowerCase();
    const treffer = kandidaten()
      // Was schon vollständig im Feld steht, muss nicht vorgeschlagen werden.
      .filter(k => k.name.toLowerCase() !== query)
      .filter(k => passtZurSuche(query, k.name))
      .slice(0, 6);

    list.innerHTML = '';
    list.style.display = treffer.length ? 'block' : 'none';

    treffer.forEach(k => {
      const item = document.createElement('div');
      item.className = 'autocomplete__item';
      item.innerHTML = `<strong>${escapeHTML(k.name)}</strong>`
        + (k.anzahl > 1 ? ` <span class="text-muted">– ${k.anzahl}×</span>` : '');
      // mousedown statt click: das Feld verliert sonst zuerst den Fokus und
      // der Klick geht ins Leere, wenn die Liste dabei verschwindet.
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        input.value = k.name;
        list.style.display = 'none';
      });
      list.appendChild(item);
    });
  }

  input.addEventListener('input', zeichne);
  input.addEventListener('focus', zeichne);
  input.addEventListener('blur', () => {
    // Kurz warten, damit ein Klick auf einen Vorschlag noch ankommt.
    setTimeout(() => { list.style.display = 'none'; }, 120);
  });
}
