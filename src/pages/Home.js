// Feed – die Startseite
//
// Der Feed ist zuallererst dafür da, mitzubekommen, was die Freunde treiben.
// Alles andere ordnet sich dem unter: der Kopf ist knapp, die Empfehlungen
// stehen darunter, und die Abende Fremder erscheinen nur, solange es noch
// keine Freunde gibt – als Rückfallebene, nicht als Hauptsache.
//
// Was hier stand und weg ist: "Beliebte Opern". Der Abschnitt zählte über
// store.getAllVisits(), also über die eigenen Besuche – "beliebt" war in
// Wahrheit "von mir am häufigsten geloggt", und der Stern daneben war der
// eigene Schnitt in der Aufmachung eines Community-Urteils.
//
// Repariert wurde er nicht, sondern gestrichen. In der Datenbank stehen sechs
// Besuche auf fünf Werke; genau eines hat zwei Abende. Eine Rangliste darüber
// ist keine Rangliste. Sie darf zurückkommen, wenn es Masse gibt – ab etwa
// hundert Besuchen und nur mit Mindestzahl je Werk (fünf Abende für
// "meistgesehen", fünf Bewertungen für "am besten bewertet"), sonst gewinnt
// ein einzelner Fünf-Sterne-Abend die Tabelle.

import { abendZahl } from '../data/abende.js';
import { coverBackground, escapeHTML, getCachedPosition, requestPosition, standortHinweis } from '../utils.js';
import { composerFarbe } from '../data/composerFarben.js';
import { kurzname } from '../data/composers.js';
import { icon } from '../components/Icon.js';
import { erhalteneAnfragen } from '../components/Anfragen.js';
import { showError, showToast, runWithFeedback } from '../components/Toast.js';
import { ReviewCard } from '../components/ReviewCard.js';
import { BlindSpots } from '../components/BlindSpots.js';
import { fotosAnKarten } from '../components/Andenken.js';
import { speicherHinweis } from '../components/SpeicherHinweis.js';
import { store } from '../store/store.js';
import { operas } from '../data/operas.js';
import { operaHouses, distanceKm } from '../data/operaHouses.js';
import { gefolgteInDerNaehe, alsKurz } from '../data/folgen.js';
import { ladePersonenIndex } from '../data/personenIndex.js';
import { personAdresse, personen, personSchluessel, initialen } from '../data/besetzung.js';
import { hausMitStadt } from '../data/hausOrt.js';
import { kommendePlaene, offenePlaene, wannText, baldText } from '../data/geplant.js';
import { heuteIso, terminMitWochentag, zeitText, abendeInDerNaehe, tagePlus } from '../data/spielplanAbfrage.js';
import { spielplan } from '../data/spielplan.js';
import { beliebteWerke } from '../data/beliebt.js';
import { isSupabaseConfigured } from '../config.js';
import * as sb from '../store/supabase.js';
import * as feedVorrat from '../feedVorrat.js';
import { verlaufStand } from '../components/ZurueckLink.js';
import { tippen } from '../haptik.js';
import { StarRating } from '../components/StarRating.js';
import { abendeAmJahrestag, jahrestagText, reviewAuszug } from '../data/jahrestag.js';
import {
  isSeasonReviewWindow,
  lastCompletedSeasonStartYear,
  seasonLabel,
  seasonStartYear,
  seasonSummary,
  visitsInSeason,
} from '../data/season.js';

/** Eine Bewertung als "4,2". */
function note(n) {
  return n.toFixed(1).replace('.', ',');
}

export function HomePage() {
  const page = document.createElement('div');
  page.className = 'page page--home';

  const eigene = store.getVisitsByUser('user-me') || [];

  page.appendChild(kopf(eigene));
  geplanteAbende(page, eigene);
  gefolgteBald(page, eigene);
  if (!eigene.length) {
    // Wer neu ist, hat meist noch keine Freunde hier – der leere Feed ganz
    // oben sagte ihm als Erstes, was fehlt. Stattdessen zuerst, was es für
    // ihn schon gibt: was in seiner Nähe läuft, und was ihm nach dem
    // Willkommen noch fehlt. Der leere Feed rückt ans Ende. Hat er doch schon
    // Freunde mit Abenden, bleibt deren Feed oben – dafür ist die Seite da.
    freundschaftsanfragen(page);
    page.appendChild(feedAbschnitt({ leerNach: el => page.appendChild(el) }));
    inDeinerNaehe(page);
    vielGespielt(page);
    empfehlungen(page, eigene);
    speicherHinweis(page);
    return page;
  }
  saisonBanner(page, eigene);
  jahrestag(page, eigene);
  freundschaftsanfragen(page);
  page.appendChild(feedAbschnitt());
  empfehlungen(page, eigene);
  // Nur für Admins, nur ab 90 % – sonst bleibt die Seite, wie sie ist.
  speicherHinweis(page);

  return page;
}

