// Andenken: Fotos zu einem Abend – auf seiner Seite (#/visit/…) und im Feed.
//
// In der Oberfläche heißen sie "Momentaufnahmen" (Jonas, 30.9.2026: klingt
// schöner). Tabelle, Speicher und Code behalten den Namen andenken – ein
// Umbenennen dort hieße Datenbank und Dateien umziehen, ohne dass es
// jemand sähe. Ebenso die Spalte "oeffentlich": sie heißt nur so, bedeutet
// aber "für Freunde sichtbar", nie mehr (Jonas, 1.10.2026). In der
// Oberfläche steht deshalb "Freunde", nicht "öffentlich".
//
// Auf der Seite eines Abends stehen die Fotos in seiner Karte, vor
// Gefällt-mir und Kommentaren, als Mosaik: das erste groß, die übrigen
// darum herum. Auf den Kacheln liegt nichts außer einem kleinen Zeichen an
// eigenen, für Freunde freigegebenen Fotos. Antippen vergrößert; dort
// blättert man (Wischen, Pfeiltasten) und schaltet beim eigenen Abend
// zwischen privat (Standard) und Freunden oder löscht. Im Feed stehen die
// freigegebenen Fotos als kleines Mosaik aus höchstens drei Kacheln –
// ebenso auf Werk-, Haus- und Profilseite. Kacheln zeigen die Vorschau (720 px), die Vergrößerung das Foto.
// Die Fotos liegen nur in der Cloud – ohne Netz steht hier nichts.
// Datenbank und Speicher: supabase/migrations/andenken_migration.sql.

import { icon } from './Icon.js';
import { showToast, runWithFeedback } from './Toast.js';
import { store } from '../store/store.js';
import { escapeHTML } from '../utils.js';
import { fotoVorbereiten } from '../bild.js';
import { simulation } from '../simulation.js';

export const HOECHSTENS_JE_ABEND = 6;

// Höchstens so viele Fotos je Kalenderjahr (seit 18.11.2026), außer für
// "Patreon"-Nutzer (supabase/migrations/fotogrenze_migration.sql). Wer die
// Ausnahme hat, sieht von der Grenze nichts – auch nicht, dass es sie gibt.
// Die Datenbank setzt die Grenze durch; die App zeigt sie nur an.
export const IM_JAHR = 10;
// Ab so wenigen freien Plätzen steht ein Hinweis da, vorher nicht.
const HINWEIS_AB = 3;

/** Wie viele Fotos jetzt noch gehen: je Abend und im Jahr (null = keine Jahresgrenze). */
export function freiePlaetze(amAbend, freiImJahr) {
    const abend = Math.max(0, HOECHSTENS_JE_ABEND - amAbend);
    return freiImJahr == null ? abend : Math.min(abend, Math.max(0, freiImJahr));
}

/** Die Hinweiszeile zur Jahresgrenze, oder '' solange noch genug frei ist. */
export function grenzeHinweis(freiImJahr, jahr = new Date().getFullYear()) {
    if (freiImJahr == null || freiImJahr > HINWEIS_AB) return '';
    if (freiImJahr <= 0) return `Für ${jahr} sind alle ${IM_JAHR} Fotos vergeben.`;
    return `Noch ${freiImJahr} ${freiImJahr === 1 ? 'Foto' : 'Fotos'} in ${jahr}.`;
}

/** Mehr gewählt, als Platz ist: sagen, welche Grenze greift. */
function zuVieleMeldung(amAbend, freiImJahr) {
    const jahrGreift = freiImJahr != null && freiImJahr < HOECHSTENS_JE_ABEND - amAbend;
    return jahrGreift
        ? `In ${new Date().getFullYear()} ${freiImJahr === 1 ? 'geht noch ein Foto' : `gehen noch ${freiImJahr} Fotos`}`
        : `Höchstens ${HOECHSTENS_JE_ABEND} Fotos je Abend`;
}

