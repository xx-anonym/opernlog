// Opera Detail Page
import { operas } from '../data/operas.js';
import { seenOperaList } from '../data/seenOperas.js';
import { icon } from '../components/Icon.js';
import { istAdmin } from '../store/supabase.js';
import { loeschSchalter } from '../components/KatalogLoeschen.js';
import { bildAusschnittKnopf } from '../components/BildAusschnitt.js';
import { coverBackground, escapeHTML, datumKurz, getCachedPosition, sitzungsMenge, aufgeklapptMerken } from '../utils.js';
import { spielplanBlock, spielplanQuelle, nachStandortOrdnen, hatKommendeTermine } from '../components/SpielplanBlock.js';
import { werkVerlauf } from '../data/werkVerlauf.js';
import { composerLink } from './ComposerDetail.js';
import { runWithFeedback, showError, showToast } from '../components/Toast.js';
import { operaHouses } from '../data/operaHouses.js';
import { hausMitStadt } from '../data/hausOrt.js';
import { store } from '../store/store.js';
import { ReviewCard } from '../components/ReviewCard.js';
import { bildnachweisImKopf } from '../components/Bildnachweis.js';
import { fotosAnKarten } from '../components/Andenken.js';
import { StarRating } from '../components/StarRating.js';
import { RatingsHistogram } from '../components/RatingsHistogram.js';
import { isSupabaseConfigured } from '../config.js';
import { composerFarbe } from '../data/composerFarben.js';
import { tippen } from '../haptik.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { ladeWerkText, eigenerWerkText, stelleZitat } from '../data/werkTexte.js';

/** Eine Bewertung als "4,5" – im Fließtext, wo ganze Sterne zu breit wären. */
function note(n) {
    return n === null || n === undefined ? '' : n.toFixed(1).replace('.', ',');
}

/**
 * "Deine Abende mit diesem Werk" – erst ab dem zweiten Abend.
 *
 * Ein Film bleibt derselbe, eine Oper wird jedes Mal neu gemacht. Interessant
 * ist deshalb nicht, ob jemand Tosca mag, sondern welche Tosca – und das steht
 * bisher über einzelne Tagebucheinträge verstreut, obwohl jeder Besuch Haus,
 * Datum, Bewertung und Mitwirkende führt.
 *
 * Beim ersten Abend gibt es nichts zu vergleichen; eine Liste mit einem
 * Eintrag stünde bloß im Weg, und der Abend selbst steht ohnehin unten bei den
 * Reviews.
 *
 * Aus den eigenen Besuchen, die lokal vorliegen – der Block steht damit
 * sofort da und wartet nicht auf die Bewertungen der Community.
 */
function werkVerlaufAbschnitt(operaId) {
    const v = werkVerlauf(store.getVisitsByOpera(operaId), operaId);
    if (!v || v.anzahl < 2) return '';

    const zeilen = v.abende.map(a => {
        // Dirigent und Regie prägen den Abend; die Besetzung ist zu lang für
        // eine Zeile und steht vollständig auf der Review-Karte.
        const wer = [a.credits.conductor, a.credits.director]
            .filter(Boolean).map(escapeHTML).join(' · ');
        return `
          <li class="werkverlauf__abend">
            <a class="werkverlauf__zeile" href="#/visit/${encodeURIComponent(a.visit.id)}">
              <span class="werkverlauf__datum">${datumKurz(a.datum)}</span>
              <span class="werkverlauf__haus">${a.haus
                ? escapeHTML(a.haus.name)
                : '<span class="text-muted">Haus nicht im Katalog</span>'}</span>
              <span class="werkverlauf__note">${a.note === null
                ? '<span class="text-muted">ohne Bewertung</span>'
                : `${icon('star', { filled: true, className: 'icon--meta' })}${note(a.note)}`}</span>
            </a>
            ${wer ? `<p class="werkverlauf__credits">${wer}</p>` : ''}
          </li>`;
    }).join('');

    const bewertet = v.abende.filter(a => a.note !== null);
    const teile = [];
    // entwicklung ist nur gesetzt, wenn mindestens zwei Abende bewertet sind –
    // sonst gäbe es nichts zu vergleichen. "immer 4,0" stand sonst auch dann
    // da, wenn genau ein Abend eine Note hatte, und behauptete eine
    // Beständigkeit, für die es keinen zweiten Wert gab.
    if (v.entwicklung !== null && v.entwicklung !== 0) {
        teile.push(`von ${note(bewertet[0].note)} auf ${note(bewertet[bewertet.length - 1].note)}`);
    } else if (v.entwicklung === 0) {
        teile.push(`immer ${note(v.schnitt)}`);
    }
    if (v.haeuser > 1) teile.push(`${v.haeuser} Häuser`);
    if (v.erste.jahr && v.letzte.jahr && v.erste.jahr !== v.letzte.jahr) {
        teile.push(`${v.erste.jahr} bis ${v.letzte.jahr}`);
    }

    return `
      <div class="detail-section">
        <!-- Kurz gehalten: auf der Werkseite ist "mit diesem Werk" gesagt,
             und mit dem Zusatz brach die Zahl bei 375 px in eine eigene
             Zeile und stand dort als Waise. -->
        <h2 class="section__title">
          ${icon('calendar')}Deine Abende
          <span class="section__count">${v.anzahl}×</span>
        </h2>
        <ol class="werkverlauf">${zeilen}</ol>
        ${teile.length ? `<p class="werkverlauf__fazit">${teile.join(' · ')}</p>` : ''}
      </div>`;
}

