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

import { escapeHTML, getCachedPosition, requestPosition, standortHinweis } from '../utils.js';
import { icon } from '../components/Icon.js';
import { renderAvatarHTML } from '../data/profileIcons.js';
import { showError, showToast, runWithFeedback } from '../components/Toast.js';
import { ReviewCard } from '../components/ReviewCard.js';
import { BlindSpots } from '../components/BlindSpots.js';
import { fotosAnKarten } from '../components/Andenken.js';
import { speicherHinweis } from '../components/SpeicherHinweis.js';
import { store } from '../store/store.js';
import { operas } from '../data/operas.js';
import { operaHouses } from '../data/operaHouses.js';
import { kommendePlaene, offenePlaene, wannText } from '../data/geplant.js';
import { heuteIso, terminMitWochentag, zeitText, abendeInDerNaehe, tagePlus } from '../data/spielplanAbfrage.js';
import { spielplan } from '../data/spielplan.js';
import { isSupabaseConfigured } from '../config.js';
import * as sb from '../store/supabase.js';
import * as feedVorrat from '../feedVorrat.js';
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
  if (!eigene.length) {
    // Wer neu ist, hat meist noch keine Freunde hier – der leere Feed ganz
    // oben sagte ihm als Erstes, was fehlt. Stattdessen zuerst, was es für
    // ihn schon gibt: was in seiner Nähe läuft, und was ihm nach dem
    // Willkommen noch fehlt. Der leere Feed rückt ans Ende. Hat er doch schon
    // Freunde mit Abenden, bleibt deren Feed oben – dafür ist die Seite da.
    freundschaftsanfragen(page);
    page.appendChild(feedAbschnitt({ leerNach: el => page.appendChild(el) }));
    inDeinerNaehe(page);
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
            ${eigene.length} ${eigene.length === 1 ? 'Abend' : 'Abende'} insgesamt${icon('link', { className: 'icon--meta' })}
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
        return `
      <li class="demnaechst__zeile" data-plan="${escapeHTML(plan.id)}">
        <a class="demnaechst__link" href="#/opera/${encodeURIComponent(w.id)}">
          <span class="demnaechst__wann">${escapeHTML(terminMitWochentag(plan.datum, heute))}${zeit ? ` · ${escapeHTML(zeit)}` : ''}</span>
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
 * Saisonrückblick – vom 31. Juli bis Ende August, und nur wenn in der
 * abgelaufenen Spielzeit überhaupt etwas geloggt wurde. Ein Hinweis auf einen
 * leeren Rückblick wäre nur eine Enttäuschung mit Anlauf.
 */
function saisonBanner(page, eigene) {
  if (!isSeasonReviewWindow()) return;
  const startYear = lastCompletedSeasonStartYear();
  const besuche = visitsInSeason(eigene, startYear);
  if (!besuche.length) return;

  const banner = document.createElement('a');
  banner.className = 'season-banner fade-in';
  banner.href = `#/season/${startYear}`;
  banner.innerHTML = `
    <span class="season-banner__kicker">Deine Spielzeit ist zu Ende</span>
    <span class="season-banner__title">Saisonrückblick ${seasonLabel(startYear)}</span>
    <span class="season-banner__note">
      ${besuche.length} ${besuche.length === 1 ? 'Abend' : 'Abende'} – ansehen ${icon('link')}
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
    // "Oper Leipzig · Leipzig" sagt die Stadt zweimal.
    const ort = h && (h.name.includes(h.city) ? h.name : `${h.name} · ${h.city}`);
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
      if (!feed.length && el.isConnected && !el.dataset.verschoben) {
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
      abendListe(el, feed, { mitFotos: true });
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

  abendListe(unter, besuche);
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
 */
function abendListe(ziel, besuche, { mitFotos = false } = {}) {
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
  mehr.addEventListener('click', () => zeige(ABENDE_NACHLADEN));

  ziel.appendChild(liste);
  ziel.appendChild(mehr);
  zeige(ABENDE_SICHTBAR);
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

/** Die nächsten Abende um einen Standort – für die Startseite und ihre Tests. */
export function naechsteAbende(position, { heute = heuteIso(), daten } = {}) {
  return abendeInDerNaehe({ heute, bis: tagePlus(heute, NAEHE_TAGE), position, radiusKm: NAEHE_KM, ...(daten ? { daten } : {}) })
    .filter(a => operas.some(o => o.id === a.werk))
    .slice(0, NAEHE_ABENDE);
}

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
        <span class="start-naehe__wo">${escapeHTML(a.haus.name)}${a.km !== null ? ` · ${a.km} km` : ''}</span>
      </a>`;
  };

  const zeichne = (position, hinweis = '') => {
    const kopf = `<h2 class="section__title">${icon('pin')}In deiner Nähe</h2>`;
    if (!position) {
      const haeuser = new Set(spielplan.map(e => e.haus)).size;
      el.innerHTML = `${kopf}
        <div class="start-naehe__frage">
          <p class="start-naehe__text">OpernLog kennt die Spielpläne von ${haeuser} Häusern. Mit deinem Standort steht hier, was in den nächsten Wochen bei dir läuft.</p>
          ${hinweis ? `<p class="start-naehe__hinweis">${escapeHTML(hinweis)}</p>` : ''}
          <div class="start-naehe__aktionen">
            <button type="button" class="btn btn--primary" id="startNaeheOrten">${icon('pin')}Standort verwenden</button>
            <a href="#/naehe" class="btn btn--outline">Alle Häuser ansehen</a>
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
  if (!store.isCloud || !isSupabaseConfigured()) return;

  const el = document.createElement('section');
  el.className = 'section friend-requests-section';
  el.style.display = 'none';
  page.appendChild(el);

  (async () => {
    try {
      const requests = await sb.getPendingRequestsReceived();
      if (requests.length === 0) return;

      el.style.display = 'block';
      el.innerHTML = `
        <h2 class="friend-requests-section__title">
          ${icon('inbox')}Freundschaftsanfragen
          <span class="friend-requests-section__badge">${requests.length}</span>
        </h2>`;

      const list = document.createElement('div');
      el.appendChild(list);

      requests.forEach(req => {
        const profile = req.profiles;
        const card = document.createElement('div');
        card.className = 'friend-request-card fade-in';
        card.innerHTML = `
          <div class="friend-request-card__avatar" style="background: linear-gradient(135deg, #8b1a2b, #c9a84c)" data-user-id="${profile?.id}">
            ${renderAvatarHTML(profile?.avatar_initials || '??', profile?.avatar_icon)}
          </div>
          <div class="friend-request-card__info">
            <div class="friend-request-card__name" data-user-id="${profile?.id}">${escapeHTML(profile?.username || 'Unbekannt')}</div>
            <div class="friend-request-card__time">${formatTimeAgo(req.created_at)}</div>
          </div>
          <div class="friend-request-card__actions">
            <button class="btn--accept" data-accept="${req.id}">✓ Annehmen</button>
            <button class="btn--decline" data-decline="${req.id}">✕</button>
          </div>`;

        card.querySelectorAll('[data-user-id]').forEach(e => {
          e.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (!e.dataset.userId) return;
            window.location.hash = `#/profile/${e.dataset.userId}`;
          });
        });

        /** Karte ausblenden und den Zähler nachziehen; bei null ist Schluss. */
        const wegblenden = () => {
          card.classList.add('friend-request-card--removing');
          setTimeout(() => {
            card.remove();
            const rest = list.querySelectorAll('.friend-request-card').length;
            if (rest === 0) {
              el.style.display = 'none';
              document.querySelectorAll('.notification-dot').forEach(d => d.remove());
            } else {
              el.querySelector('.friend-requests-section__badge').textContent = rest;
            }
          }, 400);
        };

        card.querySelector('[data-accept]').addEventListener('click', async (ev) => {
          ev.stopPropagation();
          const btn = ev.target;
          btn.disabled = true;
          btn.textContent = '...';
          try {
            await sb.acceptFriendRequest(req.id);
            card.classList.add('friend-request-card--accepted');
            import('../effekte.js').then(m => m.pausensekt('Ihr seid jetzt befreundet')).catch(() => {});
            card.querySelector('.friend-request-card__actions').innerHTML =
              `<span class="friend-request-success">${icon('checkCircle')} Freunde!</span>`;
            setTimeout(wegblenden, 1500);
          } catch (err) {
            btn.textContent = '✓ Annehmen';
            btn.disabled = false;
          }
        });

        card.querySelector('[data-decline]').addEventListener('click', async (ev) => {
          ev.stopPropagation();
          ev.target.disabled = true;
          try {
            await sb.declineFriendRequest(req.id);
            wegblenden();
          } catch (err) {
            ev.target.disabled = false;
          }
        });

        list.appendChild(card);
      });
    } catch (e) {
      // Nur der Hinweispunkt an der Navigation – nicht blockierend
      console.error('[Freundschaftsanfragen laden]', e);
    }
  })();
}

function formatTimeAgo(dateStr) {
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
