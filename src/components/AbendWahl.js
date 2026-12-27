// Auswahl eigener Abende für eine Liste: Suchfeld, Treffer, "Alle
// hinzufügen". Gebraucht beim Anlegen einer Liste (pages/Lists.js) und beim
// Ergänzen einer bestehenden (pages/ListDetail.js).
//
// Zur Auswahl stehen die eigenen Abende, geloggte und vorgemerkte
// (data/abendListe.js). Gesucht wird über alles, was zu einem Abend bekannt
// ist; "Kosky 2026" findet die Kosky-Abende des Jahres, und ein Knopf nimmt
// alle Treffer auf einmal – darum geht es bei solchen Listen meistens.
//
// Regie und Dirigat vorgemerkter Abende stehen nur in den Angaben der Häuser.
// Die werden nachgeladen; sind sie da, sucht die Auswahl noch einmal.

import { store } from '../store/store.js';
import { escapeHTML, datumKurz, heuteIso, leerbar, sterneText } from '../utils.js';
import { alsSuchfeld } from '../formular.js';
import { eigeneAbende, abendPasst } from '../data/abendListe.js';
import { ladeHausBesetzung, bekannterAbend } from '../data/hausBesetzung.js';

const SICHTBAR = 8;

/** Die eigenen Abende, mit dem, was die Häuser schon verraten haben. */
export function meineAbende({ heute = heuteIso() } = {}) {
    return eigeneAbende({
        besuche: store.getAllVisits(),
        plaene: store.getGeplant(),
        heute,
        hausAngaben: bekannterAbend,
    });
}

/** Lädt die Angaben der Häuser, an denen man Abende hat. Fehler zählen nicht. */
export async function hausAngabenLaden(abende) {
    const haeuser = [...new Set(abende.map(a => a.houseId))];
    await Promise.all(haeuser.map(h => ladeHausBesetzung(h).catch(() => null)));
}

/** Eine Zeile zu einem Abend: Haus, Datum, Regie – und ob er gesehen ist. */
export function abendUnterzeile(a) {
    const teile = [a.haus?.name, datumKurz(a.datum)];
    if (a.regie) teile.push(`Regie: ${a.regie}`);
    return teile.filter(Boolean).join(' · ');
}

export function abendStatusText(a) {
    if (a.status === 'gesehen') return a.besuch?.rating ? `gesehen ${sterneText(a.besuch.rating)}` : 'gesehen';
    if (a.status === 'kommt') return 'vorgemerkt';
    return '';
}

/**
 * @param {object}   o
 * @param {(k: string) => boolean} o.istGewaehlt  steht der Abend schon drin?
 * @param {(keys: string[]) => void} o.waehlen   nimmt Abende auf
 * @returns {HTMLElement}
 */
export function abendWahl({ istGewaehlt, waehlen }) {
    const el = document.createElement('div');
    el.className = 'abend-wahl';
    el.innerHTML = `
      <input type="search" class="input" id="abendSuche" placeholder="Werk, Haus, Regie, Jahr …" autocomplete="off" />
      <div class="abend-wahl__kopf">
        <span class="abend-wahl__zahl" id="abendTrefferZahl"></span>
        <button type="button" class="btn btn--outline btn--sm" id="abendAlleBtn" hidden></button>
      </div>
      <div class="abend-wahl__liste" id="abendTreffer"></div>
    `;

    const suche = el.querySelector('#abendSuche');
    leerbar(suche);
    alsSuchfeld(suche);
    const liste = el.querySelector('#abendTreffer');
    const zahl = el.querySelector('#abendTrefferZahl');
    const alle = el.querySelector('#abendAlleBtn');

    let abende = meineAbende();

    function zeichnen() {
        const passend = abende.filter(a => abendPasst(a, suche.value));
        const offen = passend.filter(a => !istGewaehlt(a.schluessel));
        liste.innerHTML = '';

        if (!abende.length) {
            zahl.textContent = '';
            liste.innerHTML = '<p class="text-muted abend-wahl__leer">Noch keine Abende. Logge einen Abend oder merke dir einen im Spielplan vor – dann lässt er sich hier aufnehmen.</p>';
            alle.hidden = true;
            return;
        }

        zahl.textContent = offen.length === 1 ? '1 Abend' : `${offen.length} Abende`;
        alle.hidden = offen.length < 2;
        alle.textContent = `Alle ${offen.length} hinzufügen`;

        offen.slice(0, SICHTBAR).forEach(a => {
            const zeile = document.createElement('button');
            zeile.type = 'button';
            zeile.className = 'abend-wahl__zeile';
            zeile.dataset.schluessel = a.schluessel;
            const status = abendStatusText(a);
            zeile.innerHTML = `
              <span class="abend-wahl__haupt">
                <span class="abend-wahl__titel">${escapeHTML(a.opera.title)}</span>
                <span class="abend-wahl__unter">${escapeHTML(abendUnterzeile(a))}</span>
              </span>
              ${status ? `<span class="abend-wahl__status">${escapeHTML(status)}</span>` : ''}
              <span class="abend-wahl__plus" aria-hidden="true">+</span>
            `;
            zeile.addEventListener('click', () => { waehlen([a.schluessel]); zeichnen(); });
            liste.appendChild(zeile);
        });
        if (offen.length > SICHTBAR) {
            liste.insertAdjacentHTML('beforeend',
                `<p class="text-muted abend-wahl__mehr">… und ${offen.length - SICHTBAR} weitere. Genauer suchen oder alle hinzufügen.</p>`);
        }
        if (!offen.length) {
            const text = !passend.length ? 'Kein Abend passt.'
                : suche.value.trim() ? 'Alle passenden Abende stehen schon in der Liste.'
                    : 'Alle Abende stehen schon in der Liste.';
            liste.innerHTML = `<p class="text-muted abend-wahl__leer">${text}</p>`;
        }

        alle.onclick = () => { waehlen(offen.map(a => a.schluessel)); zeichnen(); };
    }

    suche.addEventListener('input', zeichnen);
    zeichnen();

    // Regie vorgemerkter Abende kommt von den Häusern – nachladen und neu suchen.
    hausAngabenLaden(abende).then(() => {
        if (!el.isConnected && !el.parentNode) return;
        abende = meineAbende();
        zeichnen();
    });

    /** Von außen: nach Änderungen an der Auswahl neu zeichnen. */
    el.neuZeichnen = zeichnen;
    return el;
}