/**
 * Der Kopf: die laufende Spielzeit in vier Zahlen.
 *
 * Vorher stand hier "Willkommen bei OpernLog" samt Werbezeile und den Größen
 * des Katalogs – 92 Häuser, 121 Werke. Beides ändert sich nie und sagt über
 * den Nutzer nichts. Wer noch nichts geloggt hat, bekommt den Willkommensgruß
 * weiterhin: für den ersten Start ist er richtig, nur nicht für den hundertsten.
 */
function kopf(eigene) {
  const el = document.createElement('section');
  el.className = 'feedkopf';

  if (!eigene.length) {
    // Auch der erste Bildschirm steht auf dem Theaterzettel – sonst wäre
    // ausgerechnet er der einzige ohne.
    el.classList.add('feedkopf--neu');
    el.innerHTML = `
      <div class="feedkopf__buehne">
        <span class="feedkopf__kicker">Dein Operntagebuch</span>
        <h1 class="feedkopf__gruss">Willkommen bei <span class="text-accent">OpernLog</span></h1>
        <p class="feedkopf__zeile">Abende festhalten, Werke entdecken, mit Freunden teilen.</p>
        <div class="feedkopf__aktionen">
          <a href="#/log" class="btn btn--primary btn--lg">+ Ersten Besuch loggen</a>
          <a href="#/houses" class="btn btn--outline btn--lg">Opernhäuser ansehen</a>
        </div>
      </div>`;
    return el;
  }

  // Das Datum selbst, nicht toISOString(): das wäre am 1. August bis 2 Uhr
  // noch der 31. Juli und damit die alte Spielzeit.
  const jahr = seasonStartYear(new Date());
  const s = seasonSummary(eigene, jahr);

  // In der Sommerpause steht hier sonst eine Reihe Nullen. Dann lieber die
  // Spielzeit zeigen, in der zuletzt etwas war.
  const zeigeJahr = s.abende ? jahr : seasonStartYear(eigene[0]?.date) ?? jahr;
  const z = s.abende ? s : seasonSummary(eigene, zeigeJahr);

  const gesamt = abendZahl(eigene);

  const zahl = (wert, label, ziel) => `
    <a class="feedkopf__zahl" href="${ziel}">
      <span class="feedkopf__wert">${wert}</span>
      <span class="feedkopf__label">${label}</span>
    </a>`;

  // Der Kopf als Theaterzettel: Samtgrund, goldene Haarlinie, die Spielzeit
  // in Kapitälchen darüber. Die App zieht diese Sprache beim Start schon durch
  // – Vorhang, Gold, Playfair –, der Feed nahm bisher nichts davon auf.
  el.innerHTML = `
    <div class="feedkopf__buehne">
      <div class="feedkopf__oben">
        <div>
          <span class="feedkopf__kicker">Spielzeit ${seasonLabel(zeigeJahr)}</span>
          <h1 class="feedkopf__gruss">${z.abende
            ? `${z.abende} <span class="feedkopf__einheit">${z.abende === 1 ? 'Abend' : 'Abende'}</span>`
            : 'Noch kein Abend'}</h1>
          <a class="feedkopf__unterzeile" href="#/diary">
            ${gesamt} ${gesamt === 1 ? 'Abend' : 'Abende'} insgesamt${icon('chevronRight', { className: 'icon--meta' })}
          </a>
        </div>
        <a href="#/log" class="btn btn--primary">+ Loggen</a>
      </div>
    </div>
    <div class="feedkopf__zahlen">
      ${zahl(z.haeuser, z.haeuser === 1 ? 'Haus' : 'Häuser', '#/houses')}
      ${zahl(z.werke, z.werke === 1 ? 'Werk' : 'Werke', '#/operas')}
      ${zahl(z.schnitt === null ? '–' : note(z.schnitt), 'Schnitt', '#/diary')}
    </div>`;
  return el;
}

/**
 * Vorgemerkte Abende (src/data/geplant.js): erst die Frage nach dem, was
 * vorbei ist ("Wie war Tosca gestern?"), dann knapp die kommenden. Beides
 * nur, wenn es etwas gibt – und nur für einen selbst, Pläne sind privat.
 */
