// "In der Nähe": was an den Häusern im Katalog demnächst läuft.
//
// Die Termine aus src/data/spielplan.js, jeder Abend einzeln und nach Datum,
// im gewählten Umkreis um den eigenen Standort. Die Wunschliste und die
// Werkseite zeigen dieselben Daten je Werk; hier geht es andersherum: nicht
// "wo läuft Tosca?", sondern "was läuft hier?".

import { icon } from '../components/Icon.js';
import { showToast, showError } from '../components/Toast.js';
import { escapeHTML, getCachedPosition, leerbar, requestPosition, standortHinweis } from '../utils.js';
import { operas } from '../data/operas.js';
import { gesehenIds } from '../data/seenOperas.js';
import { hausMitStadt, stadtDazu } from '../data/hausOrt.js';
import { store } from '../store/store.js';
import {
    abendeInDerNaehe, heuteIso, terminMitWochentag, zeitText,
    UMKREIS_STUFEN, naechsteStufe, rundeKm, umkreisNachZoom,
    ZEITRAEUME, zeitraumGrenzen, gemerkterZeitraum, orteImKatalog, ortFinden,
} from '../data/spielplanAbfrage.js';
import { spielplanQuelle } from '../components/SpielplanBlock.js';
import { HouseMap } from '../components/HouseMap.js';
import { operaHouses } from '../data/operaHouses.js';
import { kalenderEintrag, kalenderDateiname, kalenderHerunterladen } from '../kalender.js';
import { ladeHausBesetzung, bekannterAbend } from '../data/hausBesetzung.js';
import { besetzungZeichen, besetzungZeichenZeigen, besetzungUmschalten } from '../components/AbendBesetzung.js';
import { vormerkZeichen, vormerkZeichenUmschalten } from '../components/KalenderWahl.js';
import { zurueckLink, verlaufStand } from '../components/ZurueckLink.js';

export { UMKREIS_STUFEN };
// So viele Abende stehen sofort da; der Rest auf Wunsch.
const SICHTBAR = 60;

// Das auf der Karte gewählte Haus und ob "weitere Abende zeigen" gedrückt
// ist: { haus, alle }. Gilt nur für die Rückkehr zu dieser Seite, etwa von
// einem Werk; neu geöffnet steht wieder alles da. Jede Änderung an Umkreis,
// Zeitraum oder Filter kürzt die Liste wie bisher.
const STAND = 'naehe';

const MERKER = 'opernlog_naehe';

/** Ein Gerät mit Fingern statt Maus – für den Hinweis unter der Karte. */
const beruehrbar = () => !!globalThis.matchMedia?.('(pointer: coarse)')?.matches;

function gemerkt() {
    try { return JSON.parse(localStorage.getItem(MERKER)) || {}; } catch { return {}; }
}

function merken({ umkreis, zeitraum, ort, nurWunschliste, nurUngesehen, karte }) {
    try {
        localStorage.setItem(MERKER, JSON.stringify({ umkreis, zeitraum, ort, nurWunschliste, nurUngesehen, karte }));
    } catch { /* nur Bequemlichkeit */ }
}