const hinweisHTML = frei => {
    const text = grenzeHinweis(frei);
    return text ? `<p class="andenken__grenze">${text}</p>` : '';
};
// Im Feed höchstens so viele Kacheln; die übrigen zählt ein "+2" auf der letzten.
const IM_FEED = 3;

const FREUNDE = 'Für Freunde sichtbar';
const PRIVAT = 'Privat – nur du';

/** Das Schalter-Innere: Zeichen und, wo Platz ist, Wort. */
const sichtZeichen = f => icon(f.oeffentlich ? 'users' : 'lock');

// Ein einzelnes Foto behält ungefähr sein Format – ein hochkant
// fotografiertes Programmheft soll nicht zum Querstreifen werden.
function einzelFormat(foto) {
    const verhaeltnis = foto.breite && foto.hoehe ? foto.breite / foto.hoehe : 4 / 3;
    return Math.min(16 / 9, Math.max(4 / 5, verhaeltnis)).toFixed(3);
}

/**
 * Das Mosaik. `feed`: höchstens IM_FEED Kacheln, alle als Vorschau.
 * Sonst bekommt eine Kachel über die volle Breite das Foto selbst – die
 * Vorschau wäre dort auf scharfen Bildschirmen zu weich.
 */
function mosaikHTML(fotos, { eigen = false, feed = false } = {}) {
    const n = fotos.length;
    const gezeigt = feed ? fotos.slice(0, IM_FEED) : fotos;
    const breit = !feed && (n === 1 || n === 4);
    const format = !feed && n === 1 ? ` style="aspect-ratio: ${einzelFormat(fotos[0])}"` : '';
    return `
      <div class="andenken__mosaik andenken__mosaik--${gezeigt.length}${feed ? ' andenken__mosaik--feed' : ''}"${format}>
        ${gezeigt.map((f, i) => `
          <figure class="andenken__foto" data-id="${escapeHTML(f.id)}">
            <button type="button" class="andenken__oeffnen" aria-label="Foto ${i + 1} von ${n} vergrößern">
              <img src="${escapeHTML((i === 0 && breit ? f.url : f.vorschauUrl) || f.url || '')}" alt="" loading="lazy">
            </button>
            ${eigen && f.oeffentlich ? `<span class="andenken__marke" title="${FREUNDE}">${icon('users')}</span>` : ''}
            ${feed && i === gezeigt.length - 1 && n > gezeigt.length ? `<span class="andenken__mehr">+${n - gezeigt.length}</span>` : ''}
          </figure>`).join('')}
      </div>`;
}

/**
 * Die Vergrößerung. `holen` liefert die aktuelle Liste (sie kann beim
 * Löschen schrumpfen); `aktionen` gibt es nur beim eigenen Abend:
 * umschalten(foto) und loeschen(foto) – letzteres liefert, ob es geklappt hat.
 */