function geplanteAbende(page, eigene) {
  const plaene = store.getGeplant();
  if (!plaene.length) return;
  const heute = heuteIso();
  const werk = id => operas.find(o => o.id === id);
  const haus = id => operaHouses.find(h => h.id === id);

  // Höchstens zwei Fragen; wer länger nicht hier war, soll nicht von einem
  // Stapel empfangen werden. Die übrigen kommen, wenn diese beantwortet sind.
  offenePlaene(plaene, eigene, heute).slice(0, 2).forEach((plan) => {
    const w = werk(plan.operaId), h = haus(plan.houseId);
    if (!w || !h) return;
    const el = document.createElement('section');
    el.className = 'plan-frage fade-in';
    el.innerHTML = `
      <p class="plan-frage__text">Wie war <strong>${escapeHTML(w.title)}</strong> ${wannText(plan.datum, heute)}?</p>
      <p class="plan-frage__ort">${escapeHTML(h.name)}</p>
      <div class="plan-frage__knoepfe">
        <a class="btn btn--primary btn--sm" href="#/log?house=${encodeURIComponent(h.id)}&opera=${encodeURIComponent(w.id)}&datum=${plan.datum}">Loggen</a>
        <button type="button" class="btn btn--ghost btn--sm plan-frage__nein">Nicht hingegangen</button>
      </div>`;
    el.querySelector('.plan-frage__nein').addEventListener('click', async () => {
      if (await runWithFeedback(() => store.planEntfernen(plan.id), { failure: 'Vormerkung ließ sich nicht entfernen' })) el.remove();
    });
    page.appendChild(el);
  });

  // Demnächst: immer nur der nächste vorgemerkte Abend; die späteren per
  // Wischen oder Pfeil (Jonas, 1.10.2026: die Liste war zu voll). Gewischt
  // wird über das Scrollen des Browsers mit Einrasten – am Handy fühlt sich
  // das an wie bei Fotos, am Rechner geht es mit dem Trackpad.
  const kommend = kommendePlaene(plaene, heute)
    .filter(plan => werk(plan.operaId) && haus(plan.houseId));
  if (!kommend.length) return;
  const liste = document.createElement('section');
  liste.className = 'demnaechst fade-in';
  liste.innerHTML = `
    <div class="demnaechst__kopf">
      <h2 class="demnaechst__titel">Demnächst</h2>
      <div class="demnaechst__blaettern">
        <span class="demnaechst__zahl" aria-live="polite"></span>
        <button type="button" class="demnaechst__pfeil" data-schritt="-1" data-haptik aria-label="Früherer Termin">${icon('chevronLeft')}</button>
        <button type="button" class="demnaechst__pfeil" data-schritt="1" data-haptik aria-label="Nächster Termin">${icon('chevronRight')}</button>
      </div>
    </div>
    <ul class="demnaechst__liste">
      ${kommend.map((plan) => {
        const w = werk(plan.operaId), h = haus(plan.houseId);
        if (!w || !h) return '';
        const zeit = zeitText(plan.zeit);
        const bald = baldText(plan.datum, heute, plan.zeit);
        // Am Tag selbst genügt "Heute Abend", das Datum sagt dann nichts mehr.
        const wann = [
          bald && `<span class="demnaechst__bald">${bald}</span>`,
          plan.datum !== heute && escapeHTML(terminMitWochentag(plan.datum, heute)),
          zeit && escapeHTML(zeit),
        ].filter(Boolean);
        return `
      <li class="demnaechst__zeile" data-plan="${escapeHTML(plan.id)}">
        <a class="demnaechst__link" href="#/opera/${encodeURIComponent(w.id)}">
          <span class="demnaechst__wann">${wann.join(' · ')}</span>
          <span class="demnaechst__was"><strong>${escapeHTML(w.title)}</strong> · ${escapeHTML(h.name)}</span>
        </a>
        <button type="button" class="demnaechst__weg" aria-label="${escapeHTML(`Vormerkung entfernen: ${w.title}`)}" title="Vormerkung entfernen">✕</button>
      </li>`;
      }).join('')}
    </ul>`;

  const band = liste.querySelector('.demnaechst__liste');
  const zeilen = () => [...band.querySelectorAll('.demnaechst__zeile')];
  const aktuell = () => Math.min(zeilen().length - 1, Math.max(0, Math.round(band.scrollLeft / (band.clientWidth || 1))));
  // Beim Einrasten auf einen anderen Abend ein Klicken – ob durch Pfeil oder
  // Wischen. Nach dem Wischen erlaubt iOS es nicht immer; dann eben nicht.
  let zuletzt = 0;
  const auffrischen = () => {
    const n = zeilen().length, i = aktuell();
    if (i !== zuletzt) { zuletzt = i; tippen(); }
    liste.querySelector('.demnaechst__blaettern').hidden = n < 2;
    liste.querySelector('.demnaechst__zahl').textContent = `${i + 1} / ${n}`;
    liste.querySelector('[data-schritt="-1"]').disabled = i === 0;
    liste.querySelector('[data-schritt="1"]').disabled = i >= n - 1;
  };
  const zeige = (i) => {
    const sanft = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    band.scrollTo({ left: i * band.clientWidth, behavior: sanft ? 'smooth' : 'auto' });
  };
  band.addEventListener('scroll', auffrischen, { passive: true });

  liste.addEventListener('click', async (e) => {
    const pfeil = e.target.closest('.demnaechst__pfeil');
    if (pfeil) {
      zeige(aktuell() + Number(pfeil.dataset.schritt));
      return;
    }
    const knopf = e.target.closest('.demnaechst__weg');
    if (!knopf) return;
    const zeile = knopf.closest('.demnaechst__zeile');
    if (await runWithFeedback(() => store.planEntfernen(zeile.dataset.plan), { failure: 'Vormerkung ließ sich nicht entfernen' })) {
      zeile.remove();
      if (!zeilen().length) liste.remove();
      else auffrischen();
      showToast('Vormerkung entfernt');
    }
  });
  page.appendChild(liste);
  auffrischen();
}