/**
 * Abgemeldet führen Wunschliste und "Schon gesehen" zur Anmeldung, statt
 * etwas zu speichern, das zu keinem Konto gehört.
 */
function zurAnmeldung(grund) {
  if (store.hatKonto) return false;
  showToast(`${grund} Melde dich an oder registriere dich.`);
  window.location.hash = '#/auth';
  return true;
}

/**
 * "Auf die Wunschliste" / "Auf der Wunschliste". Auf schmalen Handys steht
 * der Knopf halb breit neben "Schon gesehen" (.detail-actions) und bräche um;
 * dort fällt "Auf die"/"Auf der" weg (.nur-breit). Ob das Werk drauf ist,
 * zeigen ohnehin der gefüllte Stern und das Gold.
 */
function wunschlisteBeschriftung(drauf) {
  return drauf
    ? `${icon('star', { filled: true })} <span><span class="nur-breit">Auf der </span>Wunschliste</span>`
    : `${icon('star')} <span><span class="nur-breit">Auf die </span>Wunschliste</span>`;
}

// Werke, deren "Aktuelle Termine" gerade aufgeklappt sind. Die Seite wird
// neu gebaut, sobald die App aus dem Hintergrund zurückkommt oder man von
// einer Personenseite zurückkehrt; ohne das klappte die Liste dabei zu.
const offeneTermine = sitzungsMenge('opernlog:offeneTermine');
// Ebenso "Handlung, Musik & Wissenswertes".
const offeneWerktexte = sitzungsMenge('opernlog:offeneWerktexte');