export function NaehePage() {
    const page = document.createElement('div');
    page.className = 'page page--naehe';

    const orte = orteImKatalog();
    const vorher = gemerkt();
    const stand = verlaufStand.lesen(STAND, {});
    // Zwei Quellen für den Punkt, von dem aus gemessen wird: eine gewählte
    // Stadt (seit 1.12.2026) oder der Standort des Geräts. Die Stadt geht
    // vor – wer sie wählt, will gerade nicht von dort aus suchen, wo er ist.
    let gps = getCachedPosition();
    let position = null;
    const wahl = {
        // Ohne Standort gibt es keinen Umkreis; dann alle Häuser.
        umkreis: vorher.umkreis === null ? null
            : Number.isFinite(vorher.umkreis) ? rundeKm(vorher.umkreis) : 100,
        // Wohin der Schieber zurückkehrt, wenn "Alle Häuser" wieder aus ist.
        letzterUmkreis: Number.isFinite(vorher.umkreis) ? rundeKm(vorher.umkreis) : 100,
        zeitraum: gemerkterZeitraum(vorher),
        // Nur Städte aus dem Katalog; eine gemerkte, die es nicht mehr gibt, fällt weg.
        ort: orte.find(o => o.name === vorher.ort?.name) || null,
        nurWunschliste: !!vorher.nurWunschliste,
        nurUngesehen: !!vorher.nurUngesehen,
        karte: vorher.karte !== false,
        // Ein Haus, auf der Karte angetippt (siehe STAND).
        haus: stand.haus || null,
    };
    let alleZeigen = !!stand.alle;
    let karte = null;   // die zuletzt gezeichnete Karte, für die Vorschau beim Zoomen

    const wunschliste = () => new Set(store.getWishlist()?.items || []);
    const gesehen = () => gesehenIds(store.getVisitsByUser('user-me'), store.getSeenOperas());
    const standortWaehlen = () => { position = wahl.ort ? { lat: wahl.ort.lat, lon: wahl.ort.lon } : gps; };
    standortWaehlen();

    page.innerHTML = `
      ${zurueckLink('#/')}
      <div class="page-header">
        <h1 class="page-header__title">${icon('pin')}In der Nähe</h1>
        <p class="page-header__subtitle">Was an den Häusern im Katalog demnächst läuft</p>
      </div>
      <div class="filters naehe-filter">
        <div class="naehe-ort">
          <label for="naeheOrt" class="naehe-ort__frage">Wo bist du?</label>
          <div class="naehe-ort__zeile">
            <input type="text" class="input naehe-ort__eingabe" id="naeheOrt" list="naeheOrte"
              placeholder="Stadt, z. B. Leipzig" autocomplete="off" autocorrect="off" autocapitalize="words"
              spellcheck="false" enterkeyhint="search" aria-describedby="naeheStandort" />
            <button type="button" class="btn btn--outline naehe-ort__gps" id="naeheStandortFragen"
              title="Meinen Standort verwenden" aria-label="Meinen Standort verwenden">${icon('pin')}</button>
          </div>
          <datalist id="naeheOrte">${orte.map(o => `<option value="${escapeHTML(o.name)}"></option>`).join('')}</datalist>
          <p class="naehe-standort" id="naeheStandort" aria-live="polite"></p>
        </div>
        <div class="naehe-umkreis">
          <div class="naehe-umkreis__kopf">
            <label for="naeheUmkreis">Umkreis</label>
            <span class="naehe-umkreis__wert" id="naeheUmkreisWert"></span>
          </div>
          <div class="naehe-umkreis__zeile">
            <input type="range" class="naehe-umkreis__schieber" id="naeheUmkreis" min="0" max="${UMKREIS_STUFEN.length - 1}" step="1" />
            <button type="button" class="btn btn--sm btn--outline naehe-umkreis__alle" id="naeheAlle" aria-pressed="false">Alle Häuser</button>
          </div>
        </div>
        <fieldset class="naehe-zeitraum" id="naeheZeitraum">
          <legend class="naehe-zeitraum__titel">Zeitraum</legend>
          <div class="naehe-zeitraum__knoepfe">
            ${ZEITRAEUME.map(z => `
              <label class="naehe-zeitraum__knopf">
                <input type="radio" name="naeheZeitraum" value="${z.id}" /><span>${z.text}</span>
              </label>`).join('')}
          </div>
        </fieldset>
        <label class="naehe-filter__wunsch" id="naeheWunschZeile" hidden>
          <input type="checkbox" id="naeheNurWunschliste" /> Nur Werke von meiner Wunschliste
        </label>
        <label class="naehe-filter__wunsch" id="naeheUngesehenZeile" hidden>
          <input type="checkbox" id="naeheNurUngesehen" /> Nur Werke, die ich noch nicht gesehen habe
        </label>
      </div>
      <details class="naehe-karte" id="naeheKarte"${wahl.karte ? ' open' : ''}>
        <summary class="naehe-karte__schalter">${icon('pin', { className: 'icon--meta' })}Karte</summary>
        <div id="naeheKarteInhalt"></div>
      </details>
      <div id="naeheListe"></div>
    `;

    const umkreisWahl = page.querySelector('#naeheUmkreis');
    const zeitraumWahl = page.querySelector('#naeheZeitraum');
    const ortEingabe = page.querySelector('#naeheOrt');
    leerbar(ortEingabe);
    const ungesehenWahl = page.querySelector('#naeheNurUngesehen');
    const wunschWahl = page.querySelector('#naeheNurWunschliste');
    const alleKnopf = page.querySelector('#naeheAlle');
    const umkreisWert = page.querySelector('#naeheUmkreisWert');
    // km: was gerade zu sehen sein soll – während einer Zoom-Geste die
    // Vorschau, sonst die Wahl.
    function umkreisAnzeigen(km = wahl.umkreis) {
        const alle = km === null;
        // Der Schieber kennt nur Stufen; mit den Fingern gewählte Werte
        // dazwischen zeigt er an der nächsten, oben steht der genaue.
        umkreisWahl.value = String(UMKREIS_STUFEN.indexOf(naechsteStufe(alle ? wahl.letzterUmkreis : km)));
        const text = !position ? 'ohne Ort alle Häuser' : alle ? 'alle Häuser' : `bis ${km} km`;
        umkreisWert.textContent = text;
        umkreisWahl.setAttribute('aria-valuetext', text);
        alleKnopf.setAttribute('aria-pressed', String(alle));
        alleKnopf.classList.toggle('naehe-umkreis__alle--an', alle);
        page.querySelector('.naehe-umkreis').classList.toggle('naehe-umkreis--alle', alle || !position);
    }
    zeitraumWahl.querySelector(`input[value="${wahl.zeitraum}"]`).checked = true;
    // Am Handy ist die Reihe breiter als der Schirm: der gewählte Knopf rückt
    // in die Mitte. Nur die Reihe rollt, nie die Seite (kein scrollIntoView).
    const zeitraumZeigen = (behavior) => {
        const reihe = zeitraumWahl.querySelector('.naehe-zeitraum__knoepfe');
        const knopf = zeitraumWahl.querySelector('input:checked')?.closest('.naehe-zeitraum__knopf');
        if (knopf) reihe.scrollTo({ left: knopf.offsetLeft - reihe.offsetLeft - (reihe.clientWidth - knopf.offsetWidth) / 2, behavior });
    };
    // Erst wenn die Seite hängt, hat die Reihe eine Breite.
    requestAnimationFrame(() => zeitraumZeigen('instant'));
    wunschWahl.checked = wahl.nurWunschliste;
    ungesehenWahl.checked = wahl.nurUngesehen;
    ortEingabe.value = wahl.ort?.name || '';
    // Die Wahl gibt es nur, wenn es eine Wunschliste mit Werken gibt – und
    // "noch nicht gesehen" erst, wenn es etwas Gesehenes gibt.
    page.querySelector('#naeheWunschZeile').hidden = wunschliste().size === 0;
    page.querySelector('#naeheUngesehenZeile').hidden = gesehen().size === 0;

    // Unter dem Feld: von wo aus gemessen wird – oder warum eine Eingabe
    // nicht passt. Ein unbekannter Ort bleibt im Feld stehen, damit man ihn
    // verbessern kann; gezeichnet wird weiter ab dem bisherigen Punkt.
    function standortZeile(fehler = null) {
        const zeile = page.querySelector('#naeheStandort');
        ortEingabe.toggleAttribute('aria-invalid', !!fehler);
        zeile.classList.toggle('naehe-standort--fehler', !!fehler);
        if (fehler) zeile.textContent = fehler;
        else if (wahl.ort) zeile.textContent = `Entfernungen ab ${wahl.ort.name}.`;
        else if (gps) zeile.textContent = 'Entfernungen ab deinem Standort.';
        else zeile.textContent = 'Ohne Ort stehen alle Häuser da. Der Knopf rechts nimmt deinen Standort.';
    }

    function ortUebernehmen() {
        const text = ortEingabe.value.trim();
        if (!text) {
            if (!wahl.ort) return standortZeile();
            wahl.ort = null;
        } else {
            const ort = ortFinden(text, orte);
            if (!ort) return standortZeile(`„${text}“ kenne ich nicht – wähle eine Stadt mit Opernhaus aus der Liste.`);
            ortEingabe.value = ort.name;
            if (wahl.ort?.name === ort.name) return standortZeile();
            wahl.ort = ort;
        }
        standortWaehlen();
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    }
    // Aus der Vorschlagsliste gewählt: sofort. Getippt: beim Verlassen des
    // Feldes oder mit der Eingabetaste (beides löst "change" aus).
    ortEingabe.addEventListener('input', () => {
        if (orte.some(o => o.name === ortEingabe.value)) ortUebernehmen();
        else if (ortEingabe.hasAttribute('aria-invalid')) standortZeile();
    });
    ortEingabe.addEventListener('change', ortUebernehmen);

    page.querySelector('#naeheStandortFragen').addEventListener('click', async (e) => {
        // Ausdrücklich gewünscht: auch nach einer früheren Ablehnung
        // fragen, und etwas länger warten – ein Mac ortet über WLAN.
        const knopf = e.currentTarget;
        knopf.disabled = true;
        const neu = await requestPosition({ nachfragen: true, timeout: 15000 });
        knopf.disabled = false;
        if (!neu) {
            showError(standortHinweis(), { melden: false });
            return;
        }
        gps = neu;
        wahl.ort = null;
        ortEingabe.value = '';
        standortWaehlen();
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    });

    function zeichnen() {
        standortZeile();
        umkreisWahl.disabled = !position;
        alleKnopf.disabled = !position;
        umkreisAnzeigen();
        const heute = heuteIso();
        const { von, bis } = zeitraumGrenzen(wahl.zeitraum, heute);
        const schonGesehen = wahl.nurUngesehen ? gesehen() : null;
        let abende = abendeInDerNaehe({
            heute: von,
            bis,
            position,
            radiusKm: position ? wahl.umkreis : null,
            werke: wahl.nurWunschliste ? wunschliste() : null,
        }).filter(a => operas.some(o => o.id === a.werk) && !schonGesehen?.has(a.werk));

        // Die Karte zeigt alle Häuser mit Abenden in der Auswahl; ein
        // angetipptes Haus schränkt die Liste darunter ein.
        const jeHaus = new Map();
        abende.forEach(a => jeHaus.set(a.haus.id, (jeHaus.get(a.haus.id) || 0) + 1));
        // Die Besetzung für die Kalenderdateien (nur Häuser, die sie nennen).
        jeHaus.forEach((_, hausId) => ladeHausBesetzung(hausId));
        if (wahl.haus && !jeHaus.has(wahl.haus)) wahl.haus = null;
        if (page.isConnected) verlaufStand.merken(STAND, { haus: wahl.haus, alle: alleZeigen });
        karteZeichnen(jeHaus);
        if (wahl.haus) abende = abende.filter(a => a.haus.id === wahl.haus);

        const liste = page.querySelector('#naeheListe');
        if (!abende.length) {
            liste.innerHTML = `
              <div class="empty-state">
                <p>In diesem Umkreis und Zeitraum steht nichts im Spielplan.</p>
                <p class="text-muted">Ein größerer Umkreis oder ein längerer Zeitraum findet mehr.</p>
              </div>`;
            liste.appendChild(spielplanQuelle());
            return;
        }

        const gezeigt = alleZeigen ? abende : abende.slice(0, SICHTBAR);
        const merkliste = wunschliste();
        const tage = new Map();
        for (const a of gezeigt) {
            if (!tage.has(a.datum)) tage.set(a.datum, []);
            tage.get(a.datum).push(a);
        }

        const gewaehlt = wahl.haus && operaHouses.find(h => h.id === wahl.haus);
        liste.innerHTML = `
          ${gewaehlt ? `
            <p class="naehe-hausfilter">Nur ${escapeHTML(gewaehlt.name)}
              <button type="button" class="btn btn--sm btn--outline" id="naeheAlleHaeuser">Alle Häuser</button></p>` : ''}
          <p class="naehe-anzahl">${abende.length} ${abende.length === 1 ? 'Abend' : 'Abende'}</p>
          ${[...tage].map(([datum, zeilen]) => `
            <section class="naehe-tag">
              <h2 class="naehe-tag__datum">${terminMitWochentag(datum, heute)}</h2>
              ${zeilen.map(a => abendZeile(a, merkliste.has(a.werk))).join('')}
            </section>`).join('')}
          ${gezeigt.length < abende.length ? `
            <button type="button" class="btn btn--outline naehe-mehr" id="naeheMehr">
              ${abende.length - gezeigt.length} weitere Abende zeigen
            </button>` : ''}`;
        liste.appendChild(spielplanQuelle());
        besetzungZeichenZeigen(liste);

        liste.querySelector('#naeheMehr')?.addEventListener('click', () => {
            alleZeigen = true;
            zeichnen();
        });
        liste.querySelector('#naeheAlleHaeuser')?.addEventListener('click', () => {
            wahl.haus = null;
            zeichnen();
        });
    }

    function karteZeichnen(jeHaus) {
        const abendeText = n => `${n} ${n === 1 ? 'Abend' : 'Abende'}`;
        karte = HouseMap(new Set(jeHaus.keys()), operaHouses, {
            legende: ['mit Abenden', 'ohne'],
            zaehler: n => `${n} ${n === 1 ? 'Haus' : 'Häuser'} mit Abenden`,
            hinweis: n => !n ? 'Im gewählten Zeitraum steht hier nichts.'
                : position && beruehrbar() ? 'Mit zwei Fingern zoomen ändert den Umkreis. Punkt antippen: nur dieses Haus.'
                : 'Punkt antippen: nur dieses Haus',
            punktText: h => `${hausMitStadt(h, ' – ')}${jeHaus.has(h.id) ? ` · ${abendeText(jeHaus.get(h.id))}` : ''}`,
            position,
            radiusKm: position ? wahl.umkreis : null,
            // Häuser mit mehr Abenden bekommen größere Punkte.
            gewicht: jeHaus,
            beiKlick: (id, mitAbenden) => {
                if (!mitAbenden) return;
                wahl.haus = wahl.haus === id ? null : id;
                alleZeigen = false;
                zeichnen();
                page.querySelector('#naeheListe').scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
        });
        page.querySelector('#naeheKarteInhalt').replaceChildren(karte);
    }

    // Ein Zuhörer für alle Kalender- und Vormerk-Knöpfe der Liste.
    page.querySelector('#naeheListe').addEventListener('click', (e) => {
        if (besetzungUmschalten(e.target.closest('.naehe-abend__besetzung'))) return;
        const knopf = e.target.closest('.naehe-abend__kalender, .naehe-abend__vormerken');
        if (!knopf) return;
        const { werk: werkId, haus: hausId, datum } = knopf.dataset;
        const abend = abendeInDerNaehe({ heute: datum, bis: datum })
            .find(a => a.werk === werkId && a.haus.id === hausId);
        if (knopf.classList.contains('naehe-abend__vormerken')) {
            vormerkZeichenUmschalten(knopf, abend?.zeit);
            return;
        }
        const werk = operas.find(o => o.id === werkId);
        if (!abend || !werk) return;
        kalenderHerunterladen(
            kalenderEintrag({ werk, haus: abend.haus, datum, zeit: abend.zeit, url: abend.url, besetzung: bekannterAbend(abend.haus.id, werk.id, datum) }),
            kalenderDateiname(werk, abend.haus, datum));
        showToast('Kalendereintrag erstellt');
    });

    // Beim Ziehen gleich neu zeichnen, aber höchstens einmal je Bild.
    let bild = 0;
    umkreisWahl.addEventListener('input', () => {
        wahl.umkreis = wahl.letzterUmkreis = UMKREIS_STUFEN[Number(umkreisWahl.value)];
        alleZeigen = false;
        umkreisAnzeigen();
        cancelAnimationFrame(bild);
        bild = requestAnimationFrame(zeichnen);
    });
    umkreisWahl.addEventListener('change', () => merken(wahl));
    function umkreisSetzen(km) {
        wahl.umkreis = km;
        if (km !== null) wahl.letzterUmkreis = km;
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    }

    alleKnopf.addEventListener('click', () => {
        umkreisSetzen(wahl.umkreis === null ? wahl.letzterUmkreis : null);
    });

    // ── Zoomen auf der Karte ändert den Umkreis ─────────────────────────
    //
    // Mit zwei Fingern auf dem Handy, mit dem Trackpad am Rechner (Chrome
    // meldet das als Mausrad mit Strg, Safari als eigene Geste). Während der
    // Geste wird die Karte nur vergrößert und der Wert oben mitgeführt; neu
    // gezeichnet wird erst am Ende. Ein Neuzeichnen mittendrin nähme den
    // Fingern das Element weg, auf dem sie liegen.
    const karteInhalt = page.querySelector('#naeheKarteInhalt');
    let geste = null;   // { km, vorschau }
    let bildGeste = 0;

    function gesteBeginnen() {
        geste = { km: wahl.umkreis, vorschau: wahl.umkreis };
        // Ohne Leuchten und weiche Ränder, solange gezoomt wird: auf dem
        // iPhone kosten sie in jedem Bild spürbar Zeit.
        karte?.classList.add('housemap--zoomt');
    }
    // Höchstens einmal je Bild: ein paar Attribute an der Karte, der Wert
    // oben und der Schieber. Die Liste folgt erst am Ende der Geste.
    function gesteZeigen(faktor) {
        if (!geste) return;
        geste.vorschau = umkreisNachZoom(geste.km, faktor);
        cancelAnimationFrame(bildGeste);
        bildGeste = requestAnimationFrame(() => {
            if (!geste) return;
            karte?.vorschau?.(geste.vorschau);
            umkreisAnzeigen(geste.vorschau);
        });
    }
    function gesteBeenden() {
        const g = geste;
        geste = null;
        cancelAnimationFrame(bildGeste);
        if (!g) return;
        if (g.vorschau !== wahl.umkreis) umkreisSetzen(g.vorschau);
        else zeichnen();   // Namen und Punkte wieder wie vorher
    }

    // Zwei Finger – über Touch-Ereignisse, nicht Pointer Events. Auf dem
    // iPhone war das Zoomen erst flüssig und dann abgehackt: sobald die
    // Finger sich auch senkrecht bewegten, hielt Safari das für Scrollen,
    // übernahm (pointercancel) und die Geste brach mitten drin ab. Nur ein
    // touchmove lässt sich mit preventDefault() anhalten; mit zwei Fingern
    // auf der Karte geschieht das jetzt. Ein Finger scrollt weiter die Seite.
    let fingerGeste = false;
    let startAbstand = 0;
    const abstand = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    karteInhalt.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 2 || !position) return;
        e.preventDefault();
        startAbstand = abstand(e.touches);
        if (!startAbstand) return;
        fingerGeste = true;
        gesteBeginnen();
    }, { passive: false });
    karteInhalt.addEventListener('touchmove', (e) => {
        if (!fingerGeste || e.touches.length < 2) return;
        e.preventDefault();
        gesteZeigen(abstand(e.touches) / startAbstand);
    }, { passive: false });
    const fingerWeg = (e) => {
        if (!fingerGeste || e.touches.length >= 2) return;
        fingerGeste = false;
        gesteBeenden();
    };
    karteInhalt.addEventListener('touchend', fingerWeg);
    karteInhalt.addEventListener('touchcancel', fingerWeg);

    // Trackpad (Chrome, Firefox): Mausrad mit Strg. Ende, wenn eine Weile
    // nichts kommt. Nicht, solange Safari seine eigene Geste meldet.
    let radFaktor = 1;
    let radUhr = 0;
    let safariGeste = false;
    karteInhalt.addEventListener('wheel', (e) => {
        if (!e.ctrlKey || !position) return;
        e.preventDefault();
        if (safariGeste) return;
        if (!geste) { gesteBeginnen(); radFaktor = 1; }
        radFaktor *= Math.exp(-e.deltaY * 0.01);
        gesteZeigen(radFaktor);
        clearTimeout(radUhr);
        radUhr = setTimeout(gesteBeenden, 250);
    }, { passive: false });

    // Safari: eigene Gesten-Ereignisse, am Mac vom Trackpad, auf dem iPhone
    // zusätzlich zu den Fingern. Dort nur verhindern, dass die ganze Seite
    // zoomt – die Finger erledigen es schon. Falls das Ende ausbleibt,
    // schließt eine Uhr die Geste.
    let safariUhr = 0;
    const safariEnde = () => {
        safariGeste = false;
        if (!fingerGeste) gesteBeenden();
    };
    karteInhalt.addEventListener('gesturestart', (e) => {
        e.preventDefault();
        if (fingerGeste || !position) return;
        safariGeste = true;
        gesteBeginnen();
    });
    karteInhalt.addEventListener('gesturechange', (e) => {
        e.preventDefault();
        if (fingerGeste || !safariGeste || !e.scale) return;
        gesteZeigen(e.scale);
        clearTimeout(safariUhr);
        safariUhr = setTimeout(safariEnde, 600);
    });
    karteInhalt.addEventListener('gestureend', (e) => {
        e.preventDefault();
        clearTimeout(safariUhr);
        if (safariGeste) safariEnde();
    });
    zeitraumWahl.addEventListener('change', (e) => {
        wahl.zeitraum = e.target.value;
        zeitraumZeigen(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    });
    page.querySelector('#naeheKarte').addEventListener('toggle', (e) => {
        wahl.karte = e.target.open;
        merken(wahl);
    });
    wunschWahl.addEventListener('change', () => {
        wahl.nurWunschliste = wunschWahl.checked;
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    });
    ungesehenWahl.addEventListener('change', () => {
        wahl.nurUngesehen = ungesehenWahl.checked;
        merken(wahl);
        alleZeigen = false;
        zeichnen();
    });

    zeichnen();

    // Frischer Standort, gleich beim Öffnen: wer hierher geht, will die Nähe,
    // die Frage erklärt sich also selbst (anders als bei "Aktuelle Termine",
    // siehe src/standortFrage.js). Nach einem Nein fragt requestPosition eine
    // Woche lang nicht; dann bleiben Feld und Knopf. Kaum bewegt:
    // nicht neu zeichnen – sonst wäre ein "weitere zeigen" wieder zu.
    // Mit gewählter Stadt zählt der Standort nicht; gemerkt wird er trotzdem.
    requestPosition().then(neu => {
        if (!neu || !page.isConnected) return;
        const war = gps;
        gps = neu;
        standortWaehlen();
        if (wahl.ort) return standortZeile();
        if (!war || Math.abs(war.lat - neu.lat) + Math.abs(war.lon - neu.lon) > 0.01) zeichnen();
    });

    return page;
}