/**
 * Wem man folgt (src/data/folgen.js), wenn er in den nächsten 30 Tagen in
 * der Nähe auftritt: höchstens zwei knappe Zeilen. "Nähe" heißt im Umkreis
 * des zuletzt bekannten Standorts oder an einem Haus, an dem man schon
 * mindestens zweimal war. Ein einzelner Besuch zählt nicht (Jonas,
 * 4.12.2026): sonst gilt ein Reiseziel wie Zürich für immer als nah und
 * verdrängt den Abend in der Nachbarstadt. Gefragt wird hier nach nichts. Ohne Treffer bleibt die Seite, wie sie ist.
 * Die Termine (person/personen.json) lädt sie nur, wenn man jemandem folgt.
 * Links steht ein kleines rundes Bild der Person (Jonas, 4.12.2026), wie auf
 * der Personenseite von Wikipedia, sonst ihre Initialen.
 */
function gefolgteBald(page, eigene) {
  const gefolgt = store.getGefolgt();
  if (!gefolgt.length) return;
  const ziel = document.createElement('section');
  ziel.className = 'folge-bald';
  ziel.hidden = true;
  page.appendChild(ziel);
  const heute = heuteIso();
  const position = getCachedPosition();
  const besuche = new Map();
  for (const v of eigene) besuche.set(v.houseId, (besuche.get(v.houseId) || 0) + 1);
  const hausNah = (id) => {
    if ((besuche.get(id) || 0) >= 2) return true;
    const h = operaHouses.find(x => x.id === id);
    return !!(position && h && Number.isFinite(h.lat) && distanceKm(position.lat, position.lon, h.lat, h.lon) <= NAEHE_KM);
  };
  ladePersonenIndex().then((index) => {
    if (!index || !ziel.isConnected) return;
    const treffer = gefolgteInDerNaehe(index, gefolgt, heute, { bis: tagePlus(heute, FOLGE_TAGE), hausNah });
    if (!treffer.length) { ziel.remove(); return; }
    ziel.innerHTML = treffer.map(({ name, abend }) => {
      const werk = operas.find(o => o.id === abend.werk);
      const haus = operaHouses.find(h => h.id === abend.haus);
      const was = [werk?.title || abend.werk, haus?.name || abend.haus].join(' · ');
      return `
      <a class="folge-bald__zeile fade-in" href="${escapeHTML(personAdresse(name))}">
        <span class="folge-bald__bild" aria-hidden="true" data-name="${escapeHTML(name)}">${escapeHTML(initialen(name))}</span>
        <span class="folge-bald__wann">${escapeHTML(terminMitWochentag(abend.datum, heute))}</span>
        <span class="folge-bald__text"><strong>${escapeHTML(name)}</strong>${alsKurz(abend.als) ? ` ${escapeHTML(alsKurz(abend.als))}` : ''}</span>
        <span class="folge-bald__wo">${escapeHTML(was)}</span>
      </a>`;
    }).join('');
    ziel.hidden = false;
    // PersonBild.js kommt erst hier dazu: die meisten Starts brauchen es nicht.
    const meine = personen(eigene);
    import('../components/PersonBild.js').then(({ personBildKlein, suchAls }) => {
      for (const kreis of ziel.querySelectorAll('.folge-bald__bild')) {
        const name = kreis.dataset.name;
        personBildKlein(kreis, name, suchAls(meine.get(personSchluessel(name))?.abende));
      }
    }).catch(() => { /* ohne Netz: es bleiben die Initialen */ });
  });
}

/**
 * Saisonrückblick – vom 31. Juli bis Ende August, und nur wenn in der
 * abgelaufenen Spielzeit überhaupt etwas geloggt wurde. Ein Hinweis auf einen
 * leeren Rückblick wäre nur eine Enttäuschung mit Anlauf.
 */
function saisonBanner(page, eigene) {
  if (!isSeasonReviewWindow()) return;
  const startYear = lastCompletedSeasonStartYear();
  const abende = abendZahl(visitsInSeason(eigene, startYear));
  if (!abende) return;

  const banner = document.createElement('a');
  banner.className = 'season-banner fade-in';
  banner.href = `#/season/${startYear}`;
  banner.innerHTML = `
    <span class="season-banner__kicker">Deine Spielzeit ist zu Ende</span>
    <span class="season-banner__title">Saisonrückblick ${seasonLabel(startYear)}</span>
    <span class="season-banner__note">
      ${abende} ${abende === 1 ? 'Abend' : 'Abende'} – ansehen ${icon('chevronRight')}
    </span>`;
  page.appendChild(banner);
}

/**
 * Heute vor einem Jahr (src/data/jahrestag.js): eigene Abende, die auf den
 * Tag genau Jahre zurückliegen. Höchstens zwei, der jüngste zuerst; mit
 * Bewertung, dem Anfang des Reviews und, wenn es eins gibt, dem ersten Foto.
 * Die Karte führt zum Abend. Die Startseite sieht nur man selbst, also
 * dürfen auch private Fotos hier stehen.
 */