export function OperaDetailPage(operaId) {
  const opera = operas.find(o => o.id === operaId);
  if (!opera) {
    const page = document.createElement('div');
    page.className = 'page';
    page.innerHTML = '<div class="empty-state"><p>Oper nicht gefunden.</p><a href="#/operas" class="btn btn--primary">Zu den Opern</a></div>';
    return page;
  }

  const page = document.createElement('div');
  page.className = 'page page--opera-detail';

  const color = composerFarbe(opera.composer);

  // Mit Il trittico sind seine drei Einakter gesehen, und umgekehrt.
  const gesehenUeber = seenOperaList(store.getVisitsByUser('user-me') || [], store.getSeenOperas())
    .find(e => e.opera.id === opera.id)?.ueber;

  page.innerHTML = `
    <div class="detail-hero" style="${coverBackground(opera.image, `linear-gradient(135deg, ${color}, #14181c)`, 'rgba(0,0,0,0.25), rgba(20,24,28,0.95)', opera.bildAusschnitt)}">
      ${zurueckLink('#/operas')}
      <div class="detail-hero__content">
        <h1 class="detail-hero__title">${opera.title}</h1>
        <div class="detail-hero__meta">
          <span>${icon('music', { className: 'icon--meta' })}${composerLink(opera.composer)}</span>
          <span>${icon('calendar', { className: 'icon--meta' })}${opera.yearComposed}</span>
          <span>${icon('globe', { className: 'icon--meta' })}${opera.language}</span>
          <span data-meta="akte">${icon('layers', { className: 'icon--meta' })}${opera.acts} ${opera.acts === 1 ? 'Akt' : 'Akte'}</span>
          <span>${icon('bookOpen', { className: 'icon--meta' })}${opera.genre}</span>
        </div>
        <div class="detail-hero__rating" id="operaRating">
          <div class="loading-spinner"><div class="spinner"></div></div>
        </div>
      </div>
    </div>
    
    <div class="detail-body">
      <div class="detail-section">
        <div id="operaHistogram" class="detail-histogram"></div>
        <p class="detail-description">${opera.description}</p>
        ${opera.librettist ? `<p class="detail-librettist"><strong>Libretto:</strong> ${opera.librettist}</p>` : ''}
        <div class="detail-actions">
          <a href="#/log?opera=${opera.id}" class="btn btn--primary">+ Besuch mit diesem Werk loggen</a>
          <button id="wishlistToggle" data-haptik class="btn ${store.isOnWishlist(opera.id) ? 'btn--wishlist-active' : 'btn--outline'}">
            ${wunschlisteBeschriftung(store.isOnWishlist(opera.id))}
          </button>
          ${store.hasLoggedOpera(opera.id) ? `
            <span class="btn btn--seen-static"
              title="Ergibt sich aus deinem geloggten Besuch – dafür braucht es keine Markierung">
              ${icon('checkCircle')} Gesehen · geloggt
            </span>
          ` : gesehenUeber ? `
            <span class="btn btn--seen-static"
              title="Ergibt sich aus dem, was du gesehen hast – dafür braucht es keine Markierung">
              ${icon('checkCircle')} <span>${gesehenUeber === 'alle Teile' ? 'Alle Teile gesehen' : `Gesehen <span class="btn__grund">${escapeHTML(gesehenUeber)}</span>`}</span>
            </span>
          ` : `
            <button id="seenToggle" class="btn ${store.isSeenOpera(opera.id) ? 'btn--seen-active' : 'btn--outline'}"
              title="Für Werke, die du vor OpernLog gesehen hast – ohne Datum, Haus und Bewertung">
              ${store.isSeenOpera(opera.id)
                ? icon('checkCircle') + ' Schon gesehen'
                : icon('check') + ' Schon gesehen'}
            </button>
          `}
          ${hatKommendeTermine(opera.id) ? `
            <button id="termineToggle" class="btn btn--outline" aria-expanded="false" aria-controls="operaTermine"
              title="Wo das Werk in dieser Spielzeit an Häusern im Katalog läuft">
              ${icon('calendar')} Aktuelle Termine
            </button>
          ` : ''}
        </div>
        <div id="operaTermine" class="werk-termine" hidden></div>
      </div>
      
      ${werkVerlaufAbschnitt(operaId)}

      <div class="detail-section" id="performedAtSection" style="display:none">
        <h2 class="section__title">${icon('building')}Aufgeführt in</h2>
        <div class="tag-list" id="performedAt"></div>
      </div>
      
      <div class="detail-section">
        <h2 class="section__title" id="reviewsHeading">${icon('note')}Reviews</h2>
        <div class="feed-list" id="operaReviews">
          <div class="loading-spinner"><div class="spinner"></div></div>
        </div>
      </div>
    </div>
  `;

  async function loadVisits() {
    let allVisits = [];
    try {
      if (isSupabaseConfigured()) {
        const fetchSb = await import('../store/supabase.js');
        const cloudData = await fetchSb.getVisitsByOperaCloud(opera.id);
        allVisits = cloudData.map(v => fetchSb.mapCloudVisit(v));
      } else {
        allVisits = [...store.getVisitsByOpera(opera.id)];
      }
    } catch (e) {
      console.error('[Community-Bewertungen laden]', e);
      showError('Bewertungen der Community konnten nicht geladen werden.');
      allVisits = [...store.getVisitsByOpera(opera.id)];
    }

    // Update rating header
    const ratingEl = page.querySelector('#operaRating');
    if (ratingEl) {
      ratingEl.innerHTML = '';
      if (allVisits.length > 0) {
        const sum = allVisits.reduce((acc, v) => acc + v.rating, 0);
        const avg = sum / allVisits.length;
        ratingEl.appendChild(StarRating(avg, false, null, 'lg'));
        const countEl = document.createElement('span');
        countEl.className = 'detail-hero__rating-count';
        countEl.textContent = `${allVisits.length} ${allVisits.length === 1 ? 'Bewertung' : 'Bewertungen'}`;
        ratingEl.appendChild(countEl);
      } else {
        ratingEl.innerHTML = '<span class="text-muted">Noch keine Bewertungen</span>';
      }
    }

    // Update histogram
    const histogramEl = page.querySelector('#operaHistogram');
    if (histogramEl) {
      histogramEl.innerHTML = '';
      const ratings = allVisits.filter(v => v.rating).map(v => parseFloat(v.rating));
      if (ratings.length > 0) {
        histogramEl.appendChild(RatingsHistogram(ratings, { accentColor: color, showAverage: false }));
      }
    }

    // Update "Aufgeführt in" section
    const houseIds = [...new Set(allVisits.map(v => v.houseId))];
    const performedAt = houseIds.map(id => operaHouses.find(h => h.id === id)).filter(Boolean);
    const performedSection = page.querySelector('#performedAtSection');
    const tagsContainer = page.querySelector('#performedAt');
    if (performedAt.length > 0 && performedSection && tagsContainer) {
      performedSection.style.display = '';
      tagsContainer.innerHTML = '';
      performedAt.forEach(house => {
        const tag = document.createElement('a');
        tag.className = 'tag';
        tag.href = `#/house/${house.id}`;
        tag.textContent = hausMitStadt(house, '()');
        tagsContainer.appendChild(tag);
      });
    }

    // Update review count heading
    const heading = page.querySelector('#reviewsHeading');
    if (heading) {
      heading.innerHTML = `${icon('note')}Reviews (${allVisits.length})`;
    }

    // Render review cards
    const reviewsContainer = page.querySelector('#operaReviews');
    reviewsContainer.innerHTML = '';
    if (allVisits.length === 0) {
      reviewsContainer.innerHTML = '<div class="empty-state">Noch keine Reviews für dieses Werk.</div>';
    } else {
      const paare = allVisits.map((visit) => {
        const karte = ReviewCard(visit, { showOpera: false });
        reviewsContainer.appendChild(karte);
        return { karte, visit };
      });
      fotosAnKarten(paare);
    }
  }
  loadVisits();
  werkTextEinsetzen(page, opera);
  bildnachweisImKopf(page.querySelector('.detail-hero'), opera.image);

  // Wishlist toggle
  const wishlistBtn = page.querySelector('#wishlistToggle');
  if (wishlistBtn) {
    wishlistBtn.addEventListener('click', async () => {
      if (zurAnmeldung('Für die Wunschliste brauchst du ein Konto.')) return;
      tippen();
      const wasOn = store.isOnWishlist(opera.id);
      wishlistBtn.disabled = true;
      const ok = await runWithFeedback(
        () => wasOn ? store.removeFromWishlist(opera.id) : store.addToWishlist(opera.id),
        { failure: wasOn ? 'Konnte nicht von der Wunschliste entfernt werden'
                         : 'Konnte nicht auf die Wunschliste gesetzt werden' }
      );
      wishlistBtn.disabled = false;
      // Beschriftung nur ändern, wenn es wirklich geklappt hat
      if (!ok) return;
      wishlistBtn.className = wasOn ? 'btn btn--outline' : 'btn btn--wishlist-active';
      wishlistBtn.innerHTML = wunschlisteBeschriftung(!wasOn);
    });
  }

  // "Schon gesehen" – für Werke von früher, ohne Besuchseintrag. Bewusst
  // neben dem Loggen und nicht statt dessen: wer Datum, Haus und Bewertung
  // weiß, soll den Abend loggen, nicht bloß ein Häkchen setzen.
  //
  // Bei einem geloggten Werk steht hier statt des Knopfes eine feste Angabe:
  // gesehen ist es dann ohnehin, und umschalten ließe sich daran nichts, ohne
  // den Besuch zu löschen. Deshalb kann seenBtn fehlen.
  const seenBtn = page.querySelector('#seenToggle');
  if (seenBtn) {
    seenBtn.addEventListener('click', async () => {
      if (zurAnmeldung('Zum Markieren brauchst du ein Konto.')) return;
      const warMarkiert = store.isSeenOpera(opera.id);
      seenBtn.disabled = true;
      const ok = await runWithFeedback(
        () => warMarkiert ? store.unmarkSeenOpera(opera.id) : store.markSeenOpera(opera.id),
        {
          failure: warMarkiert ? 'Markierung konnte nicht entfernt werden'
                               : 'Konnte nicht als gesehen markiert werden',
          success: warMarkiert ? 'Markierung entfernt'
                               : 'Als gesehen markiert',
        }
      );
      seenBtn.disabled = false;
      // Beschriftung nur ändern, wenn es wirklich geklappt hat
      if (!ok) return;
      seenBtn.className = warMarkiert ? 'btn btn--outline' : 'btn btn--seen-active';
      seenBtn.innerHTML = warMarkiert
        ? icon('check') + ' Schon gesehen'
        : icon('checkCircle') + ' Schon gesehen';
    });
  }

  // "Aktuelle Termine" – erst auf Klick, damit die Seite beim Werk bleibt.
  // Beim ersten Öffnen wird der Block gebaut und nach dem Standort geordnet.
  const termineBtn = page.querySelector('#termineToggle');
  const termine = page.querySelector('#operaTermine');
  if (termineBtn && termine) {
    const zeigen = (oeffnen) => {
      if (oeffnen && !termine.childElementCount) {
        const position = getCachedPosition();
        termine.innerHTML = spielplanBlock(opera.id, position);
        termine.appendChild(spielplanQuelle());
        nachStandortOrdnen(termine, position, termine.firstElementChild);
      }
      termine.hidden = !oeffnen;
      termineBtn.setAttribute('aria-expanded', String(oeffnen));
      if (oeffnen) offeneTermine.add(opera.id);
      else offeneTermine.delete(opera.id);
    };
    termineBtn.addEventListener('click', () => zeigen(termine.hidden));
    // Neu gezeichnet – nach der Rückkehr in die App oder zurück von einem
    // Haus – bleibt offen, was offen war.
    if (offeneTermine.has(opera.id)) zeigen(true);
  }

  // Der Schalter zum Entfernen kommt nach, sobald die Adminfrage beantwortet
  // ist – und nur bei Einträgen, die in der Datenbank stehen. Was als Datei im
  // Repo liegt, kann die App nicht löschen.
  // Ebenso der Knopf für den Bildausschnitt oben rechts im Kopf – den gibt es
  // für jeden Eintrag, auch für die aus dem Repo.
  istAdmin().then(ja => {
    const schalter = loeschSchalter('werk', opera, ja, () => {
      window.location.hash = '#/operas';
    });
    if (schalter) page.appendChild(schalter);
    if (ja) bildAusschnittKnopf(page.querySelector('.detail-hero'), 'werk', opera, opera.image);
  }).catch(() => {});

  return page;
}

