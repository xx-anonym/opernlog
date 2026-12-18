// Der dritte Knopf in den Abend-Zeilen von "Demnächst hier" (Seite eines
// Hauses) und "In der Nähe", neben Vormerken und Kalender, und im Fenster
// "Termine" (KalenderWahl.js) neben Vormerken (seit 2.12.2026, Jonas' Wunsch): klappt unter der Zeile auf, wer an diesem Abend dirigiert,
// inszeniert hat und singt – so wie das Haus es angibt (daten/besetzung/).
//
// Die Datei eines Hauses kommt erst nach dem Zeichnen an. Deshalb steht der
// Knopf zunächst versteckt in der Zeile, und besetzungZeichenZeigen() blendet
// ihn ein, sobald die Datei da ist – nur bei Abenden, für die sie etwas sagt.

import { icon } from './Icon.js';
import { escapeHTML, sitzungsMenge } from '../utils.js';
import { HAEUSER_MIT_BESETZUNG, ladeHausBesetzung, bekannterAbend } from '../data/hausBesetzung.js';
import { personAdresse } from '../data/besetzung.js';

/** Der Knopf für eine Abend-Zeile, oder '' bei Häusern ohne Besetzungsdaten. */
export function besetzungZeichen(werk, haus, datum) {
    if (!HAEUSER_MIT_BESETZUNG.includes(haus.id)) return '';
    const da = !!bekannterAbend(haus.id, werk.id, datum);
    return `<button type="button" class="naehe-abend__besetzung"${da ? '' : ' hidden'}
      data-werk="${escapeHTML(werk.id)}" data-haus="${escapeHTML(haus.id)}" data-datum="${datum}" aria-expanded="false"
      title="Besetzung" aria-label="${escapeHTML(`Besetzung: ${werk.title}, ${haus.name}`)}">${icon('users')}</button>`;
}

/**
 * Lädt die Dateien der Häuser in diesem Bereich und blendet die Knöpfe der
 * Abende ein, für die das Haus etwas angibt. Knöpfe ohne Angaben fallen weg.
 */
export function besetzungZeichenZeigen(bereich, { laden = ladeHausBesetzung } = {}) {
    // Schon sichtbare Knöpfe (Datei war geladen): offene Tafeln gleich wieder auf.
    for (const k of bereich.querySelectorAll('.naehe-abend__besetzung:not([hidden])')) {
        if (offeneTafeln.has(tafelSchluessel(k))) tafelOeffnen(k);
    }
    const knoepfe = [...bereich.querySelectorAll('.naehe-abend__besetzung[hidden]')];
    for (const hausId of new Set(knoepfe.map(k => k.dataset.haus))) {
        laden(hausId).then(() => {
            for (const k of knoepfe.filter(k => k.dataset.haus === hausId && k.isConnected)) {
                if (!bekannterAbend(hausId, k.dataset.werk, k.dataset.datum)) { k.remove(); continue; }
                k.hidden = false;
                if (offeneTafeln.has(tafelSchluessel(k))) tafelOeffnen(k);
            }
        });
    }
}

/** Was unter der Zeile aufklappt: Dirigat, Regie, dann Rolle und Name. */
export function besetzungTafel(abend) {
    const person = (name) => `<a href="${escapeHTML(personAdresse(name))}">${escapeHTML(name)}</a>`;
    const leitung = [
        abend.dirigent ? `<div><dt>Dirigat</dt><dd>${String(abend.dirigent).split(/\s*,\s*/).map(person).join(', ')}</dd></div>` : '',
        abend.regie ? `<div><dt>Regie</dt><dd>${String(abend.regie).split(/\s*,\s*/).map(person).join(', ')}</dd></div>` : '',
    ].join('');
    // Eine Liste, damit Leitung und Rollen dieselbe Spalte teilen; die erste
    // Rolle bekommt etwas Abstand.
    const rollen = (abend.besetzung || []).filter(b => b?.name)
        .map((b, i) => `<div${i === 0 && leitung ? ' class="abend-besetzung__erste"' : ''}><dt>${escapeHTML(b.rolle || '')}</dt><dd>${person(b.name)}</dd></div>`).join('');
    return `<dl>${leitung}${rollen}</dl>
      <p class="abend-besetzung__quelle">Laut Haus, Änderungen möglich.</p>`;
}

// Aufgeklappte Tafeln merken: Wer einen Namen antippt und zurückkommt, findet
// die Seite neu gezeichnet – die Tafel soll dann offen bleiben, wie die
// Besetzung im Tagebuch (ReviewCard.js, #33). Gilt für diese Sitzung.
const offeneTafeln = sitzungsMenge('opernlog:offeneTafeln');
const tafelSchluessel = (knopf) => `${knopf.dataset.haus}|${knopf.dataset.werk}|${knopf.dataset.datum}`;
const offeneTafel = (zeile) => (zeile?.nextElementSibling?.classList.contains('abend-besetzung') ? zeile.nextElementSibling : null);

function tafelOeffnen(knopf) {
    const zeile = knopf.closest('.naehe-abend, .kalender-wahl__zeile');
    if (!zeile || offeneTafel(zeile)) return;
    const abend = bekannterAbend(knopf.dataset.haus, knopf.dataset.werk, knopf.dataset.datum);
    if (!abend) return;
    const tafel = document.createElement('div');
    tafel.className = 'abend-besetzung';
    tafel.innerHTML = besetzungTafel(abend);
    zeile.after(tafel);
    knopf.setAttribute('aria-expanded', 'true');
}

/** Klick auf den Knopf: Tafel unter der Zeile auf- oder zuklappen. true, wenn es dieser Knopf war. */
export function besetzungUmschalten(knopf) {
    if (!knopf?.classList.contains('naehe-abend__besetzung')) return false;
    const offen = offeneTafel(knopf.closest('.naehe-abend, .kalender-wahl__zeile'));
    if (offen) {
        offen.remove();
        knopf.setAttribute('aria-expanded', 'false');
        offeneTafeln.delete(tafelSchluessel(knopf));
        return true;
    }
    tafelOeffnen(knopf);
    if (knopf.getAttribute('aria-expanded') === 'true') offeneTafeln.add(tafelSchluessel(knopf));
    return true;
}
