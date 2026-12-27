// "Läuft demnächst": wo ein Werk der Wunschliste in dieser Spielzeit läuft.
//
// Je Haus eine Zeile mit den nächsten Terminen, verlinkt auf die Seite des
// Hauses – dort wird gebucht, und dort stehen die verbindlichen Termine.

import { escapeHTML, requestPosition, sitzungsMenge, standortHinweis } from '../utils.js';
import { showError } from './Toast.js';
import { standortSchonErlaubt } from '../standortFrage.js';
import { icon } from './Icon.js';
import { kalenderWahl } from './KalenderWahl.js';
import { distanceKm } from '../data/operaHouses.js';
import { kommendeAuffuehrungen, terminKurz, heuteIso } from '../data/spielplanAbfrage.js';
import { SPIELPLAN_STAND } from '../data/spielplan.js';
import { stadtDazu } from '../data/hausOrt.js';

// Wie viele Häuser je Werk sofort dastehen; der Rest klappt auf.
const HAEUSER_SICHTBAR = 3;
// Wie viele Termine je Haus; dahinter "+ n".
const TERMINE_SICHTBAR = 3;

/** @returns {string} HTML für den unteren Teil einer Werkkarte */
export function spielplanBlock(werkId, position = null) {
    const heute = heuteIso();
    const zeilen = kommendeAuffuehrungen(werkId, { heute, position });
    if (!zeilen.length) {
        return `<div class="spielplan-block" data-werk="${escapeHTML(werkId)}"><p class="spielplan-block__leer">In dieser Spielzeit an keinem Haus im Katalog gefunden.</p></div>`;
    }
    const zeile = z => {
        const sichtbar = z.termine.slice(0, TERMINE_SICHTBAR).map(t => terminKurz(t, heute)).join(' · ');
        const mehr = z.termine.length > TERMINE_SICHTBAR
            ? ` <span class="spielplan-zeile__mehr">+${z.termine.length - TERMINE_SICHTBAR}</span>` : '';
        const inhalt = `
            <span class="spielplan-zeile__haus">${escapeHTML(z.haus.name)}<span class="spielplan-zeile__ort">${escapeHTML([stadtDazu(z.haus), z.km !== null ? `${z.km} km` : ''].filter(Boolean).join(' · '))}</span></span>
            <span class="spielplan-zeile__termine">${sichtbar}${mehr}</span>`;
        // Nur https wird ein Link. Die Adressen stammen von fremden Seiten;
        // ein "javascript:" liefe sonst beim Tippen als Code.
        const verweis = /^https:\/\//i.test(z.url)
            ? `<a class="spielplan-zeile" href="${escapeHTML(z.url)}" target="_blank" rel="noopener">${inhalt}</a>`
            : `<div class="spielplan-zeile">${inhalt}</div>`;
        // Der Kalender neben dem Haus: ein Knopf darf nicht im Link stecken.
        return `
          <div class="spielplan-eintrag">
            ${verweis}
            <button type="button" class="spielplan-zeile__kalender" data-werk="${escapeHTML(werkId)}" data-haus="${escapeHTML(z.haus.id)}"
              title="In den Kalender" aria-label="${escapeHTML(`In den Kalender: ${z.haus.name}`)}">${icon('calendar')}</button>
          </div>`;
    };
    const rest = zeilen.slice(HAEUSER_SICHTBAR);
    return `
      <div class="spielplan-block" data-werk="${escapeHTML(werkId)}">
        <p class="spielplan-block__titel">Läuft demnächst</p>
        ${zeilen.slice(0, HAEUSER_SICHTBAR).map(zeile).join('')}
        ${rest.length ? `<details class="spielplan-block__weitere"${weitereOffen.has(werkId) ? ' open' : ''}><summary>${rest.length} ${rest.length === 1 ? 'weiteres Haus' : 'weitere Häuser'}</summary>${rest.map(zeile).join('')}</details>` : ''}
      </div>`;
}

// Werke, deren "weitere Häuser" aufgeklappt sind – nach "Zurück" noch offen.
const weitereOffen = sitzungsMenge('opernlog:weitereHaeuser');

// Ein Zuhörer für alle Kalender-Knöpfe, auch für die in Blöcken, die
// nachStandortOrdnen() neu zeichnet.
if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
        const knopf = e.target.closest?.('.spielplan-zeile__kalender');
        if (knopf) kalenderWahl(knopf.dataset.werk, knopf.dataset.haus);
    });
    // "toggle" steigt nicht auf, deshalb in der Einfangphase.
    document.addEventListener('toggle', (e) => {
        const weitere = e.target instanceof Element && e.target.matches('.spielplan-block__weitere') ? e.target : null;
        const werk = weitere?.closest('.spielplan-block')?.dataset.werk;
        if (!werk) return;
        if (weitere.open) weitereOffen.add(werk); else weitereOffen.delete(werk);
    }, true);
}

/** Läuft das Werk demnächst irgendwo? Sonst braucht es keinen Knopf dafür. */
export function hatKommendeTermine(werkId) {
    return kommendeAuffuehrungen(werkId, { heute: heuteIso() }).length > 0;
}

/**
 * Ordnet die Blöcke in `bereich` nach dem Standort, die nächsten Häuser
 * zuerst. Von selbst nur bei Leuten, die ihn der App schon gegeben haben;
 * alle anderen bekommen vor `knopfVor` einen Knopf, der sagt, wofür
 * (src/standortFrage.js). Kaum bewegt: nichts neu zeichnen, sonst klappte
 * ein geöffnetes "weitere Häuser" wieder zu.
 */
export async function nachStandortOrdnen(bereich, bisher = null, knopfVor = bereich) {
    const ordnen = (neu) => {
        if (!neu || !bereich.isConnected) return;
        if (bisher && distanceKm(bisher.lat, bisher.lon, neu.lat, neu.lon) < 1) return;
        bereich.querySelectorAll('.spielplan-block[data-werk]').forEach(block => {
            block.outerHTML = spielplanBlock(block.dataset.werk, neu);
        });
    };
    if (await standortSchonErlaubt()) { ordnen(await requestPosition()); return; }
    // Bei einem einzigen Haus gibt es nichts zu ordnen.
    const lohnt = [...bereich.querySelectorAll('.spielplan-block')].some(b => b.querySelectorAll('.spielplan-eintrag').length > 1);
    if (!lohnt || !knopfVor.isConnected) return;
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'btn btn--outline btn--sm spielplan-naechste';
    knopf.innerHTML = `${icon('pin')}Nächste Häuser zuerst`;
    knopf.addEventListener('click', async () => {
        knopf.disabled = true;
        const neu = await requestPosition({ nachfragen: true });
        knopf.disabled = false;
        if (!neu) { showError(standortHinweis(), { melden: false }); return; }
        ordnen(neu);
        knopf.remove();
    });
    knopfVor.before(knopf);
}

/** Der Satz unter der Liste: woher die Termine kommen und von wann. */
export function spielplanQuelle() {
    const el = document.createElement('p');
    el.className = 'spielplan-quelle';
    const [j, m, t] = SPIELPLAN_STAND.split('-');
    el.textContent = `Termine aus den Spielplänen der Häuser im Katalog, Stand ${Number(t)}.${Number(m)}.${j}. Änderungen sind möglich – maßgeblich ist die Seite des Hauses.`;
    return el;
}