function jahrestag(page, eigene) {
  for (const { visit, jahre } of abendeAmJahrestag(eigene, new Date()).slice(0, 2)) {
    const w = operas.find(o => o.id === visit.operaId);
    if (!w) continue;
    const h = operaHouses.find(x => x.id === visit.houseId);
    const auszug = reviewAuszug(visit.review);
    const ort = hausMitStadt(h, ' · ');
    const el = document.createElement('a');
    el.className = 'jahrestag fade-in';
    el.href = `#/visit/${encodeURIComponent(visit.id)}`;
    el.innerHTML = `
      <div class="jahrestag__text">
        <span class="jahrestag__kicker">${icon('calendar', { className: 'icon--meta' })}${jahrestagText(jahre)}</span>
        <span class="jahrestag__werk">${escapeHTML(w.title)}</span>
        ${h ? `<span class="jahrestag__ort">${escapeHTML(ort)}</span>` : ''}
        ${auszug ? `<span class="jahrestag__review">„${escapeHTML(auszug)}“</span>` : ''}
      </div>`;
    const bewertung = Number(visit.rating);
    if (visit.rating != null && Number.isFinite(bewertung) && bewertung > 0) {
      (el.querySelector('.jahrestag__ort') || el.querySelector('.jahrestag__werk'))
        .after(StarRating(bewertung, false, null, 'sm'));
    }
    page.appendChild(el);

    // Das Foto rückt nach. Ein Abend, der noch auf die Übertragung wartet,
    // hat in der Cloud noch keine Fotos.
    if (visit.ausstehend) continue;
    store.getAndenken(visit.id).then((fotos) => {
      const f = fotos[0];
      const adresse = f && (f.vorschauUrl || f.url);
      if (!adresse || !el.isConnected) return;
      el.classList.add('jahrestag--foto');
      el.insertAdjacentHTML('beforeend', `<img class="jahrestag__foto" src="${escapeHTML(adresse)}" alt="">`);
    }, e => console.warn('[Jahrestag] Foto', e));
  }
}

/**
 * Der Feed selbst: die Abende der Freunde.
 *
 * Wer noch niemandem folgt, bekam bisher eine leere Kiste mit dem Rat, doch
 * Opernfreunde zu suchen – und damit eine Startseite, auf der nichts steht.
 * Der Rat bleibt, aber darunter stehen jetzt die letzten Abende der anderen.
 * Deutlich abgesetzt und eigens überschrieben: das sind keine Freunde, und es
 * soll nicht so aussehen.
 */
