// Personen (#/personen, seit 1.12.2026): Sängerinnen, Sänger, Dirigenten und
// Regie an einem Ort.
//
// Oben die Suche, darunter vier Abschnitte:
//   - "Du folgst": wem man folgt (seit 4.12.2026, src/data/folgen.js), mit
//     dem nächsten Abend
//   - "Deine Stimmen": wen man am häufigsten erlebt hat (eigenes Tagebuch)
//   - "Demnächst wieder zu hören": wer davon bald wieder auftritt; wem man
//     folgt, steht schon oben und nicht noch einmal
//   - "Gerade viel auf der Bühne": wer in den nächsten 30 Tagen die meisten
//     Abende hat – damit die Seite auch ohne eigene Abende etwas zeigt
// Die Termine kommen aus person/personen.json (src/data/personenIndex.js).
// Jeder Name führt auf seine Personenseite (#/person/…). Abschnitte ohne
// Inhalt bleiben weg.

import { store } from '../store/store.js';
import { icon } from '../components/Icon.js';
import { escapeHTML } from '../utils.js';
import { zurueckLink, verlaufStand } from '../components/ZurueckLink.js';
import { operas } from '../data/operas.js';
import { operaHouses } from '../data/operaHouses.js';
import { personen, personAdresse } from '../data/besetzung.js';
import { heuteIso, terminKurz } from '../data/spielplanAbfrage.js';
import { ladePersonenIndex, deineStimmen, wiederZuHoeren, vielAufDerBuehne, personSuchen, kommendeAbende, lockererSchluessel, PERSONEN_ROLLEN } from '../data/personenIndex.js';
import { initialen } from './PersonDetail.js';
import { gefolgteMitTerminen } from '../data/folgen.js';

const werkTitel = (id) => operas.find(o => o.id === id)?.title || id;
const hausName = (id) => operaHouses.find(h => h.id === id)?.name || id;
const mal = (n) => `${n} ${n === 1 ? 'Abend' : 'Abende'}`;
const ROLLEN = [
    { id: PERSONEN_ROLLEN.GESANG, text: 'Gesang' },
    { id: PERSONEN_ROLLEN.DIRIGAT, text: 'Dirigat' },
    { id: PERSONEN_ROLLEN.REGIE, text: 'Regie' },
];
const ROLLEN_SPEICHER = 'personen_rollen';
const ROLLEN_IDS = new Set(ROLLEN.map(rolle => rolle.id));

/** Die Auswahl bleibt beim Blick auf eine Person und bei Zurück erhalten. */
function rollenLaden() {
    try {
        const rollen = JSON.parse(sessionStorage.getItem(ROLLEN_SPEICHER) || '[]');
        return new Set(Array.isArray(rollen) ? rollen.filter(rolle => ROLLEN_IDS.has(rolle)) : []);
    } catch {
        return new Set();
    }
}

