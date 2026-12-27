import { store } from '../store/store.js';
import { ReviewCard } from '../components/ReviewCard.js';
import { andenkenBereich } from '../components/Andenken.js';
import { operas } from '../data/operas.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { operaHouses } from '../data/operaHouses.js';
import { icon } from '../components/Icon.js';
import { showToast, showError, runWithFeedback } from '../components/Toast.js';
import { zeichneAbendbild } from '../components/Teilbild.js';
import { alsPng, teilenMitBild, teilenLink } from '../teilen.js';
import { abendbildDaten, abendText, abendDateiname, abendDirektlink } from '../abendTeilen.js';
import { rundeAbende, wievieltesMal } from '../data/abendRang.js';
import { abendStempel } from '../components/AbendStempel.js';
import { hausMitStadt } from '../data/hausOrt.js';
import { datumKurz, escapeHTML } from '../utils.js';
import { loeschFrage } from '../data/loeschFrage.js';

export function VisitDetailPage(visitId) {
    const page = document.createElement('div');
    page.className = 'page page--visit';

    // Wait for store initialization
    setTimeout(async () => {
        const visit = await store.getVisit(visitId);
        
        if (!visit) {
            page.innerHTML = `
                <div class="empty-state">
                    <h3>Besuch nicht gefunden</h3>
                    <p>Dieser Log-Eintrag existiert nicht oder wurde gelöscht.</p>
                    <a href="#/" class="btn btn--primary">Zurück zum Feed</a>
                </div>
            `;
            return;
        }

        const operaId = visit.operaId || visit.opera_id;
        const opera = operas.find(o => o.id === operaId);

        page.innerHTML = `
            ${opera && opera.image ? `<div class="visit-detail__bg" style="background-image: url('${opera.image}')"></div>` : ''}
            ${zurueckLink('#/')}
            <div id="visitContent"></div>
        `;

        const content = page.querySelector('#visitContent');
        const karte = ReviewCard(visit, { showOpera: true, showHouse: true, standalone: true });
        content.appendChild(karte);
        // Die Fotos gehören zum Abend selbst: in die Karte, vor Gefällt-mir
        // und Kommentare – nicht als Anhang unter alles andere.
        karte.insertBefore(andenkenBereich(visit), karte.querySelector('.review-card__actions'));
        rangZeile(karte, visit, opera);
        teilenKnopf(karte, visit, opera);
        // Die Mitwirkenden erscheinen wie gedruckt (src/effekte.js).
        const credits = karte.querySelector('.review-card__credits');
        if (credits) import('../effekte.js').then(m => m.besetzungDrucken(credits)).catch(() => {});
        bearbeitenKnoepfe(karte, visit);
        
        // Fix scroll position (prevent auto scroll down from previous page or DOM change)
        setTimeout(() => window.scrollTo(0, 0), 10);
    }, 0);

    return page;
}

const istEigener = (visit) => {
    const ich = store.getCurrentUser();
    return !!ich && (visit.userId === ich.id || visit.userId === 'user-me');
};

/**
 * Unter dem Haus, nur am eigenen Abend (seit 24.12.2026): "Zum 3. Mal Tosca"
 * mit dem Abend davor als Link, und der Stempel für runde Abende. Beim ersten
 * Mal und an gewöhnlichen Abenden steht hier nichts.
 *
 * Wer das Werk auch als "schon gesehen" markiert hat, war vielleicht schon vor
 * OpernLog drin. Dann zählt die Zeile ausdrücklich nur das Tagebuch.
 */
function rangZeile(karte, visit, opera) {
    if (!istEigener(visit)) return;
    const eigene = store.getVisitsByUser('user-me') || [];
    const rund = rundeAbende(eigene).get(String(visit.id));
    const oft = opera && wievieltesMal(eigene, visit);
    if (!rund && !oft) return;

    const zeile = document.createElement('div');
    zeile.className = 'abend-rang';
    const davor = oft && [datumKurz(oft.davor.datum), hausMitStadt(oft.davor.haus)].filter(Boolean).join(', ');
    zeile.innerHTML = `
        ${oft ? `<p class="abend-rang__text">
          <strong>Zum ${oft.mal}. Mal ${store.isSeenOpera(opera.id) ? 'im Tagebuch' : escapeHTML(opera.title)}</strong>
          <span>davor <a href="#/visit/${encodeURIComponent(oft.davor.visit.id)}">${escapeHTML(davor)}</a></span>
        </p>` : ''}
        ${rund ? abendStempel(rund) : ''}`;
    const haus = karte.querySelector('.review-card__house') || karte.querySelector('.review-card__opera');
    if (haus) haus.after(zeile);
    else karte.querySelector('.review-card__inhalt').prepend(zeile);
}