function feedAbschnitt({ leerNach = null } = {}) {
  const el = document.createElement('section');
  el.className = 'section';
  el.innerHTML = `
    <h2 class="section__title">${icon('feed')}Von deinen Freunden</h2>
    <div class="loading-spinner"><div class="spinner"></div></div>`;
  // Mit leerNach (leere Startseite): unsichtbar, bis feststeht, ob es etwas
  // zu zeigen gibt. Ein leerer Feed wird erst verschoben und dann gezeigt –
  // so springt nichts, was schon dasteht.
  if (leerNach) el.hidden = true;

  // Hier standen früher die eigenen Besuche, wenn keine Cloud da war –
  // unter der Überschrift "Dein Feed" fiel das nicht weiter auf. Unter
  // "Von deinen Freunden" wäre es schlicht gelogen, und das eigene Tagebuch
  // hat ohnehin einen eigenen Reiter. Also: Freunde oder nichts.
  const angemeldet = !!store.isCloud && isSupabaseConfigured();
  // Ohne Netz ist man oft nur lokal angemeldet (store.isOfflineWithLocalUser):
  // dann gibt es höchstens den gemerkten Feed (src/feedVorrat.js).
  const nutzerId = angemeldet ? store.isCloud.user?.id
    : store.isOfflineWithLocalUser ? store.data.currentUser?.id : null;
  let gezeigt = null;

  const zeigen = ({ feed = [], gescheitert = false, folgt = 0, stand = null }) => {
    gezeigt = feed;
    el.innerHTML = `<h2 class="section__title">${icon('feed')}Von deinen Freunden</h2>`;
    if (leerNach) {
      if (!feed.length && !el.dataset.verschoben) {
        el.dataset.verschoben = '1';
        leerNach(el);
      }
      el.hidden = false;
    }

    if (feed.length) {
      // Der gemerkte Feed, weil der frische nicht kam: mit Stand, damit
      // niemand ihn für aktuell hält.
      if (stand) {
        const hinweis = document.createElement('p');
        hinweis.className = 'feed-stand';
        hinweis.innerHTML = `${icon('globe', { className: 'icon--meta' })}${escapeHTML(stand)} – gerade nicht aktualisierbar`;
        el.appendChild(hinweis);
      }
      abendListe(el, feed, { mitFotos: true, merker: 'feedGezeigt' });
      return;
    }

    const leer = document.createElement('div');
    leer.className = 'feed-leer';
    leer.innerHTML = gescheitert
      ? `<p class="feed-leer__text">${icon('globe', { className: 'icon--meta' })}
           Die Abende deiner Freunde sind gerade nicht erreichbar. Dein eigenes
           Tagebuch liegt lokal und ist davon nicht betroffen.</p>
         <a href="#/diary" class="btn btn--primary">Zum Tagebuch</a>`
      : angemeldet && folgt > 0
        ? `<p class="feed-leer__text">${icon('calendar', { className: 'icon--meta' })}
             Du folgst ${folgt} ${folgt === 1 ? 'Person' : 'Personen'}, aber dort wurde
             noch kein Abend geloggt. Sobald das passiert, steht er hier.</p>
           <a href="#/community" class="btn btn--outline">Weitere Opernfreunde finden</a>`
      : angemeldet
        ? `<p class="feed-leer__text">${icon('user', { className: 'icon--meta' })}
             Du folgst noch niemandem. Sobald du das tust, stehen die Abende deiner
             Freunde hier – mit Bewertung, Besetzung und Platz für einen Kommentar.</p>
           <a href="#/community" class="btn btn--primary">Opernfreunde finden</a>`
        : `<p class="feed-leer__text">${icon('user', { className: 'icon--meta' })}
             Mit einem Konto führst du dein Operntagebuch und siehst hier, was
             deine Opernfreunde erlebt haben.</p>
           <a href="#/auth" class="btn btn--primary">Anmelden</a>`;
    el.appendChild(leer);

    if (angemeldet && !gescheitert) gemeinschaft(el);
  };

  (async () => {
    if (!angemeldet) {
      // Erst, wenn die Seite steht: sonst rückte der leere Feed ans Ende
      // einer Seite, die noch gar kein Ende hat, und stünde wieder oben.
      await null;
      // Ohne Sitzung: nur lokal angemeldet (ohne Netz) zeigt den gemerkten
      // Feed, wer gar kein Konto hat, die Einladung zur Anmeldung.
      const vorrat = nutzerId ? feedVorrat.gemerkt(nutzerId) : null;
      if (vorrat?.feed.length) zeigen({ feed: vorrat.feed.map(v => sb.mapCloudVisit(v)), stand: feedVorrat.standText(vorrat.zeit) });
      else zeigen({ gescheitert: !!nutzerId });
      return;
    }

    // Beim Start die Antwort, auf die schon der Vorhang gewartet hat; beim
    // Neuzeichnen derselben Sitzung steht der eben geladene Feed sofort da.
    const { sofort, frisch } = feedVorrat.holen(() => sb.getFeedCloud(), nutzerId);
    if (sofort?.length) zeigen({ feed: sofort.map(v => sb.mapCloudVisit(v)) });

    try {
      const feed = (await frisch).map(v => sb.mapCloudVisit(v));
      // Ein leerer Feed hat zwei Ursachen, und sie verlangen verschiedene
      // Sätze: niemandem folgen, oder Gefolgten ohne Abende. Nur im
      // Leerfall gefragt – sonst wäre es eine Abfrage für nichts.
      const folgt = feed.length ? 0 : await sb.getFollowingCount();
      if (gezeigt === null || feedVorrat.anders(gezeigt, feed) || !feed.length) zeigen({ feed, folgt });
    } catch (e) {
      console.error('[Feed laden]', e);
      // Was eben schon frisch dastand, bleibt einfach stehen.
      if (gezeigt?.length) return;
      const vorrat = feedVorrat.gemerkt(nutzerId);
      if (vorrat?.feed.length) {
        zeigen({ feed: vorrat.feed.map(v => sb.mapCloudVisit(v)), stand: feedVorrat.standText(vorrat.zeit) });
        return;
      }
      showError('Der Feed konnte nicht geladen werden.');
      zeigen({ gescheitert: true });
    }
  })();

  return el;
}

/** Die Rückfallebene: was sonst geloggt wurde, deutlich als solche gekennzeichnet. */
async function gemeinschaft(el) {
  let besuche = [];
  try {
    besuche = (await sb.getRecentCommunityVisits(12)).map(v => sb.mapCloudVisit(v));
  } catch (e) {
    // Ohne Netz oder ohne Rechte bleibt es beim Hinweis darüber – der Feed
    // ist deshalb nicht kaputt.
    console.error('[Letzte Abende der Community laden]', e);
    return;
  }
  if (!besuche.length) return;

  const unter = document.createElement('div');
  unter.className = 'feed-sonst';
  unter.innerHTML = `
    <h3 class="feed-sonst__titel">${icon('globe', { className: 'icon--meta' })}Zuletzt in OpernLog</h3>
    <p class="feed-sonst__zeile">Abende von Leuten, denen du nicht folgst.</p>`;

  abendListe(unter, besuche, { merker: 'feedSonstGezeigt' });
  el.appendChild(unter);
}

// Wie viele Abende sofort dastehen; der Rest auf Knopfdruck, je zehn. Der
// Feed lädt bis zu 50 – als volle Karten schoben sie "Was dir noch fehlt"
// so weit nach unten, dass es niemand mehr sah.
const ABENDE_SICHTBAR = 5;
const ABENDE_NACHLADEN = 10;