/** Eine Zeile: Uhrzeit, Werk, Haus, Entfernung, Besetzung, Vormerken, Kalender. */
function abendZeile(a, aufWunschliste) {
    const werk = operas.find(o => o.id === a.werk);
    const zeit = zeitText(a.zeit);
    // Nur https wird ein Link: die Adressen stammen von fremden Seiten.
    const haus = /^https:\/\//i.test(a.url)
        ? `<a class="naehe-abend__haus" href="${escapeHTML(a.url)}" target="_blank" rel="noopener">${escapeHTML(a.haus.name)}</a>`
        : `<span class="naehe-abend__haus">${escapeHTML(a.haus.name)}</span>`;
    return `
      <div class="naehe-abend">
        <span class="naehe-abend__zeit">${zeit ? escapeHTML(zeit.slice(0, 5)) : '–'}</span>
        <div class="naehe-abend__was">
          <a class="naehe-abend__werk" href="#/opera/${escapeHTML(a.werk)}">${aufWunschliste
            ? `<span class="naehe-abend__stern" title="Auf deiner Wunschliste">${icon('star', { filled: true })}</span>` : ''}${escapeHTML(werk.title)}</a>
          <span class="naehe-abend__wo">${[haus, escapeHTML(stadtDazu(a.haus)), a.km !== null ? `${a.km} km` : ''].filter(Boolean).join(' · ')}</span>
        </div>
        ${besetzungZeichen(werk, a.haus, a.datum)}
        ${vormerkZeichen(werk, a.haus, a.datum)}
        <button type="button" class="naehe-abend__kalender" data-werk="${escapeHTML(a.werk)}" data-haus="${escapeHTML(a.haus.id)}" data-datum="${a.datum}"
          title="In den Kalender" aria-label="${escapeHTML(`In den Kalender: ${werk.title}, ${a.haus.name}`)}">${icon('calendar')}</button>
      </div>`;
}