function rollenSichern(rollen) {
    try { sessionStorage.setItem(ROLLEN_SPEICHER, JSON.stringify([...rollen])); } catch { /* ohne Speicher: nur dieser Blick */ }
}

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
        <div class="personen-suche__eingabe">
          <input type="search" class="input personen-suche__feld" id="personenSuche" placeholder="Name, z. B. Anna Netrebko"
            value="${escapeHTML(verlaufStand.lesen('personenSuche', ''))}"
            autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"
            aria-controls="personenTreffer" aria-expanded="false" />
          <button type="button" class="personen-suche__loeschen" id="personenSucheLoeschen" aria-label="Suche löschen" title="Suche löschen" hidden>×</button>
        </div>
      </search>
      <fieldset class="personen-filter">
        <legend class="personen-filter__titel">Rolle filtern</legend>
        <div class="filter-chips" id="personenRollen">
          <button type="button" class="chip chip--active" data-rolle="alle" aria-pressed="true">Alle</button>
          ${ROLLEN.map(rolle => `<button type="button" class="chip" data-rolle="${rolle.id}" aria-pressed="false">${rolle.text}</button>`).join('')}
        </div>
      </fieldset>
      <div class="personen-treffer" id="personenTreffer" hidden></div>
      <div id="personenAbschnitte"></div>`;

    const feld = page.querySelector('#personenSuche');
    const loeschen = page.querySelector('#personenSucheLoeschen');
    const treffer = page.querySelector('#personenTreffer');
    const abschnitte = page.querySelector('#personenAbschnitte');
    const rollenLeiste = page.querySelector('#personenRollen');
    const aktiveRollen = rollenLaden();
    let indexLaedt = true;
    let indexFehlt = false;
    let suchenUhr = null;

    const mitRollenfilter = () => aktiveRollen.size > 0;
    const eigentitel = () => mitRollenfilter() ? 'Deine Begegnungen' : 'Deine Stimmen';
    const wiederTitel = () => aktiveRollen.has(PERSONEN_ROLLEN.REGIE) ? 'Demnächst wieder zu erleben' : 'Demnächst wieder zu hören';
    const vielTitel = () => {
        if (aktiveRollen.size !== 1) return 'Gerade viel auf der Bühne';
        if (aktiveRollen.has(PERSONEN_ROLLEN.DIRIGAT)) return 'Gerade oft am Pult';
        if (aktiveRollen.has(PERSONEN_ROLLEN.REGIE)) return 'Gerade viel in der Regie';
        return 'Gerade viel auf der Bühne';
    };

    function rollenAktualisieren() {
        rollenLeiste.querySelectorAll('[data-rolle]').forEach(knopf => {
            const alle = knopf.dataset.rolle === 'alle';
            const aktiv = alle ? !aktiveRollen.size : aktiveRollen.has(knopf.dataset.rolle);
            knopf.classList.toggle('chip--active', aktiv);
            knopf.setAttribute('aria-pressed', String(aktiv));
        });
    }

    rollenAktualisieren();

    function abschnitteZeichnen() {
        const stimmen = deineStimmen(eigene, { rollen: aktiveRollen });
        const gefolgt = store.getGefolgt();
        const gefolgtSchluessel = new Set(gefolgt.map(g => g.schluessel));
        // Der Rollenfilter gilt hier nicht: wem man folgt, hat man selbst gewählt.
        const folge = gefolgt.length ? gefolgteMitTerminen(index, gefolgt, heute) : [];
        const wieder = index ? wiederZuHoeren(index, eigene, heute, { rollen: aktiveRollen, n: 10 + gefolgt.length })
            .filter(w => !gefolgtSchluessel.has(lockererSchluessel(w.name))).slice(0, 10) : [];
        const viel = index ? vielAufDerBuehne(index, heute, { rollen: aktiveRollen }) : [];
        abschnitte.innerHTML = [
            abschnitt('duFolgst', 'Du folgst', folge.length
                ? folge.map(f => zeile(f.name, f.naechster
                    ? abendText(f.naechster, heute) + (f.weitere ? ` · und ${f.weitere} weitere` : '')
                    : (index ? 'derzeit kein Abend bekannt' : ''))).join('')
                : ''),
            abschnitt('deineStimmen', eigentitel(), stimmen.length ? `
              <div class="personen-reihe">
                ${stimmen.map(s => `
                  <a class="personen-karte" href="${escapeHTML(personAdresse(s.name))}">
                    <span class="personen-kreis personen-kreis--gross" aria-hidden="true">${escapeHTML(initialen(s.name))}</span>
                    <span class="personen-karte__name">${escapeHTML(s.name)}</span>
                    <span class="personen-karte__unter">${mal(s.abende)}</span>
                  </a>`).join('')}
              </div>` : ''),
            abschnitt('wiederZuHoeren', wiederTitel(), wieder.length
                ? wieder.map(w => zeile(w.name, abendText(w.naechster, heute) + (w.weitere ? ` · und ${w.weitere} weitere` : ''))).join('')
                : ''),
            abschnitt('vielAufDerBuehne', vielTitel(), viel.length
                ? viel.map(v => zeile(v.person.name, `${mal(v.abende)} in 30 Tagen · ${v.haeuser.length > 1 ? `diese Spielzeit an ${v.haeuser.length} Häusern: ` : ''}${v.haeuser.map(hausName).join(', ')}`)).join('')
                : ''),
        ].join('') || `<p class="personen-leer">Noch keine Besetzungen geladen.</p>`;
    }

    function suchen() {
        if (!page.isConnected) return;
        const q = feld.value.trim();
        abschnitte.hidden = !!q;
        treffer.hidden = !q;
        loeschen.hidden = !q;
        feld.setAttribute('aria-expanded', String(!!q));
        if (!q) { treffer.innerHTML = ''; return; }
        const liste = personSuchen(q, { index, eigene, rollen: aktiveRollen });
        const anzahl = `${liste.length} Treffer`;
        const zeilen = liste.length
            ? liste.map(t => {
                const naechster = kommendeAbende(t.imIndex, heute)[0];
                const unter = [t.mitDir ? `${mal(t.mitDir)} mit dir` : '', naechster ? `als Nächstes: ${abendText(naechster, heute)}` : ''].filter(Boolean).join(' · ');
                return zeile(t.name, unter);
            }).join('') : '';
        const status = indexLaedt
            ? (liste.length ? `${anzahl} bisher · weitere Besetzungen werden geladen …` : 'Besetzungen werden noch durchsucht …')
            : liste.length ? anzahl
                : indexFehlt ? 'Besetzungen konnten nicht geladen werden.'
                    : `Niemand gefunden für „${escapeHTML(q)}“.`;
        treffer.innerHTML = `<p class="personen-treffer__anzahl" role="status">${status}</p>${zeilen}`;
    }

    // Bleibt beim Blick auf eine Person und bei Zurück erhalten.
    const sucheMerken = () => verlaufStand.merken('personenSuche', feld.value);

    function suchePlanen() {
        sucheMerken();
        clearTimeout(suchenUhr);
        if (!feld.value.trim()) { suchen(); return; }
        suchenUhr = setTimeout(suchen, 120);
    }

    function sucheLeeren() {
        clearTimeout(suchenUhr);
        feld.value = '';
        sucheMerken();
        suchen();
        feld.focus();
    }

    function trefferLinks() {
        return [...treffer.querySelectorAll('.personen-zeile')];
    }

    feld.addEventListener('input', suchePlanen);
    loeschen.addEventListener('click', sucheLeeren);
    feld.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && feld.value) { event.preventDefault(); sucheLeeren(); return; }
        if (event.key === 'ArrowDown') {
            const erster = trefferLinks()[0];
            if (erster) { event.preventDefault(); erster.focus(); }
        }
    });
    treffer.addEventListener('keydown', (event) => {
        const links = trefferLinks();
        const stelle = links.indexOf(event.target.closest('.personen-zeile'));
        if (stelle < 0) return;
        if (event.key === 'Escape') { event.preventDefault(); sucheLeeren(); return; }
        const ziel = event.key === 'ArrowDown' ? links[stelle + 1]
            : event.key === 'ArrowUp' ? links[stelle - 1]
                : event.key === 'Home' ? links[0]
                    : event.key === 'End' ? links.at(-1) : null;
        if (ziel) { event.preventDefault(); ziel.focus(); }
    });
    rollenLeiste.addEventListener('click', (event) => {
        const knopf = event.target.closest('[data-rolle]');
        if (!knopf) return;
        const rolle = knopf.dataset.rolle;
        if (rolle === 'alle') aktiveRollen.clear();
        else if (aktiveRollen.has(rolle)) aktiveRollen.delete(rolle);
        else aktiveRollen.add(rolle);
        rollenSichern(aktiveRollen);
        rollenAktualisieren();
        abschnitteZeichnen();
        clearTimeout(suchenUhr);
        suchen();
    });
    // Erst zeichnen, wenn die Termine da sind – sonst wüchse die Seite nach
    // dem Öffnen um zwei Abschnitte (wie die Einstellungen bis 1.12.2026).
    // Spätestens nach gut einer Sekunde mit dem, was da ist.
    const termine = ladePersonenIndex();
    Promise.race([termine, new Promise(r => setTimeout(r, 1200))]).then(i => {
        if (!page.isConnected) return;
        if (i) index = i;
        abschnitteZeichnen();
        suchen();
    });
    termine.then(i => {
        indexLaedt = false;
        indexFehlt = !i;
        if (!page.isConnected) return;
        if (i) index = i;
        abschnitteZeichnen();
        suchen();
    });

    return page;
}