/**
 * Die Karten in `ziel`, erst ABENDE_SICHTBAR, dann auf Knopfdruck mehr.
 *
 * `mitFotos`: die für Freunde freigegebenen Momentaufnahmen dazu – nur im
 * Feed der Freunde; bei Fremden gäbe die Datenbank ohnehin keine heraus.
 * `merker`: unter diesem Namen steht, wie viele Karten schon zu sehen waren –
 * nach Zurück und nach einem Neuzeichnen sind es wieder so viele.
 */
function abendListe(ziel, besuche, { mitFotos = false, merker }) {
  const liste = document.createElement('div');
  liste.className = 'feed-list';
  const mehr = document.createElement('button');
  mehr.type = 'button';
  mehr.className = 'btn btn--outline feed-mehr';

  let gezeigt = 0;
  const zeige = (n) => {
    const neu = besuche.slice(gezeigt, gezeigt + n).map((visit) => {
      const karte = ReviewCard(visit);
      liste.appendChild(karte);
      return { karte, visit };
    });
    if (mitFotos) fotosAnKarten(neu);
    gezeigt = Math.min(besuche.length, gezeigt + n);
    const rest = besuche.length - gezeigt;
    if (rest > 0) mehr.textContent = `Weitere Abende anzeigen (${rest})`;
    else mehr.remove();
  };
  mehr.addEventListener('click', () => {
    zeige(ABENDE_NACHLADEN);
    verlaufStand.merken(merker, gezeigt);
  });

  ziel.appendChild(liste);
  ziel.appendChild(mehr);
  zeige(Math.max(ABENDE_SICHTBAR, verlaufStand.lesen(merker, 0)));
}

/**
 * Blinde Flecken statt "Beliebte Opern".
 *
 * Die Empfehlung stammt aus dem eigenen Tagebuch und dem Katalog – sie
 * funktioniert ab dem ersten geloggten Abend und braucht weder Netz noch
 * Community. Genau das, was eine Rangliste über sechs Besuche nicht kann.
 * Sie stand bisher nur auf der Opern-Seite.
 */
function empfehlungen(page, eigene) {
  const blinde = BlindSpots(eigene, store.getSeenOperas());
  if (!blinde) return;

  const el = document.createElement('section');
  el.className = 'section';
  el.innerHTML = `<h2 class="section__title">${icon('trending')}Was dir noch fehlt</h2>`;
  el.appendChild(blinde);
  page.appendChild(el);
}

// "In deiner Nähe" auf der leeren Startseite: so weit, so viele Tage, so
// viele Abende. Mehr steht unter "In der Nähe".
const NAEHE_KM = 100;
const NAEHE_TAGE = 21;
const NAEHE_ABENDE = 3;
const FOLGE_TAGE = 30;

/** Die nächsten Abende um einen Standort – für die Startseite und ihre Tests. */
export function naechsteAbende(position, { heute = heuteIso(), daten } = {}) {
  return abendeInDerNaehe({ heute, bis: tagePlus(heute, NAEHE_TAGE), position, radiusKm: NAEHE_KM, ...(daten ? { daten } : {}) })
    .filter(a => operas.some(o => o.id === a.werk))
    .slice(0, NAEHE_ABENDE);
}

/**
 * Ein paar Abende aus allen Häusern, für die leere Startseite ohne Standort:
 * die meistgespielten Werke der nächsten Tage, jedes Werk und jedes Haus nur
 * einmal. In der Sommerpause reicht der Blick weiter. Was heute schon
 * begonnen hat, fehlt.
 */
export function abendeUeberall({ jetzt = new Date(), daten, anzahl = 4 } = {}) {
  const heute = heuteIso(jetzt);
  const uhr = `${String(jetzt.getHours()).padStart(2, '0')}:${String(jetzt.getMinutes()).padStart(2, '0')}`;
  const quelle = daten ? { daten } : {};
  const rang = new Map(beliebteWerke(60, quelle).map((w, i) => [w.id, i]));
  for (const tage of [7, 90]) {
    const werke = new Set(), haeuser = new Set();
    const wahl = abendeInDerNaehe({ heute, bis: tagePlus(heute, tage), ...quelle })
      .filter(a => rang.has(a.werk) && (a.datum > heute || !a.zeit || a.zeit.slice(0, 5) > uhr))
      .sort((a, b) => rang.get(a.werk) - rang.get(b.werk) || a.datum.localeCompare(b.datum))
      .filter(a => {
        if (werke.has(a.werk) || haeuser.has(a.haus.id)) return false;
        werke.add(a.werk);
        haeuser.add(a.haus.id);
        return true;
      })
      .slice(0, anzahl);
    if (wahl.length === anzahl || tage === 90) return wahl.sort((a, b) => a.datum.localeCompare(b.datum));
  }
  return [];
}