/**
 * Handlung, bekannte Stellen und Wissenswertes (src/data/werkTexte.js), sobald die Datei
 * zum Werk geladen ist: die Dauer in den Kopf, der Rest hinter eine
 * zugeklappte Zeile direkt vor den Reviews. Zugeklappt, damit die Reviews
 * oben bleiben (Jonas, 19.11.2026, Variante A). Ohne Datei: nichts.
 */
async function werkTextEinsetzen(page, opera) {
  const operaId = opera.id;
  // Werke aus dem Admin-Formular bringen ihren Text selbst mit.
  const t = eigenerWerkText(opera) || await ladeWerkText(operaId);
  if (!t) return;

  const meta = page.querySelector('.detail-hero__meta');
  const akte = meta?.querySelector('[data-meta="akte"]');
  if (akte && t.dauer) akte.insertAdjacentHTML('afterend', `<span data-meta="dauer">${icon('clock', { className: 'icon--meta' })}${escapeHTML(t.dauer)} ohne Pausen</span>`);

  const reviews = page.querySelector('#reviewsHeading')?.closest('.detail-section');
  if (!reviews) return;
  const teil = (titel, inhalt) => inhalt ? `<p class="werk-text__unter">${titel}</p>${inhalt}` : '';
  reviews.insertAdjacentHTML('beforebegin', `
    <details class="werk-text" data-merken="${escapeHTML(operaId)}"${offeneWerktexte.has(operaId) ? ' open' : ''}>
      <summary>Handlung, Musik &amp; Wissenswertes</summary>
      <div class="werk-text__innen">
        ${teil('Handlung <span class="werk-text__warnung">verrät das Ende</span>', `<ol class="werk-text__akte">${t.akte.map(a => `
          <li><span class="werk-text__akt">${escapeHTML(a.titel)}${a.ort ? ` · ${escapeHTML(a.ort)}` : ''}</span>${escapeHTML(a.text)}</li>`).join('')}
        </ol>`)}
        ${teil('Bekannte Stellen', t.stellen.length ? '<ul class="werk-text__stellen"></ul>' : '')}
        ${teil('Gut zu wissen', t.wissen.length ? `<ul class="werk-text__wissen">${t.wissen.map(w => `<li>${escapeHTML(w)}</li>`).join('')}</ul>` : '')}
      </div>
    </details>`);
  aufgeklapptMerken(page.querySelector('.werk-text'), offeneWerktexte);
  stellenMitAufnahmen(page.querySelector('.werk-text__stellen'), operaId, t.stellen);
}