function grossAnsicht(holen, start, aktionen = null) {
    let nr = start;
    let startX = null;
    let gewischt = false;
    const modal = document.createElement('div');
    modal.className = 'modal modal--active andenken-gross';
    modal.innerHTML = `
      <div class="modal__overlay"></div>
      <div class="andenken-gross__rahmen" role="dialog" aria-label="Foto"></div>`;
    const rahmen = modal.querySelector('.andenken-gross__rahmen');

    function zeigen() {
        const fotos = holen();
        const f = fotos[nr];
        rahmen.innerHTML = `
          <img src="${escapeHTML(f.url || f.vorschauUrl || '')}" alt="" draggable="false">
          ${aktionen || fotos.length > 1 ? `
          <div class="andenken-gross__leiste">
            ${fotos.length > 1 ? `<span class="andenken-gross__zahl">${nr + 1} / ${fotos.length}</span>` : ''}
            ${aktionen ? `
            <button type="button" class="andenken-gross__knopf andenken-gross__sicht${f.oeffentlich ? ' andenken-gross__sicht--an' : ''}"
              aria-pressed="${f.oeffentlich}" title="${f.oeffentlich ? FREUNDE : PRIVAT}">${sichtZeichen(f)}${f.oeffentlich ? 'Freunde' : 'Privat'}</button>
            <button type="button" class="andenken-gross__knopf andenken-gross__weg">${icon('trash')}Löschen</button>` : ''}
          </div>` : ''}`;
    }
    const blaettern = (schritt) => {
        const n = holen().length;
        if (n < 2) return;
        nr = (nr + schritt + n) % n;
        zeigen();
    };
    const schliessen = () => {
        modal.remove();
        document.removeEventListener('keydown', taste);
    };
    function taste(e) {
        if (e.key === 'Escape') schliessen();
        else if (e.key === 'ArrowRight') blaettern(1);
        else if (e.key === 'ArrowLeft') blaettern(-1);
    }
    document.addEventListener('keydown', taste);

    // Wischen blättert; der Klick, den die Maus danach noch meldet,
    // schließt dann nicht. Ein Finger meldet nach dem Wischen oft gar
    // keinen Klick – deshalb setzt jedes neue Antippen die Sperre zurück.
    rahmen.addEventListener('pointerdown', (e) => {
        startX = e.clientX;
        gewischt = false;
    });
    rahmen.addEventListener('pointerup', (e) => {
        if (startX === null) return;
        const weg = e.clientX - startX;
        startX = null;
        if (Math.abs(weg) < 40) return;
        gewischt = true;
        blaettern(weg < 0 ? 1 : -1);
    });

    modal.addEventListener('click', async (e) => {
        if (gewischt) {
            gewischt = false;
            return;
        }
        const knopf = e.target.closest('.andenken-gross__knopf');
        if (!knopf) {
            if (!e.target.closest('.andenken-gross__leiste')) schliessen();
            return;
        }
        if (knopf.disabled || !aktionen) return;
        const f = holen()[nr];
        if (knopf.classList.contains('andenken-gross__sicht')) {
            knopf.disabled = true;
            await aktionen.umschalten(f);
            zeigen();
            return;
        }
        if (!window.confirm('Foto löschen?')) return;
        knopf.disabled = true;
        if (await aktionen.loeschen(f)) {
            const rest = holen().length;
            if (!rest) return schliessen();
            nr = Math.min(nr, rest - 1);
        }
        zeigen();
    });

    zeigen();
    document.body.appendChild(modal);
}