/** Die meistgespielten Werke als Reihe von Plakaten – nur auf der leeren Startseite. */
function vielGespielt(page) {
  const werke = beliebteWerke(12);
  if (!werke.length) return;
  const el = document.createElement('section');
  el.className = 'section start-werke';
  el.innerHTML = `
    <h2 class="section__title">${icon('music')}Viel gespielt</h2>
    <ul class="start-werke__reihe">
      ${werke.map(w => `
      <li><a class="start-werke__werk" href="#/opera/${escapeHTML(w.id)}">
        <span class="start-werke__bild" style="${coverBackground(kleineFassung(w.image), `linear-gradient(135deg, ${composerFarbe(w.composer)}, #14181c)`, null, w.bildAusschnitt)}"></span>
        <span class="start-werke__titel">${escapeHTML(w.title)}</span>
        <span class="start-werke__von">${escapeHTML(kurzname(w.composer))}</span>
      </a></li>`).join('')}
    </ul>
    <a href="#/operas" class="start-naehe__mehr">Alle ${operas.length} Werke${icon('chevronRight')}</a>`;
  page.appendChild(el);
}

/** Wikimedias Vorschau in 250 statt 500 Pixeln – andere Breiten gibt es nicht. */
const kleineFassung = (url) => String(url || '').replace(/(\/thumb\/.+\/)500px-([^/]+)$/, '$1250px-$2');

/**
 * Was in der Nähe demnächst läuft – nur auf der leeren Startseite.
 *
 * Ist ein Standort vom letzten Mal bekannt, stehen die Abende gleich da.
 * Sonst ein Knopf: gefragt wird erst auf Antippen, nie von selbst – eine
 * Standortfrage beim allerersten Bildschirm lehnt man ab, ohne sie zu lesen.
 */
function inDeinerNaehe(page) {
  const el = document.createElement('section');
  el.className = 'section start-naehe';
  page.appendChild(el);

  const zeile = (a) => {
    const werk = operas.find(o => o.id === a.werk);
    const zeit = zeitText(a.zeit);
    return `
      <a class="start-naehe__abend" href="#/opera/${escapeHTML(a.werk)}">
        <span class="start-naehe__wann">${escapeHTML(terminMitWochentag(a.datum))}${zeit ? ` · ${escapeHTML(zeit.slice(0, 5))}` : ''}</span>
        <span class="start-naehe__werk">${escapeHTML(werk.title)}</span>
        <span class="start-naehe__wo">${escapeHTML(a.km !== null ? `${a.haus.name} · ${a.km} km` : hausMitStadt(a.haus, ' · '))}</span>
      </a>`;
  };

  const zeichne = (position, hinweis = '') => {
    const kopf = `<h2 class="section__title">${icon('pin')}In deiner Nähe</h2>`;
    if (!position) {
      const haeuser = new Set(spielplan.map(e => e.haus)).size;
      // Ohne Standort erst einmal etwas zu sehen, dann die Frage danach. Bis
      // 27.12.2026 stand nur die Frage da, und wer "Erst mal stöbern" tippte,
      // fand auf der Startseite weder ein Werk noch einen Termin.
      const abende = abendeUeberall();
      el.innerHTML = `<h2 class="section__title">${icon('calendar')}Demnächst auf der Bühne</h2>
        ${abende.length ? `<div class="start-naehe__liste">${abende.map(zeile).join('')}</div>` : ''}
        <div class="start-naehe__frage">
          <p class="start-naehe__text">OpernLog kennt die Spielpläne von ${haeuser} Häusern. Mit deinem Standort steht hier, was bei dir läuft.</p>
          ${hinweis ? `<p class="start-naehe__hinweis">${escapeHTML(hinweis)}</p>` : ''}
          <div class="start-naehe__aktionen">
            <button type="button" class="btn btn--primary" id="startNaeheOrten">${icon('pin')}Standort verwenden</button>
            <a href="#/naehe" class="btn btn--outline">Alle Termine</a>
          </div>
        </div>`;
      el.querySelector('#startNaeheOrten').addEventListener('click', async (e) => {
        const knopf = e.currentTarget;
        knopf.disabled = true;
        const neu = await requestPosition({ nachfragen: true });
        if (!el.isConnected) return;
        zeichne(neu, neu ? '' : standortHinweis());
      });
      return;
    }
    const abende = naechsteAbende(position);
    el.innerHTML = abende.length
      ? `${kopf}
        <div class="start-naehe__liste">${abende.map(zeile).join('')}</div>
        <a href="#/naehe" class="start-naehe__mehr">Alles in der Nähe${icon('chevronRight')}</a>`
      : `${kopf}
        <div class="start-naehe__frage">
          <p class="start-naehe__text">In den nächsten drei Wochen läuft im Umkreis von ${NAEHE_KM} km nichts aus dem Katalog.</p>
          <div class="start-naehe__aktionen"><a href="#/naehe" class="btn btn--outline">Weiter weg suchen</a></div>
        </div>`;
  };

  zeichne(getCachedPosition());
}

/** Freundschaftsanfragen – ganz oben, weil sie auf eine Antwort warten. */
function freundschaftsanfragen(page) {
  page.appendChild(erhalteneAnfragen());
}