/**
 * Die bekannten Stellen, wo ein Admin einen Link hinterlegt hat, als Link
 * zu einer Aufnahme (Jonas, 19.11.2026; stellen_links in Supabase). Admins
 * sehen an jeder Stelle einen kleinen Stift zum Setzen, Ändern oder
 * Entfernen. Erlaubt sind nur https-Adressen.
 */
async function stellenMitAufnahmen(liste, operaId, stellen) {
  if (!liste) return;
  let links = {};
  let admin = false;
  const zeichnen = () => {
    liste.innerHTML = stellen.map((a, i) => {
      const titel = escapeHTML(stelleZitat(a.titel, a.zitat));
      const url = links[a.titel];
      const name = url
        ? `<a class="werk-text__stelle werk-text__stelle--link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${titel}${icon('external', { className: 'werk-text__extern', label: 'Aufnahme öffnen' })}</a>`
        : `<span class="werk-text__stelle">${titel}</span>`;
      const stift = admin
        ? `<button type="button" class="werk-text__link-knopf" data-i="${i}" title="${url ? 'Link zur Aufnahme ändern' : 'Link zu einer Aufnahme hinterlegen'}">${icon('pencil', { label: 'Aufnahme verlinken' })}</button>`
        : '';
      return `<li><span class="werk-text__stelle-zeile">${name}${stift}</span><span class="werk-text__wer">${escapeHTML(a.wer)} · ${escapeHTML(a.akt)}</span></li>`;
    }).join('');
  };
  zeichnen();

  liste.addEventListener('click', async (e) => {
    const knopf = e.target.closest('.werk-text__link-knopf');
    if (!knopf) return;
    const stelle = stellen[Number(knopf.dataset.i)];
    if (!stelle) return;
    const alt = links[stelle.titel] || '';
    const eingabe = window.prompt(`Link zu einer Aufnahme von „${stelle.titel}“ (https://…). Leer lassen zum Entfernen.`, alt);
    if (eingabe === null) return;
    const url = eingabe.trim();
    if (url === alt) return;
    if (url && !istHttpsAdresse(url)) {
      showError('Bitte eine vollständige https-Adresse eingeben.', { melden: false });
      return;
    }
    if (!url && !alt) return;
    const ok = await runWithFeedback(() => store.stellenLinkSetzen(operaId, stelle.titel, url), {
      failure: url ? 'Link ließ sich nicht speichern' : 'Link ließ sich nicht entfernen',
      success: url ? 'Aufnahme verlinkt' : 'Link entfernt',
    });
    if (!ok) return;
    if (url) links[stelle.titel] = url; else delete links[stelle.titel];
    zeichnen();
  });

  const [geladen, istAdminJa] = await Promise.all([store.stellenLinks(operaId), istAdmin().catch(() => false)]);
  links = geladen || {};
  admin = !!istAdminJa;
  zeichnen();
}

export function istHttpsAdresse(text) {
  try {
    const u = new URL(text);
    return u.protocol === 'https:' && !!u.hostname && text.length <= 500 && !/[\s<>"]/.test(text);
  } catch {
    return false;
  }
}

