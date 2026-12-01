// Personen (#/personen, seit 1.12.2026): Sängerinnen, Sänger, Dirigenten und
// Regie an einem Ort.
//
// Oben die Suche, darunter drei Abschnitte:
//   - "Deine Stimmen": wen man am häufigsten erlebt hat (eigenes Tagebuch)
//   - "Demnächst wieder zu hören": wer davon bald wieder auftritt
//   - "Gerade viel auf der Bühne": wer in den nächsten 30 Tagen die meisten
//     Abende hat – damit die Seite auch ohne eigene Abende etwas zeigt
// Die Termine kommen aus person/personen.json (src/data/personenIndex.js).
// Jeder Name führt auf seine Personenseite (#/person/…). Abschnitte ohne
// Inhalt bleiben weg.

import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { escapeHTML } from '../utils.js';
import { zurueckLink } from '../components/ZurueckLink.js';
import { operas } from '../data/operas.js';
import { operaHouses } from '../data/operaHouses.js';
import { personen, personAdresse } from '../data/besetzung.js';
import { heuteIso, terminKurz } from '../data/spielplanAbfrage.js';
import { ladePersonenIndex, deineStimmen, wiederZuHoeren, vielAufDerBuehne, personSuchen, kommendeAbende } from '../data/personenIndex.js';
import { initialen } from './PersonDetail.js';

const werkTitel = (id) => operas.find(o => o.id === id)?.title || id;
const hausName = (id) => operaHouses.find(h => h.id === id)?.name || id;
const mal = (n) => `${n} ${n === 1 ? 'Abend' : 'Abende'}`;

/** Eine Zeile: Kreis mit Initialen, Name, darunter eine Angabe. */
function zeile(name, unter) {
    return `
      <a class="personen-zeile" href="${escapeHTML(personAdresse(name))}">
        <span class="personen-kreis" aria-hidden="true">${escapeHTML(initialen(name))}</span>
        <span class="personen-zeile__text">
          <span class="personen-zeile__name">${escapeHTML(name)}</span>
          ${unter ? `<span class="personen-zeile__unter">${escapeHTML(unter)}</span>` : ''}
        </span>
      </a>`;
}

/** "Tosca · Semperoper · 12. Jan" */
const abendText = (a, heute) => [werkTitel(a.werk), hausName(a.haus), terminKurz(a.datum, heute)].join(' · ');

function abschnitt(id, titel, inhalt) {
    return inhalt ? `
      <section class="personen-abschnitt" id="${id}">
        <h2 class="personen-abschnitt__titel">${titel}</h2>
        ${inhalt}
      </section>` : '';
}

export function PersonenPage() {
    const page = document.createElement('div');
    page.className = 'page page--personen';
    const heute = heuteIso();
    const eigene = personen(store.getVisitsByUser('user-me'));
    let index = null;

    page.innerHTML = `
      ${zurueckLink('#/')}
      <div class="page-header">
        <h1 class="page-header__title">${icon('users')}Personen</h1>
        <p class="page-header__subtitle">Sängerinnen, Sänger, Dirigat und Regie – aus deinen Abenden und den Besetzungen der Häuser</p>
      </div>
      <search class="personen-suche">
        <label class="personen-suche__label" for="personenSuche">Person suchen</label>
        <input type="search" class="input personen-suche__feld" id="personenSuche" placeholder="Name, z. B. Anna Netrebko"
          autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" />
      </search>
      <div class="personen-treffer" id="personenTreffer" aria-live="polite" hidden></div>
      <div id="personenAbschnitte"></div>`;

    const feld = page.querySelector('#personenSuche');
    const treffer = page.querySelector('#personenTreffer');
    const abschnitte = page.querySelector('#personenAbschnitte');

    function abschnitteZeichnen() {
        const stimmen = deineStimmen(eigene);
        const wieder = index ? wiederZuHoeren(index, eigene, heute) : [];
        const viel = index ? vielAufDerBuehne(index, heute) : [];
        abschnitte.innerHTML = [
            abschnitt('deineStimmen', 'Deine Stimmen', stimmen.length ? `
              <div class="personen-reihe">
                ${stimmen.map(s => `
                  <a class="personen-karte" href="${escapeHTML(personAdresse(s.name))}">
                    <span class="personen-kreis personen-kreis--gross" aria-hidden="true">${escapeHTML(initialen(s.name))}</span>
                    <span class="personen-karte__name">${escapeHTML(s.name)}</span>
                    <span class="personen-karte__unter">${mal(s.abende)}</span>
                  </a>`).join('')}
              </div>` : ''),
            abschnitt('wiederZuHoeren', 'Demnächst wieder zu hören', wieder.length
                ? wieder.map(w => zeile(w.name, abendText(w.naechster, heute) + (w.weitere ? ` · und ${w.weitere} weitere` : ''))).join('')
                : ''),
            abschnitt('vielAufDerBuehne', 'Gerade viel auf der Bühne', viel.length
                ? viel.map(v => zeile(v.person.name, `${mal(v.abende)} in 30 Tagen · ${v.haeuser.length > 1 ? `diese Spielzeit an ${v.haeuser.length} Häusern: ` : ''}${v.haeuser.map(hausName).join(', ')}`)).join('')
                : ''),
        ].join('') || `<p class="personen-leer">Noch keine Besetzungen geladen.</p>`;
    }

    function suchen() {
        const q = feld.value.trim();
        abschnitte.hidden = !!q;
        treffer.hidden = !q;
        if (!q) { treffer.innerHTML = ''; return; }
        const liste = personSuchen(q, { index, eigene });
        treffer.innerHTML = liste.length
            ? liste.map(t => {
                const naechster = kommendeAbende(t.imIndex, heute)[0];
                const unter = [t.mitDir ? `${mal(t.mitDir)} mit dir` : '', naechster ? `als Nächstes: ${abendText(naechster, heute)}` : ''].filter(Boolean).join(' · ');
                return zeile(t.name, unter);
            }).join('')
            : `<p class="personen-leer">Niemand gefunden für „${escapeHTML(q)}“.</p>`;
    }

    feld.addEventListener('input', suchen);
    // Erst zeichnen, wenn die Termine da sind – sonst wüchse die Seite nach
    // dem Öffnen um zwei Abschnitte (wie die Einstellungen bis 1.12.2026).
    // Spätestens nach gut einer Sekunde mit dem, was da ist.
    const termine = ladePersonenIndex();
    Promise.race([termine, new Promise(r => setTimeout(r, 1200))]).then(i => {
        if (i) index = i;
        abschnitteZeichnen();
    });
    termine.then(i => {
        if (!i || index || !page.isConnected) return;
        index = i;
        abschnitteZeichnen();
        if (feld.value.trim()) suchen();
    });

    return page;
}