/**
 * Bearbeiten und Löschen am eigenen Abend (seit 24.11.2026, Jonas: nicht nur
 * im Tagebuch). Dieselben Wege wie dort: Bearbeiten öffnet das Formular
 * (#/log?edit=…), Löschen fragt nach und führt danach ins Tagebuch, denn
 * diese Seite gibt es dann nicht mehr.
 */
function bearbeitenKnoepfe(karte, visit) {
    const zeile = karte.querySelector('.review-card__actions');
    if (!zeile || !istEigener(visit)) return;

    const bearbeiten = document.createElement('button');
    bearbeiten.type = 'button';
    bearbeiten.className = 'btn-icon abend-bearbeiten';
    bearbeiten.title = 'Eintrag bearbeiten';
    bearbeiten.innerHTML = icon('pencil', { label: 'Eintrag bearbeiten' });

    const loeschen = document.createElement('button');
    loeschen.type = 'button';
    loeschen.className = 'btn-icon abend-loeschen';
    loeschen.title = 'Eintrag löschen';
    loeschen.innerHTML = icon('trash', { label: 'Eintrag löschen' });

    zeile.append(bearbeiten, loeschen);

    bearbeiten.addEventListener('click', (e) => {
        e.stopPropagation();
        window.location.hash = `#/log?edit=${encodeURIComponent(visit.id)}`;
    });
    loeschen.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!confirm(loeschFrage(visit))) return;
        loeschen.disabled = true;
        const ok = await runWithFeedback(() => store.deleteVisit(visit.id), {
            failure: 'Eintrag konnte nicht gelöscht werden',
        });
        if (ok) window.location.hash = '#/diary';
        else loeschen.disabled = false;
    });
}

/**
 * Teilen am eigenen Abend (seit 18.11.2026), zweimal: "Teilen" – ein Bild im Stil des
 * Theaterzettels, mit Text und Link – und "Link" allein, der direkt auf den
 * Abend führt und in Messengern eine Vorschau zeigt (src/abendTeilen.js,
 * api/abend.mjs). "Link" gibt es nur für Abende in der Datenbank. Nur am eigenen –
 * fremde Reviews weiterzugeben, ist nicht unsere Entscheidung. Ein Abend, der
 * noch auf den Abgleich wartet, hat keine Knopfzeile und damit auch keinen
 * Knopf.
 */
function teilenKnopf(karte, visit, opera) {
    const zeile = karte.querySelector('.review-card__actions');
    if (!zeile || !istEigener(visit)) return;

    const house = operaHouses.find(h => h.id === (visit.houseId || visit.house_id));
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'btn-icon abend-teilen';
    // "Teilen" statt "Bild" (seit 25.11.2026): das Bild ist das eigentliche
    // Teilen; "Bild" allein las sich wie ein Knopf zum Ansehen eines Fotos.
    knopf.innerHTML = `${icon('share')}<span>Teilen</span>`;
    knopf.title = 'Als Bild teilen';
    knopf.setAttribute('aria-label', 'Abend als Bild teilen');
    zeile.appendChild(knopf);

    const direkt = abendDirektlink(visit);
    if (direkt) {
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'btn-icon abend-link';
        link.innerHTML = `${icon('link')}<span>Link</span>`;
        link.title = 'Link zum Abend teilen';
        link.setAttribute('aria-label', 'Link zum Abend teilen');
        zeile.appendChild(link);
        link.addEventListener('click', async (e) => {
            e.stopPropagation();
            link.disabled = true;
            try {
                const ergebnis = await teilenLink({ titel: opera?.title || 'Mein Abend in der Oper', url: direkt, protokoll: 'Abend teilen' });
                if (ergebnis === 'kopiert') showToast('Link kopiert');
                else if (ergebnis === 'fehlgeschlagen') showError('Teilen hat nicht geklappt.');
            } finally {
                link.disabled = false;
            }
        });
    }

    // Das Bild entsteht schon jetzt, nicht erst beim Klick: Safari verlangt,
    // dass navigator.share() noch innerhalb der Nutzergeste aufgerufen wird
    // (wie im Saisonrückblick).
    const bild = zeichneAbendbild(abendbildDaten(visit, opera, house))
        .then(leinwand => alsPng(leinwand, abendDateiname(visit, opera)));
    bild.catch(e => console.warn('[Abend teilen] Bild vorbereiten', e));

    knopf.addEventListener('click', async (e) => {
        e.stopPropagation();
        knopf.disabled = true;
        try {
            const datei = await bild.catch(() => null);
            const ergebnis = await teilenMitBild({
                datei,
                titel: opera?.title || 'Mein Abend in der Oper',
                text: abendText(visit, opera, house),
                protokoll: 'Abend teilen',
            });
            if (ergebnis === 'kopiert') showToast('Text und Link kopiert');
            else if (ergebnis === 'fehlgeschlagen') showError('Teilen hat nicht geklappt.');
        } finally {
            knopf.disabled = false;
        }
    });
}