export function andenkenBereich(visit) {
    const bereich = document.createElement('section');
    bereich.className = 'andenken';
    bereich.hidden = true;

    // Eigen und schon in der Cloud: ein Abend, der noch auf die Übertragung
    // wartet, hat dort noch keine Zeile, an die ein Foto hängen könnte.
    const eigen = !!store.isCloud && (store.getVisitsByUser('user-me') || [])
        .some(v => String(v.id) === String(visit.id) && !v.ausstehend);
    // In der Simulation (src/simulation.js) sieht der Admin die Fotos wie
    // der Nutzer, samt Freunde-Marke – aber ohne Hochladen, Freigeben und
    // Löschen, und ohne Jahresgrenze: die zählte seine eigenen Fotos.
    const bearbeiten = eigen && !simulation();
    let fotos = [];
    let laedt = false;
    let frei = null;   // im Jahr, null = keine Grenze

    function zeichnen() {
        const platz = freiePlaetze(fotos.length, frei);
        bereich.hidden = !bearbeiten && !fotos.length;
        bereich.innerHTML = `
          <div class="andenken__kopf">
            <h2 class="andenken__titel">${icon('camera')}Momentaufnahmen</h2>
            ${bearbeiten && platz > 0 ? `
            <label class="btn btn--sm btn--outline andenken__neu${laedt ? ' andenken__neu--laedt' : ''}">
              <input type="file" accept="image/*" multiple${laedt ? ' disabled' : ''}>
              ${laedt ? 'Lädt …' : `${icon('plus')}Foto`}
            </label>` : ''}
          </div>
          ${bearbeiten && fotos.length < HOECHSTENS_JE_ABEND ? hinweisHTML(frei) : ''}
          ${fotos.length ? mosaikHTML(fotos, { eigen }) : ''}`;
    }

    const kontingent = async () => {
        frei = await store.andenkenKontingent();
        zeichnen();
    };

    const aktionen = bearbeiten ? {
        async umschalten(f) {
            const neu = !f.oeffentlich;
            if (await runWithFeedback(() => store.andenkenSichtbarkeit(f.id, neu), { failure: 'Sichtbarkeit ließ sich nicht ändern' })) {
                f.oeffentlich = neu;
                showToast(neu ? FREUNDE : 'Privat – nur für dich');
            }
            zeichnen();
        },
        async loeschen(f) {
            const ok = await runWithFeedback(() => store.andenkenLoeschen(f), { failure: 'Foto ließ sich nicht löschen' });
            if (ok) fotos = fotos.filter(x => x.id !== f.id);
            zeichnen();
            // Ein Foto aus diesem Jahr macht wieder Platz.
            if (ok) kontingent();
            return ok;
        },
    } : null;

    bereich.addEventListener('click', (e) => {
        const oeffnen = e.target.closest('.andenken__oeffnen');
        if (!oeffnen) return;
        const nr = fotos.findIndex(f => f.id === oeffnen.closest('.andenken__foto')?.dataset.id);
        if (nr >= 0) grossAnsicht(() => fotos, nr, aktionen);
    });

    bereich.addEventListener('change', async (e) => {
        const feld = e.target.closest('.andenken__neu input');
        if (!feld || !feld.files?.length) return;
        const platz = freiePlaetze(fotos.length, frei);
        const dateien = [...feld.files].slice(0, platz);
        if (feld.files.length > platz) showToast(zuVieleMeldung(fotos.length, frei));
        laedt = true;
        zeichnen();
        for (const datei of dateien) {
            const ok = await runWithFeedback(async () => {
                const foto = await store.andenkenHinzufuegen(visit.id, await fotoVorbereiten(datei));
                fotos = [...fotos, foto];
            }, { failure: 'Foto ließ sich nicht hochladen' });
            if (!ok) break;
        }
        laedt = false;
        await kontingent();
    });

    if (bearbeiten) {
        zeichnen();
        kontingent();
    }
    store.getAndenken(visit.id).then((geladen) => {
        fotos = geladen;
        zeichnen();
    }, (e) => console.warn('[Andenken] laden', e));

    return bereich;
}

/**
 * Die freigegebenen Fotos eines Abends in seiner Karte in einer Liste.
 * Antippen vergrößert und blättert durch alle.
 */
export function andenkenImFeed(fotos) {
    const el = document.createElement('div');
    el.className = 'andenken andenken--feed';
    el.innerHTML = mosaikHTML(fotos, { feed: true });
    el.addEventListener('click', (e) => {
        const oeffnen = e.target.closest('.andenken__oeffnen');
        if (!oeffnen) return;
        const nr = fotos.findIndex(f => f.id === oeffnen.closest('.andenken__foto')?.dataset.id);
        if (nr >= 0) grossAnsicht(() => fotos, nr);
    });
    return el;
}

/**
 * Hängt an die Karten einer Liste – Feed, Werk-, Haus- und Profilseite – die
 * freigegebenen Fotos ihres Abends, mit einer Abfrage für alle. Die Karten
 * stehen schon da; die Fotos rücken nach. Neben oder unter den Text, das
 * regelt style.css. Scheitert das Laden, bleibt es eben ohne Fotos.
 * @param {Array<{karte: HTMLElement, visit: object}>} paare
 */
export async function fotosAnKarten(paare) {
    if (!paare.length) return;
    let nachAbend;
    try {
        nachAbend = await store.getFreigegebeneAndenken(paare.map(p => p.visit.id));
    } catch (e) {
        console.warn('[Andenken] Fotos für Karten laden', e);
        return;
    }
    for (const { karte, visit } of paare) {
        const fotos = nachAbend.get(String(visit.id));
        const koerper = karte.querySelector('.review-card__koerper');
        if (fotos?.length && koerper) koerper.appendChild(andenkenImFeed(fotos));
    }
}

/**
 * Fotos schon beim Loggen wählen (src/pages/LogVisit.js). Hochgeladen wird
 * erst nach dem Speichern: ein Foto hängt an einem Abend, und den gibt es
 * vorher nicht. Vorbereitet (verkleinert, ohne Metadaten) wird gleich bei
 * der Auswahl, damit das Speichern nicht darauf warten muss.
 *
 * @returns {{element: HTMLElement, fotos: () => Array<{blob: Blob, vorschau: Blob, breite: number, hoehe: number, oeffentlich: boolean}>}}
 */
export function andenkenAuswahl() {
    const feld = document.createElement('div');
    feld.className = 'form-group andenken andenken--auswahl';
    let fotos = [];   // { blob, vorschau, breite, hoehe, oeffentlich, anzeige }
    let laedt = false;
    let frei = null;  // im Jahr, null = keine Grenze
    // Die gewählten Fotos sind noch nicht hochgeladen, zählen fürs Jahr aber schon.
    const restImJahr = () => (frei == null ? null : frei - fotos.length);

    function zeichnen() {
        const platz = freiePlaetze(fotos.length, restImJahr());
        feld.innerHTML = `
          <span class="form-label">${icon('camera', { className: 'icon--meta' })}Momentaufnahmen<span class="form-collapse__optional">(optional)</span></span>
          <div class="andenken__raster">
            ${fotos.map((f, i) => `
              <figure class="andenken__foto" data-i="${i}">
                <img src="${f.anzeige}" alt="">
                <button type="button" class="andenken__sicht${f.oeffentlich ? ' andenken__sicht--an' : ''}" aria-pressed="${f.oeffentlich}"
                  title="${f.oeffentlich ? FREUNDE : PRIVAT}">${sichtZeichen(f)}</button>
                <button type="button" class="andenken__weg" aria-label="Foto entfernen" title="Foto entfernen">✕</button>
              </figure>`).join('')}
            ${platz > 0 ? `
            <label class="andenken__neu${laedt ? ' andenken__neu--laedt' : ''}">
              <input type="file" accept="image/*" multiple${laedt ? ' disabled' : ''}>
              <span>${laedt ? 'Bereitet vor …' : `${icon('plus')}Foto`}</span>
            </label>` : ''}
          </div>
          ${hinweisHTML(restImJahr())}`;
    }

    const fotoZu = knopf => fotos[Number(knopf.closest('.andenken__foto')?.dataset.i)];

    feld.addEventListener('click', (e) => {
        const sicht = e.target.closest('.andenken__sicht');
        if (sicht) {
            const foto = fotoZu(sicht);
            if (foto) foto.oeffentlich = !foto.oeffentlich;
            zeichnen();
            return;
        }
        const weg = e.target.closest('.andenken__weg');
        if (weg) {
            const foto = fotoZu(weg);
            if (!foto) return;
            URL.revokeObjectURL(foto.anzeige);
            fotos = fotos.filter(f => f !== foto);
            zeichnen();
        }
    });

    feld.addEventListener('change', async (e) => {
        const eingabe = e.target.closest('.andenken__neu input');
        if (!eingabe || !eingabe.files?.length) return;
        const platz = freiePlaetze(fotos.length, restImJahr());
        const dateien = [...eingabe.files].slice(0, platz);
        if (eingabe.files.length > platz) showToast(zuVieleMeldung(fotos.length, restImJahr()));
        laedt = true;
        zeichnen();
        for (const datei of dateien) {
            await runWithFeedback(async () => {
                const foto = await fotoVorbereiten(datei);
                fotos = [...fotos, { ...foto, oeffentlich: false, anzeige: URL.createObjectURL(foto.vorschau || foto.blob) }];
            }, { failure: 'Foto ließ sich nicht öffnen' });
        }
        laedt = false;
        zeichnen();
    });

    zeichnen();
    store.andenkenKontingent().then((f) => { frei = f; zeichnen(); });
    return {
        element: feld,
        fotos: () => fotos.map(({ blob, vorschau, breite, hoehe, oeffentlich }) => ({ blob, vorschau, breite, hoehe, oeffentlich })),
    };
}
