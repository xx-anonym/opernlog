// Liest Dirigat, Regie und Besetzung je Vorstellung aus den Seiten der Häuser
// (Beta, Jonas 23.11.2026) – damit "Besuch loggen" sie vorschlagen kann.
//
//   node tests/werkzeug/besetzung-lesen.mjs [haus-id …] [--trocken]
//
// Je Haus ein eigener Weg:
//
// Oper Leipzig: Ihre Website holt den Spielplan aus einer
// eigenen Schnittstelle (/de/api/events/?page=N), und dort steht zu jeder
// Vorstellung das Leitungsteam (productionteam_objs: "Musikalische Leitung",
// "Inszenierung" …) und die Besetzung mit Rollen (cast_objs) – genau das,
// was auf der Seite unter "Besetzung" aufklappt, auch dort je Termin
// verschieden. Die Schnittstelle liefert nur kommende Vorstellungen; was
// schon einmal gelesen wurde, bleibt deshalb in der Datei stehen (bis 400
// Tage zurück), denn geloggt wird meist hinterher.
//
// Semperoper Dresden (seit 23.11.2026): keine Schnittstelle, aber jede
// Stückseite listet jeden Termin als eigenen Block (accordion-item
// ni-event-item) mit maschinenlesbarem Datum (<time datetime="…">), darin
// das Leitungsteam (ni-cast-it) und die Rollen (ni-cast-stars) – auch für
// vergangene Termine. Gelesen werden die Stückseiten, auf die der Spielplan
// der App schon verlinkt (src/data/spielplan.js); welches Werk es ist, steht
// damit fest.
//
// Komische Oper Berlin (seit 23.11.2026): Die Stückseite listet die
// kommenden Termine (nextperformance) mit einer performance-id; "Besetzung"
// lädt je Termin /callbacks/get-cast-and-crew.json?performanceId=…&baselink=…
// nach (JSON mit HTML: castcrew__col--crew und --cast). Steht eine Rolle noch
// nicht fest, nennt das Haus Kandidaten mit Schrägstrich ("Tante: Paula
// Rummel / Sabine Hill"). Hat dieselbe Rolle an einem anderen Termin nur
// einen Namen, ist das so ein offener Fall – die Rolle bleibt dann weg.
// Rollen, die immer mehrere Namen tragen (Darsteller), bleiben.
//
// Staatsoper Unter den Linden (seit 23.11.2026): Die Stückseite hat je
// Termin ein Feld (tabs__panel) mit <time itemprop="startDate">"Freitag,
// 28. Mai 2027 19.00 Uhr" und der Besetzung, gegliedert durch Kommentare:
// "Leitung & Technik", "Künstler" (die Rollen), "Kollektive" (Chor,
// Orchester – bleiben weg).
//
// Deutsche Oper Berlin (seit 23.11.2026): Die Stückseite listet die
// kommenden Termine als furtherevent_<id>_detail mit "Do 4.3.27, 19:30" und
// je Termin Leitung (staff-furtherevent_<id>) und Besetzung
// (ensemble-furtherevent_<id>) aus person-role/person-names. Für schon
// gespielte Termine steht die Besetzung zwar noch da, das Datum aber nicht –
// die bleiben weg.
//
// Oper Frankfurt (seit 23.11.2026): Die Stückseite hat einen Kalender mit
// einem Link je Termin (?id_datum=…); erst die Seite des Termins zeigt unter
// "Ihre Auswahl" Datum und Beginn und unter #castdata zwei Listen: Leitung
// und Rollen. Steht eine Rolle noch nicht fest, stehen Namen mit
// Schrägstrich ("Ramfis: Andreas Bauer Kanabas / Kihwan Sim") – die Rolle
// bleibt dann weg. Chor und Orchester stehen außerhalb der Listen.
//
// Hamburgische Staatsoper (seit 24.11.2026): Der Kalender (/de/kalender/oper)
// enthält alle Monate der Spielzeit auf einer Seite, je Tag (data-day) die
// Vorstellungen mit Titel, Komponist, Beginn und, aufklappbar, Musikalische
// Leitung, Inszenierung und "Mit: …" – die Namen dieses Termins, aber ohne
// Rollen. Die Rollen stehen auf der Stückseite (Besetzung), bei
// wechselnder Besetzung mit den Terminen je Name ("3.1.27 / 5.1.27"). Beides
// zusammen ergibt Name und Rolle je Abend; Chor und Orchester bleiben weg.
//
// Staatstheater Mainz (seit 24.11.2026): keine Besetzung je Termin. Die
// Stückseite nennt unter TERMINE die Daten und unter BESETZUNG die
// Produktion; wer nur an einzelnen Abenden singt, trägt diese in Klammern
// ("Corby Welch / Heiko Börner (6.11., 21.11.)"). Daraus ergibt sich die
// Besetzung je Abend. Stehen Namen mit Schrägstrich ohne solche Angabe da,
// ist offen, wer an welchem Abend singt – die Rolle bleibt dann weg.
//
// Wiener Staatsoper (seit 1.12.2026): Der Opernkalender hat je Monat eine
// Seite (/kalender/oper/2027/maerz/); jede Vorstellung verlinkt ihre eigene
// Seite (/kalender/detail/<stück>/<datum>/) mit "Besetzung am …": Rollen
// (swiper-role-type-K) und Leitung (-L), genau für diesen Abend.
//
// Opernhaus Zürich (seit 1.12.2026): Die Stückseite trägt je Vorstellung
// einen schema.org-Eintrag (Event mit startDate und performer) mit allen
// Mitwirkenden dieses Abends, auch wechselndem Dirigat. Welche Einträge
// Rollen sind, sagt die Besetzungsliste der Seite.
//
// Oper Köln (seit 1.12.2026): Die Stückseite hat je Termin einen verborgenen
// Block mit Datum (<time datetime>) und Besetzung samt Dirigat; die
// Inszenierung steht einmal unter "Mitwirkende". Namen mit Schrägstrich sind
// für den Abend noch offen und bleiben weg, wie bei Frankfurt.
//
// Staatsoper Stuttgart (seit 1.12.2026): dasselbe System wie die Komische
// Oper – je Termin eine Kennung (aus dem Kalender-Link der Stückseite), die
// Besetzung aus /callbacks/get-cast-and-crew.json.
//
// Staatsoper Hannover (seit 1.12.2026): Die Stückseite hat je Termin ein
// <article class="further-event"> mit Datum im aria-label und der Besetzung
// als person-role / person-names. Die Inszenierung steht nur im Fließtext.
//
// Staatstheater Wiesbaden (seit 1.12.2026): Die Stückseite listet die
// Vorstellungen in einer Auswahl ("31.01.2027 18:00"); die Besetzung je
// Vorstellung liefert /api/production/<id>/cast/<vorstellung>/.
//
// Nationaltheater Mannheim (seit 1.12.2026): Termine mit Kennung aus dem
// Kalender-Link der Stückseite, die Abendbesetzung aus
// /callbacks/get-cast-and-crew-popup.json.
//
// Volksoper Wien (seit 1.12.2026): Die Produktionsseite nennt die Kennungen
// der Vorstellungen (data-event-id) und das Leitungsteam; die Besetzung je
// Vorstellung liefert /rest/event-v3/get-besetzung?eventId=….
//
// Badisches Staatstheater Karlsruhe (seit 1.12.2026): je Termin nur
// Nachnamen ("ML Willig; Rosalinde: Ks. Schlingensiepen, …"); die vollen
// Namen kommen aus der Besetzungsliste der Stückseite. Wer dort fehlt und
// nur mit Nachnamen dasteht, bleibt weg.
//
// Deutsches Nationaltheater Weimar (seit 2.12.2026): je Termin ein Block
// data-ter-pid, die Termine in einer Auswahl, die Regie im Abschnitt "Team".
//
// Bühnen Halle (seit 2.12.2026): Besetzung je Produktion; wer nur an
// einzelnen Abenden singt, hat seine Termine dabei ("30.10."). Die Jahre
// kommen aus dem Spielplan der App.
//
// Staatstheater Braunschweig (seit 2.12.2026): Die Stückseite listet die
// Termine mit Uhrzeit und einem Link "Details" je Abend; die Seite des
// Abends zeigt "Besetzung am 21.05.2027": links das Leitungsteam, rechts die
// Rollen. Stehen bei einer Rolle mehrere Namen, ist sie für den Abend noch
// offen und bleibt weg.
//
// Aalto-Theater Essen (seit 2.12.2026): dasselbe System wie Wiesbaden – je
// Termin auf der Stückseite data-production und data-performance, die
// Besetzung des Abends aus /api/production/<Stück>/cast/<Abend>/; nur das
// HTML darin ist anders aufgebaut (Spalten "Besetzung" und "Team").
//
// Festspielhaus Baden-Baden (seit 2.12.2026): jede Vorstellung hat ihre
// eigene Seite (/de/programm/beethoven-fidelio/89, /90 …), verlinkt aus der
// Opernübersicht; Datum aus dem schema.org-Eintrag, Mitwirkende als
// "Name – Rolle".
//
// Grand Théâtre de Genève (seit 2.12.2026): Besetzung je Produktion unter
// DISTRIBUTION, französisch; Zweitbesetzungen mit ihren Terminen in Klammern
// ("(18, 28 décembre 2026)"). Die Termine kommen aus dem Spielplan der App.
//
// Oper Graz (seit 2.12.2026): Besetzung je Produktion, Zweitbesetzungen mit
// ihren Terminen in Klammern ("(Dez: 2, 4, Jan: 8)") – wie in Genf.
//
// Tiroler Landestheater Innsbruck (seit 2.12.2026): die Produktionsseite hat
// eine Auswahl der Abende; die Besetzung je Abend holt die Seite selbst per
// POST /api/activity/casts mit der Nummer des Abends. Genau so liest es auch
// dieses Werkzeug, mit Pause dazwischen.
//
// Theater Bielefeld (seit 2.12.2026): Stückseite mit Kacheln "Auf der Bühne"
// und "Das Team", Rollen klein geschrieben; wer an einem Termin eine doppelt
// besetzte Rolle singt, steht dort als "Heute als <Rolle>: <Name>".
//
// Bayerische Staatsoper (seit 3.12.2026): Die Seite einer einzelnen
// Vorstellung zeigt das Leitungsteam und danach die Rollen mit den Namen in
// drei Listen. Die Staatsoper sperrt Abrufe aus Rechenzentren; deshalb läuft
// dieser Leser nur ausdrücklich auf dem eigenen Rechner, nie im wöchentlichen
// GitHub-Lauf. Die Terminseiten kommen von den bereits übernommenen
// Spielplan-Links.
//
// Deutsche Oper am Rhein (seit 3.12.2026): dasselbe System wie die Komische
// Oper. Die Stückseite (?a=termine) listet die kommenden Vorstellungen mit
// Kennung (aus dem iCal-Link); die Besetzung des Abends liefert
// /callbacks/get-cast-and-crew.json, hier mit CastHtml und CrewHtml
// (cast__item / crew__item). Sie wechselt von Abend zu Abend, auch in
// kleinen Partien.
//
// Theater Dortmund (seit 5.12.2026): die Stückseite listet jeden Abend mit
// seiner "Tagesaktuellen Besetzung"; abgesagte Abende sind markiert. Siehe
// dortmundAbende().
//
// Wuppertaler Bühnen (seit 5.12.2026): die Seiten laden alles aus einer
// offenen Schnittstelle (api.wb.c4c.it); siehe wuppertalAbend().
//
// Musiktheater Linz (seit 14.12.2026): die Stückseite baut sich im Browser aus
// einer GraphQL-Schnittstelle (/ltl-events-api) auf; eine Abfrage je
// Produktion liefert jeden Abend mit Team und Besetzung. Siehe linzAbend().
//
// Staatstheater Darmstadt (seit 14.12.2026): die Stückseite nennt die
// Besetzung der ganzen Serie, jeden Namen mit den Zeitstempeln der Abende, an
// denen er singt (data-termine). Siehe darmstadtAbende().
//
// Staatstheater Nürnberg (seit 24.12.2026): Jeder Abend hat seine eigene Seite
// (…/haensel-und-gretel/19-12-2026/1800) mit "Besetzung am 19.12.2026". Das
// Haus sperrt den eigenen Anschluss nach einem Lauf stundenlang; deshalb liest
// nur der GitHub-Lauf, wenige Seiten je Woche mit langen Pausen, und er hört
// bei der ersten Sperre auf. Siehe nuernbergZiele() und nuernbergAbend().
//
// Theater Ulm, Schleswig-Holsteinisches Landestheater (Flensburg),
// Nordharzer Städtebundtheater, Theater Hagen, Theater Heidelberg und
// Landestheater Coburg (seit 24.12.2026): eine Besetzung je Produktion.
// Heidelberg nennt zu jedem wechselnden Namen alle Abende, Flensburg die
// kommenden, Coburg die des zweiten Dirigenten; Umbesetzungen einzelner
// Abende stehen sonst nirgends. Siehe serienAbende().
//
// Theater Koblenz und Luzerner Theater (seit 25.12.2026) genauso; beide
// nennen zu wechselnden Namen die Abende. Theater Aachen, Theater Trier,
// Theater St. Gallen und Staatstheater Meiningen haben zu jedem kommenden
// Abend eine eigene Seite mit dessen Besetzung. Siehe tagesLeser().
//
// Ausgabe: daten/besetzung/<haus>.json
//   { "haus": "oper-leipzig", "stand": "2026-11-23", "quelle": "…",
//     "abende": { "eugen-onegin|2026-11-28": { "zeit": "19:00",
//        "dirigent": "Ivan Repušić", "regie": "Vasily Barkhatov",
//        "besetzung": [{ "rolle": "Tatjana", "name": "Olesya Golovneva" }, …] } } }
// Die App lädt die Datei erst beim Loggen an diesem Haus (src/data/hausBesetzung.js).
//
// Höflich: eine Seite nach der anderen, mit kurzer Pause.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { operas } from '../../src/data/operas.js';
import { ANDERE_TITEL, seite, sparsam } from './spielplaene-lesen.mjs';
import { spielplan } from '../../src/data/spielplan.js';
import { ENTHAELT } from '../../src/data/sammlungen.js';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ORDNER = 'daten/besetzung';
const KENNUNG = 'Mozilla/5.0 (compatible; OpernLog-Spielplan; +https://opernlog.de)';
const AUFHEBEN_TAGE = 400;

/**
 * Wer Regie führte, je nach Haus: "Inszenierung", "Regie", "Inszenierung und
 * Bühne", "Regie & Licht", bei alten Produktionen "Nach einer Inszenierung
 * von …" (Regie ist Jonas wichtig, 1.12.2026). Nicht "Regieassistenz".
 */
// Dazu Umschreibungen der Volksoper wie "Rekreation der Inszenierung der
// Salzburger Festspiele 1992 von" (Salome, Luc Bondy): "… Inszenierung … von".
export const REGIE = /^(nach (einer|der)\s+)?(inszenierung|regie)(?![a-zäöü])|\binszenierung\b.*\bvon$/i;

/** "Eugen Onegin" und "eugen onegin" sind gleich; Satzzeichen und Akzente zählen nicht. */
export const titelSchluessel = (t) => String(t ?? '').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();

/** Titel → Werk-Id, aus dem Katalog und den anderen Titeln des Spielplan-Laufs. */
export function werkVerzeichnis(werke = operas, andere = ANDERE_TITEL) {
    const v = new Map();
    for (const w of werke) {
        for (const t of [w.title, ...(w.andereTitel || []), ...(andere[w.id] || [])]) {
            const s = titelSchluessel(t);
            if (s && !v.has(s)) v.set(s, w);
        }
    }
    return v;
}

/**
 * Die ersten Buchstaben des Nachnamens eines Komponisten, für den Abgleich
 * mit dem, was das Haus nennt ("Tschaikowski" wie "Tschaikowsky"). Zusätze
 * wie "II" oder "(Sohn)" zählen nicht: "Johann Strauss II" ist "strau" –
 * vorher war es "ii", und die Fledermaus fiel überall heraus (1.12.2026).
 */
export function nachnameAnfang(komponist) {
    const teile = String(komponist ?? '').split(/\s+/).filter(t => t && !/^(\(.*\)|[ivx]+\.?|jr\.?|sr\.?|d\.\s*[aä]\.?|sohn|vater)$/i.test(t));
    return titelSchluessel(teile.pop() || '').slice(0, 5);
}

const personName = (p) => [p.first_name, p.last_name].map(x => String(x ?? '').trim()).filter(Boolean).join(' ');
/** Einzelne Menschen; Chor, Orchester und Komparserie stehen ohne Vornamen da. */
const einzelne = (personen) => (personen || []).filter(p => String(p.first_name ?? '').trim()).map(personName).filter(Boolean);

/** Eine Vorstellung aus der Schnittstelle der Oper Leipzig, in unserer Form – oder null. */
export function leipzigAbend(e, verzeichnis) {
    const werk = verzeichnis.get(titelSchluessel(e.title));
    if (!werk) return null;
    // Derselbe Titel kann ein Ballett oder ein Schauspiel sein: der Komponist
    // muss stimmen, wenn das Haus einen nennt.
    // Nur der Anfang des Nachnamens: "Tschaikowski" und "Tschaikowsky".
    const nachname = nachnameAnfang(werk.composer);
    if (e.writer && nachname && !titelSchluessel(e.writer).includes(nachname)) return null;
    const m = String(e.start || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (!m) return null;
    const team = (rolle) => (e.productionteam_objs || [])
        .filter(t => new RegExp(rolle, 'i').test(t.role_obj?.name || ''))
        .flatMap(t => einzelne(t.persons_objs));
    const besetzung = (e.cast_objs || []).flatMap(c => einzelne(c.persons_objs)
        .map(name => ({ rolle: String(c.role_obj?.name || '').trim(), name })));
    const abend = { zeit: m[2] };
    const dirigent = team('^musikalische leitung(?:\\s*(?:,|und|&)\\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent');
    const regie = team(REGIE.source);
    if (dirigent.length) abend.dirigent = dirigent.join(', ');
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.regie && !abend.besetzung) return null;
    return { schluessel: `${werk.id}|${m[1]}`, abend };
}

/** Ein Abend in fester Reihenfolge der Felder, wie in den Dateien. */
const abendGeordnet = ({ zeit, dirigent, regie, besetzung }) => Object.fromEntries(
    Object.entries({ zeit, dirigent, regie, besetzung }).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));

/**
 * Das Werk, das einen ganzen Abend aus diesen Teilen bildet (Il trittico,
 * siehe ENTHAELT in src/data/sammlungen.js) – oder null.
 */
export function sammelwerk(teile) {
    const ids = [...new Set(teile)];
    if (ids.length < 2) return null;
    return Object.keys(ENTHAELT).find(k => ids.every(id => ENTHAELT[k].includes(id))) ?? null;
}

/**
 * Alle Einträge einer Vorstellung der Oper Leipzig. Ein Abend aus mehreren
 * Werken (Il trittico) hat in production_parts je Werk eine eigene
 * Besetzung und ein eigenes Team. Dann bekommt jedes Werk seinen Teil,
 * dazu Dirigat und Regie des ganzen Abends, wo der Teil keine nennt, und
 * das Sammelwerk den ganzen Abend. Bis 18.12.2026 stand alles unter Gianni
 * Schicchi, dem ersten Werk mit dem Titel "Il trittico" im Verzeichnis.
 */
export function leipzigAbende(e, verzeichnis) {
    const ganz = leipzigAbend(e, verzeichnis);
    const teile = (e.production_parts || [])
        .map(t => leipzigAbend({ ...e, title: t.title, productionteam_objs: t.productionteam_objs || [], cast_objs: t.cast_objs || [] }, verzeichnis))
        .filter(Boolean);
    if (new Set(teile.map(t => t.schluessel)).size < 2) return ganz ? [ganz] : [];
    const ergebnis = teile.map(t => ({ schluessel: t.schluessel, abend: abendGeordnet({
        ...t.abend, dirigent: t.abend.dirigent ?? ganz?.abend.dirigent, regie: t.abend.regie ?? ganz?.abend.regie }) }));
    const sammel = sammelwerk(teile.map(t => t.schluessel.split('|')[0]));
    if (sammel && ganz) ergebnis.push({ schluessel: `${sammel}|${ganz.schluessel.split('|')[1]}`, abend: ganz.abend });
    return ergebnis;
}

// "N. N." (nomen nescio) ist kein Mensch, sondern der Platzhalter der Häuser
// für eine noch offene Besetzung. Er stand 85-mal in den Dateien und wäre als
// Person in der App gelandet (1.12.2026).
const PLATZHALTER = /^(n\.?\s*n\.?|nn|tba|tbd|tbc)$/i;

// Durchsicht aller Personenseiten (2.12.2026): Titel standen mit im Namen
// ("KS Miljenko Turk", "Prof. Dr. Michael Hampe", "GMD Georg Fritzsch"),
// Leerzeichen am Ende machten aus einem Menschen zwei ("Chen Li "), eine
// Klammer zerfiel am Komma ("FC Bergman (Stef Aerts" / "Marie Vinck)"), und
// Knabenchöre, Ballett und Tanzschulen bekamen eine Personenseite.
const TITEL = /^(kammers[äa]nger(in)?|ks\.?|ksin\.?|prof\.|dr\.|gmd)\s+/i;
const ohneTitel = (name) => { let n = String(name ?? '').trim(); while (TITEL.test(n)) n = n.replace(TITEL, ''); return n.trim(); };
const KEINE_PERSON = /s[äa]ngerknaben|singknaben|kapellknabe|(?<!mel)chor(e?s)?\b|opernballett|tanzsch[üu]ler|company|ensemble|orchest|philharmoni|statisterie|komparserie/i;

// Leitungsteam, das ein Leser als Rolle durchließ ("Spielleitung" an der
// Komischen Oper, "Ausstattung" in Halle) – auf der Personenseite stünde es
// wie eine Gesangspartie.
const TEAM_ROLLE = /^(abend)?spielleitung|^ausstattung|^bühne|^kostüm|^licht|^dramaturgie|^choreograf|^choreograph|^video|^einstudierung|^regieassistenz|^inspizienz|^soufflage/i;

/** Ein Name ohne Titel, Klammerzusatz und doppelten Leerraum – oder '', wenn er keine Person ist. */
export function echterName(name) {
    const n = ohneTitel(String(name ?? '').replace(/\s*\([^)]*\)?/g, '').replace(/[()]/g, '').replace(/\s+/g, ' ').trim());
    return n && !PLATZHALTER.test(n) && !KEINE_PERSON.test(n) ? n : '';
}

/** Ein Abend ohne Platzhalter-Namen – oder null, wenn dann nichts mehr übrig ist. */
export function ohnePlatzhalter(abend) {
    if (!abend) return null;
    const neu = { ...abend };
    for (const feld of ['dirigent', 'regie']) {
        if (!neu[feld]) continue;
        // Klammern zuerst weg: in ihnen stehen Kommas ("FC Bergman (Stef Aerts, Marie Vinck)").
        const namen = String(neu[feld]).replace(/\s*\([^)]*\)/g, '').split(/\s*,\s*/).map(echterName).filter(Boolean);
        if (namen.length) neu[feld] = namen.join(', '); else delete neu[feld];
    }
    if (neu.besetzung) {
        // Auch Rollen wie "Extrachor", die ein Leser noch nicht kannte.
        // Seit 2.12.2026 auch Zerlegungsreste: Ziffern im Namen oder eine
        // Rolle ohne Buchstaben ("18" / "30 Einführung" aus einer Uhrzeit).
        neu.besetzung = neu.besetzung.map(b => ({ ...b, name: echterName(b.name) })).filter(b => b.name && !/\d/.test(b.name)
            && !GRUPPE.test(String(b.rolle || '')) && !TEAM_ROLLE.test(String(b.rolle || '')) && (!b.rolle || /\p{L}/u.test(b.rolle)));
        if (!neu.besetzung.length) delete neu.besetzung;
    }
    return neu.dirigent || neu.regie || neu.besetzung ? neu : null;
}

/** Alle Abende einer Datei ohne Platzhalter; leere fallen weg. */
export function abendeOhnePlatzhalter(abende = {}) {
    return Object.fromEntries(Object.entries(abende)
        .map(([s, a]) => [s, ohnePlatzhalter(a)])
        .filter(([, a]) => a));
}

/** Neu Gelesenes über das Alte legen; Altes bleibt, bis es zu alt ist. */
export function zusammenfuehren(alt = {}, neu = {}, heute) {
    const grenze = new Date(Date.parse(`${heute}T00:00:00Z`) - AUFHEBEN_TAGE * 864e5).toISOString().slice(0, 10);
    const alle = { ...alt, ...neu };
    return Object.fromEntries(Object.entries(alle)
        .filter(([s]) => s.split('|')[1] >= grenze)
        .sort(([a], [b]) => a.split('|')[1].localeCompare(b.split('|')[1]) || a.localeCompare(b)));
}

const pause = (ms) => new Promise(fertig => setTimeout(fertig, ms));

/** Ein Haus antwortet nicht: auf GitHub als Hinweis auf der Seite des Laufs, sonst in der Konsole. */
const melden = (text) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${text.replace(/\s+/g, ' ')}` : text);

// ── Schreibweisen von Namen ─────────────────────────────────────────────
//
// Häuser schreiben denselben Namen nicht immer gleich. Die Deutsche Oper
// Berlin führte "Aušrinė Stundytė" in der Besetzungsliste plötzlich als
// "Ausrine Stundyte" (30.11.2026, im Fließtext derselben Seite weiter mit
// Akzenten) – die Datei verlor die richtige Schreibweise, und die
// Personenseiten hätten zwei Personen daraus gemacht.
//
// Deshalb ein Gedächtnis (daten/namen-schreibweisen.json): jede Schreibweise
// mit Akzenten oder Sonderbuchstaben, die je gelesen wurde, je Name ohne
// solche Zeichen. Nach jedem Lauf gewinnt in allen Häusern die reichere.
// Ein Haus, das Akzente weglässt, kann sie so nicht mehr löschen.

export const SCHREIBWEISEN = 'daten/namen-schreibweisen.json';

const FALTEN = { ł: 'l', Ł: 'L', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ß: 'ss', æ: 'ae', Æ: 'Ae', œ: 'oe', Œ: 'Oe', ı: 'i' };

/** "Aušrinė Stundytė" und "Ausrine Stundyte" haben denselben Schlüssel. */
export const namenSchluessel = (n) => String(n ?? '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[łŁøØđĐßæÆœŒı]/g, z => FALTEN[z])
    .toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Wie viele Buchstaben jenseits von ASCII – mehr heißt: die genauere
 * Schreibweise. Nur Buchstaben: ein Gedankenstrich macht keinen Namen genauer.
 * Ein Akzent gegen einen anderen ("Andrè"/"André") wird nie getauscht – da
 * entscheidet das Haus.
 */
const reichtum = (n) => [...String(n).normalize('NFC')].filter(z => z.codePointAt(0) > 127 && /\p{L}/u.test(z)).length;

/** Merkt sich Schreibweisen mit Akzenten; die reichste je Schlüssel gewinnt. */
export function schreibweisenLernen(gedaechtnis, namen) {
    for (const roh of namen) {
        const n = String(roh ?? '').normalize('NFC').trim();
        if (!n || !reichtum(n)) continue;
        const k = namenSchluessel(n);
        if (!gedaechtnis[k] || reichtum(n) > reichtum(gedaechtnis[k])) gedaechtnis[k] = n;
    }
    return gedaechtnis;
}

/** Der Name in der genauesten bekannten Schreibweise. */
export function richtigerName(name, gedaechtnis) {
    const bekannt = gedaechtnis[namenSchluessel(name)];
    return bekannt && reichtum(bekannt) > reichtum(name) ? bekannt : name;
}

// Dirigat und Regie sind Text, manchmal mit mehreren Namen.
const TRENNER = /(\s*,\s*|\s*\/\s*|\s+und\s+|\s*&\s*)/;
const textNamen = (t) => String(t ?? '').split(TRENNER).filter((_, i) => i % 2 === 0).filter(Boolean);
const textAnpassen = (t, g) => String(t).split(TRENNER).map((teil, i) => (i % 2 ? teil : richtigerName(teil, g))).join('');

/** Alle Namen eines Abends: Dirigat, Regie, Besetzung. */
export function abendNamen(abend) {
    return [...textNamen(abend?.dirigent), ...textNamen(abend?.regie), ...(abend?.besetzung || []).map(b => b.name)];
}

/** Ein Abend mit den genauesten bekannten Schreibweisen. */
export function abendAnpassen(abend, g) {
    const neu = { ...abend };
    if (typeof neu.dirigent === 'string') neu.dirigent = textAnpassen(neu.dirigent, g);
    if (typeof neu.regie === 'string') neu.regie = textAnpassen(neu.regie, g);
    if (Array.isArray(neu.besetzung)) neu.besetzung = neu.besetzung.map(b => ({ ...b, name: richtigerName(b.name, g) }));
    return neu;
}

/** Lernt aus allen Dateien und passt sie an; gibt die geänderten Namen zurück. */
export function schreibweisenAngleichen(dateien, gedaechtnis) {
    for (const d of Object.values(dateien)) {
        for (const abend of Object.values(d.abende || {})) schreibweisenLernen(gedaechtnis, abendNamen(abend));
    }
    const geaendert = new Set();
    for (const d of Object.values(dateien)) {
        d.abende = Object.fromEntries(Object.entries(d.abende || {}).map(([s, abend]) => {
            const neu = abendAnpassen(abend, gedaechtnis);
            abendNamen(abend).forEach((n, i) => { const m = abendNamen(neu)[i]; if (m !== n) geaendert.add(`${n} → ${m}`); });
            return [s, neu];
        }));
    }
    return [...geaendert];
}

async function leipzigLesen() {
    const verzeichnis = werkVerzeichnis();
    const abende = {};
    let url = 'https://www.oper-leipzig.de/de/api/events/?page=1';
    let seiten = 0;
    while (url && seiten < 80) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
        if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
        const d = await r.json();
        for (const e of d.results || []) {
            for (const a of leipzigAbende(e, verzeichnis)) abende[a.schluessel] = a.abend;
        }
        url = d.next;
        seiten++;
        await pause(400);
    }
    return { abende, seiten };
}

// ── Semperoper ──────────────────────────────────────────────────────────

const ENTITAETEN = { amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', shy: '\u00ad', '#039': "'", szlig: 'ß', ast: '*' };
// Buchstaben mit Zeichen ("&uuml;", "&eacute;" – Mainz schreibt Namen so).
const ZEICHEN = { uml: '\u0308', acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', cedil: '\u0327', ring: '\u030a', caron: '\u030c' };
const mitZeichen = (n) => {
    const m = n.match(/^([a-z])(uml|acute|grave|circ|tilde|cedil|ring|caron)$/i);
    return m ? (m[1] + ZEICHEN[m[2].toLowerCase()]).normalize('NFC') : null;
};
const entschluesseln = (t) => String(t ?? '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (z, n) => n[0] === '#'
        ? (ENTITAETEN[n] ?? String.fromCodePoint(n[1].toLowerCase() === 'x' ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10)))
        : (ENTITAETEN[n.toLowerCase()] ?? mitZeichen(n) ?? z));
// Weiche Trennstriche (&shy;) gehören nicht zum Namen.
const reinerText = (html) => entschluesseln(String(html ?? '').replace(/<[^>]+>/g, ' ')).replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();

/** Die Zeilen einer Besetzungsliste: [{ rolle, namen: [...] }]. */
function castListe(html) {
    return [...String(html ?? '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) => {
        const rolle = reinerText(li.match(/class="ni-cast-item-label[^"]*">([\s\S]*?)<\/span>/)?.[1]);
        const namen = [...li.matchAll(/class="[^"]*ni-cast-item-link[^"]*">([\s\S]*?)<\/span>/g)].map(m => reinerText(m[1])).filter(Boolean);
        return { rolle, namen };
    }).filter(z => z.rolle && z.namen.length);
}

/** Eine Zwischenüberschrift ("Cavalleria rusticana") als Werkkennung. */
const alsKennung = (t) => reinerText(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Die Rollenlisten eines Termins: [{ werk, rollen }]. Ein Doppelabend
 * (Cavalleria/Pagliacci) hat je Werk eine Zwischenüberschrift
 * (<h5 class="so_subtitle">) und eine eigene Liste; sonst gibt es eine
 * Liste ohne Überschrift (werk: null).
 */
function semperListen(teil) {
    const sterne = teil.match(/ni-cast-section ni-cast-stars">([\s\S]*?)<\/div>/)?.[1] ?? '';
    const [vorne, ...stuecke] = sterne.split(/<h5[^>]*class="so_subtitle"[^>]*>/);
    const listen = [{ werk: null, rollen: castListe(vorne) }];
    for (const stueck of stuecke) {
        const [kopf, ...rest] = stueck.split('</h5>');
        listen.push({ werk: alsKennung(kopf), rollen: castListe(rest.join('</h5>')) });
    }
    return listen.filter(l => l.rollen.length);
}

/**
 * Alle Termine einer Stückseite der Semperoper mit ihren Mitwirkenden.
 *
 * werke: die Werke, die im Spielplan auf diese Seite zeigen. Sind es
 * mehrere (Doppelabend), gibt es je Termin und Werk einen Eintrag mit werk
 * und nur dessen Rollen; Dirigat und Regie gelten für beide. Bis 17.12.2026
 * landete der ganze Abend unter dem letzten Werk, und nur die erste Liste
 * (Cavalleria) wurde gelesen.
 */
export function semperAbende(html, werke = []) {
    const teile = String(html ?? '').split(/class="accordion-item ni-event-item/).slice(1);
    const abende = [];
    for (const teil of teile) {
        const zeit = teil.match(/<time[^>]*datetime="(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
        if (!zeit) continue;
        const team = castListe(teil.match(/ni-cast-section ni-cast-it">([\s\S]*?)(?:<div class="ni-cast-additional"|<\/ul>)/)?.[1]);
        const listen = semperListen(teil);
        const wer = (muster) => team.filter(z => muster.test(z.rolle)).flatMap(z => z.namen);
        const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
        const regie = wer(REGIE);
        // Je Werk seine Liste: nach der Überschrift, sonst nach den Rollen.
        const fuer = werke.length > 1
            ? werke.map(w => [w, (listen.find(l => l.werk === w) ?? listen.find(l => l.werk && l.rollen.some(z => DA_ROLLEN[w]?.test(z.rolle))))?.rollen ?? []])
            : [[null, listen.flatMap(l => l.rollen)]];
        for (const [werk, rollen] of fuer) {
            const abend = { zeit: zeit[2] };
            const besetzung = rollen.flatMap(z => z.namen.map(name => ({ rolle: z.rolle, name })));
            if (dirigent.length) abend.dirigent = dirigent.join(', ');
            if (regie.length) abend.regie = regie.join(', ');
            if (besetzung.length) abend.besetzung = besetzung;
            if (abend.dirigent || abend.regie || abend.besetzung) abende.push(werk ? { datum: zeit[1], werk, abend } : { datum: zeit[1], abend });
        }
    }
    return abende;
}

/** Die Stückseiten eines Hauses mit allen Werken, die dorthin zeigen (Doppelabende teilen eine Seite). */
function seitenMitWerken(haus) {
    const seiten = new Map();
    for (const e of spielplan.filter(e => e.haus === haus && e.url)) {
        if (!seiten.has(e.url)) seiten.set(e.url, []);
        if (!seiten.get(e.url).includes(e.werk)) seiten.get(e.url).push(e.werk);
    }
    return seiten;
}

async function semperLesen() {
    const seiten = seitenMitWerken('semperoper');
    const abende = {};
    for (const [url, werke] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, werk, abend } of semperAbende(await r.text(), werke)) abende[`${werk ?? werke[0]}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.size };
}

// ── Komische Oper Berlin ────────────────────────────────────────────────

const MONATE = { jan: '01', feb: '02', 'mär': '03', mar: '03', apr: '04', mai: '05', jun: '06', jul: '07', aug: '08', sep: '09', okt: '10', nov: '11', dez: '12' };
const ohneTrennung = (t) => String(t ?? '').replace(/\u00ad/g, '');

/** Die kommenden Termine einer Stückseite: [{ datum, zeit, id, baselink }]. */
export function komischeTermine(html) {
    return String(html ?? '').split(/<div class="nextperformance /).slice(1).map((teil) => {
        const datum = reinerText(teil.match(/class="nextperformance__date">([\s\S]*?)<\/div>/)?.[1]);
        const m = datum.match(/^(\d{1,2})\.\s*([a-zä]{3})\w*\.?\s+(\d{4})$/i);
        const zeit = reinerText(teil.match(/class="nextperformance__time">([\s\S]*?)<\/div>/)?.[1]).match(/\d{1,2}:\d{2}/)?.[0];
        const id = teil.match(/data-performance-id="(\d+)"/)?.[1];
        const baselink = entschluesseln(teil.match(/data-baselink="([^"]+)"/)?.[1] || '');
        const monat = m && MONATE[m[2].toLowerCase()];
        if (!m || !monat || !id) return null;
        return { datum: `${m[3]}-${monat}-${m[1].padStart(2, '0')}`, zeit: zeit ? zeit.padStart(5, '0') : null, id, baselink };
    }).filter(Boolean);
}

/** Leitung und Rollen aus dem HTML von get-cast-and-crew: { team, rollen } als [{ rolle, namen }]. */
export function komischeBesetzung(html) {
    const spalte = (art) => {
        const teil = String(html ?? '').split(`castcrew__col--${art}`)[1]?.split(/castcrew__col castcrew__col--/)[0] || '';
        return teil.split(/<div class="castcrew__item">/).slice(1).map((item) => ({
            rolle: ohneTrennung(reinerText(item.match(/class="castcrew__role">([\s\S]*?)<\/div>/)?.[1])),
            namen: [...item.matchAll(/class="ci-\d+-\d+">([\s\S]*?)<\/(?:a|span)>/g)].map(n => ohneTrennung(reinerText(n[1]))).filter(Boolean),
        })).filter(z => z.rolle && z.namen.length);
    };
    return { team: spalte('crew'), rollen: spalte('cast') };
}

// Seit 1.12.2026 auch "Extrachor" (Wiesbaden).
const GRUPPE = /^(chor|chöre|kinderchor|extrachor|orchester|statisterie|komparserie)/i;

// ── Bayerische Staatsoper ───────────────────────────────────────────────

const BAYERISCHE = 'https://www.staatsoper.de';
const BAYERISCHE_TERMIN = /^(\/stuecke\/[^/]+)\/(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})-\d+\/?$/;

/** Eine Terminadresse der Bayerischen Staatsoper, oder null für eine reine Stückseite. */
export function bayerischerTermin(url) {
    try {
        const u = new URL(url);
        const m = u.pathname.match(BAYERISCHE_TERMIN);
        return m ? { url: u.href, produktion: `${u.origin}${m[1]}`, datum: m[2], zeit: `${m[3]}:${m[4]}` } : null;
    } catch { return null; }
}

/** Die Terminseiten einer Produktion, einschließlich der schon geöffneten. */
export function bayerischeTermine(links, start) {
    let produktion;
    try {
        const s = new URL(start);
        produktion = bayerischerTermin(s.href)?.produktion || `${s.origin}${s.pathname.replace(/\/$/, '')}`;
    } catch { return []; }
    return [...new Map([start, ...(links || []).map(l => l.href)].map(url => {
        const termin = bayerischerTermin(url);
        return termin && termin.produktion === produktion ? [termin.url, termin] : null;
    }).filter(Boolean)).values()].sort((a, b) => a.datum.localeCompare(b.datum) || a.zeit.localeCompare(b.zeit));
}

/** Leitung und Rollen der Bayerischen Staatsoper in der Form der App. */
export function bayerischerAbend(listen, zeit) {
    const [team = [], rollen = []] = Array.isArray(listen) ? listen : [];
    const namen = muster => team.filter(e => muster.test(e.rolle)).flatMap(e => e.namen);
    const abend = {};
    if (/^\d{2}:\d{2}$/.test(zeit || '')) abend.zeit = zeit;
    const dirigent = namen(/^musikalische leitung$|^dirigat/i);
    const regie = namen(REGIE);
    const besetzung = rollen
        .filter(e => !GRUPPE.test(e.rolle))
        .flatMap(e => e.namen
            .filter(name => !/(^|\s)(chor|knabenchor|orchester|statisterie|komparserie)(\s|$)/i.test(name))
            .map(name => ({ rolle: e.rolle, name })));
    if (dirigent.length) abend.dirigent = dirigent.join(', ');
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.regie || abend.besetzung ? abend : null;
}

async function bayerischeLesen() {
    if (process.env.GITHUB_ACTIONS) throw new Error('nur lokal: Die Bayerische Staatsoper sperrt GitHub-Rechenzentren');
    const modul = await import(pathToFileURL(path.join(WURZEL, 'tests/browser/node_modules/playwright/index.js')).href);
    const playwright = modul.chromium ? modul : modul.default;
    const browser = await playwright.chromium.launch();
    try {
        const kontext = await sparsam(await browser.newContext({ userAgent: KENNUNG }));
        const seiten = spielplan.filter(e => e.haus === 'bayerische-staatsoper' && e.url);
        const abende = {};
        const ziele = new Map();
        let gelesen = 0;
        const aufnehmen = (werk, termin, daten) => {
            const abend = bayerischerAbend(daten.besetzungslisten, termin.zeit);
            if (abend) abende[`${werk}|${termin.datum}`] = abend;
        };
        for (const eintrag of seiten) {
            try {
                const daten = await seite(kontext, eintrag.url, { besetzungslisten: true });
                gelesen++;
                if (daten.status >= 400) { console.warn(`${eintrag.url}: HTTP ${daten.status}`); continue; }
                const offen = new Set(eintrag.termine || []);
                const aktuell = bayerischerTermin(daten.endUrl);
                if (aktuell && offen.has(aktuell.datum)) aufnehmen(eintrag.werk, aktuell, daten);
                for (const termin of bayerischeTermine(daten.links, daten.endUrl)) {
                    if (!offen.has(termin.datum) || termin.url === daten.endUrl) continue;
                    ziele.set(termin.url, { werk: eintrag.werk, termin });
                }
            } catch (e) { console.warn(`${eintrag.url}: ${e.message.split('\n')[0]}`); }
            await pause(1200);
        }
        for (const { werk, termin } of ziele.values()) {
            try {
                const daten = await seite(kontext, termin.url, { besetzungslisten: true });
                gelesen++;
                if (daten.status >= 400) { console.warn(`${termin.url}: HTTP ${daten.status}`); continue; }
                aufnehmen(werk, termin, daten);
            } catch (e) { console.warn(`${termin.url}: ${e.message.split('\n')[0]}`); }
            await pause(1200);
        }
        return { abende, seiten: gelesen };
    } finally {
        await browser.close();
    }
}

/**
 * Die Abende einer Produktion zusammensetzen. besetzungen: [{ datum, zeit, team, rollen }].
 * Eine Rolle mit mehreren Namen, die an einem anderen Termin nur einen hat,
 * steht noch nicht fest und bleibt weg.
 */
export function komischeAbende(besetzungen) {
    const einzeln = new Set(besetzungen.flatMap(b => b.rollen.filter(r => r.namen.length === 1).map(r => r.rolle)));
    return besetzungen.map(({ datum, zeit, team, rollen }) => {
        const wer = (muster) => team.filter(z => muster.test(z.rolle)).flatMap(z => z.namen);
        const abend = {};
        if (zeit) abend.zeit = zeit;
        const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
        const regie = wer(REGIE);
        const besetzung = rollen
            .filter(r => !GRUPPE.test(r.rolle) && !(r.namen.length > 1 && einzeln.has(r.rolle)))
            .flatMap(r => r.namen.map(name => ({ rolle: r.rolle, name })));
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.regie || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function komischeLesen() {
    const basis = 'https://www.komische-oper-berlin.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'komische-oper-berlin' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const besetzungen = [];
        for (const t of komischeTermine(await r.text())) {
            await pause(1000);
            const adresse = `${basis}/callbacks/get-cast-and-crew.json?performanceId=${encodeURIComponent(t.id)}&baselink=${encodeURIComponent(t.baselink)}`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json();
            if (d.ResultCode !== 'Ok') continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...komischeBesetzung(d.Html) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Staatsoper Unter den Linden ─────────────────────────────────────────

const MONATE_LANG = { januar: '01', februar: '02', 'märz': '03', april: '04', mai: '05', juni: '06', juli: '07', august: '08', september: '09', oktober: '10', november: '11', dezember: '12' };

/** Die Einträge einer Besetzungsliste der Staatsoper: [{ rolle, namen }]. */
function staatsoperListe(html) {
    return String(html ?? '').split(/<li class="besetzung__item/).slice(1).map((item) => ({
        rolle: reinerText(item.match(/class="besetzung__rolle">([\s\S]*?)<\/span>/)?.[1]).replace(/:\s*$/, ''),
        namen: [...item.matchAll(/class="besetzung__beteiligte-liste-item">([\s\S]*?)<\/(?:div|li)>/g)].map(m => reinerText(m[1]).replace(/,\s*$/, '')).filter(Boolean),
    })).filter(z => z.rolle && z.namen.length);
}

/** Alle Termine einer Stückseite der Staatsoper Berlin mit ihren Mitwirkenden. */
export function staatsoperAbende(html) {
    const abende = [];
    for (const teil of String(html ?? '').split(/class="tabs__panel js-tabs-panel/).slice(1)) {
        const zeit = reinerText(teil.match(/<time[^>]*itemprop="startDate"[^>]*>([\s\S]*?)<\/time>/)?.[1]);
        const m = zeit.match(/(\d{1,2})\.\s*([a-zäöü]+)\s+(\d{4})(?:\s+(\d{1,2})[.:](\d{2}))?/i);
        const monat = m && MONATE_LANG[m[2].toLowerCase()];
        if (!m || !monat) continue;
        const besetzung = teil.split(/id="besetzung-/)[1] || '';
        const leitung = besetzung.split('<!-- Künstler -->')[0].split('<!-- Leitung &amp; Technik -->')[1] || '';
        const kuenstler = (besetzung.split('<!-- Künstler -->')[1] || '').split('<!-- Kollektive -->')[0];
        const team = staatsoperListe(leitung);
        const wer = (muster) => team.filter(z => muster.test(z.rolle)).flatMap(z => z.namen);
        const abend = {};
        if (m[4]) abend.zeit = `${m[4].padStart(2, '0')}:${m[5]}`;
        const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
        const regie = wer(REGIE);
        const rollen = staatsoperListe(kuenstler).filter(z => !GRUPPE.test(z.rolle))
            .flatMap(z => z.namen.map(name => ({ rolle: z.rolle, name })));
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (rollen.length) abend.besetzung = rollen;
        if (abend.dirigent || abend.regie || abend.besetzung) {
            abende.push({ datum: `${m[3]}-${monat}-${m[1].padStart(2, '0')}`, abend });
        }
    }
    return abende;
}

async function staatsoperLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'staatsoper-berlin' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of staatsoperAbende(await r.text())) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Deutsche Oper Berlin ────────────────────────────────────────────────

/** Die Einträge eines Leitungs- oder Besetzungsblocks: [{ rolle, namen }]. */
function deutscheListe(html) {
    return [...String(html ?? '').matchAll(/<span class="person-role">([\s\S]*?)<\/span>\s*<span class="person-names">([\s\S]*?)<\/span>/g)].map(([, rolle, namen]) => ({
        rolle: reinerText(rolle),
        namen: [...namen.matchAll(/<div class="person_wrapper">([\s\S]*?)<\/div>/g)].map(m => reinerText(m[1])).filter(Boolean),
    })).filter(z => z.rolle && z.namen.length);
}

/** Alle kommenden Termine einer Stückseite der Deutschen Oper Berlin mit ihren Mitwirkenden. */
export function deutscheAbende(html) {
    const seite = String(html ?? '');
    const block = (art, id) => {
        const anfang = seite.indexOf(`id="${art}-furtherevent_${id}"`);
        if (anfang === -1) return '';
        // Bis zum nächsten Block eines Termins (Leitung oder Besetzung).
        const rest = seite.slice(anfang + 20).search(/id="(?:staff|ensemble)-furtherevent_/);
        const ende = rest === -1 ? -1 : anfang + 20 + rest;
        return seite.slice(anfang, ende === -1 ? undefined : ende);
    };
    const abende = [];
    for (const [, id, datum] of seite.matchAll(/id="furtherevent_(\d+)_detail"[\s\S]*?<span class="date">([^<]*)<\/span>/g)) {
        const m = reinerText(datum).match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:,\s*(\d{1,2}):(\d{2}))?/);
        if (!m) continue;
        const jahr = m[3].length === 2 ? `20${m[3]}` : m[3];
        const team = deutscheListe(block('staff', id));
        const wer = (muster) => team.filter(z => muster.test(z.rolle)).flatMap(z => z.namen);
        const abend = {};
        if (m[4]) abend.zeit = `${m[4].padStart(2, '0')}:${m[5]}`;
        const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
        const regie = wer(REGIE);
        const besetzung = deutscheListe(block('ensemble', id))
            .filter(z => !GRUPPE.test(z.rolle))
            // "Solisten des Tölzer Knabenchores" ist keine einzelne Person.
            .flatMap(z => z.namen.filter(n => !/chor|orchester|kapelle/i.test(n)).map(name => ({ rolle: z.rolle, name })));
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (abend.dirigent || abend.regie || abend.besetzung) {
            abende.push({ datum: `${jahr}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, abend });
        }
    }
    return abende;
}

async function deutscheLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'deutsche-oper-berlin' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of deutscheAbende(await r.text())) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Oper Frankfurt ──────────────────────────────────────────────────────

/** Die Termin-Links im Kalender einer Stückseite: [id_datum, …]. */
export function frankfurtTermine(html) {
    return [...new Set([...String(html ?? '').matchAll(/href="[^"]*[?&]id_datum=(\d+)/g)].map(m => m[1]))];
}

/** dt/dd-Paare einer Liste: [{ rolle, text }]. */
const dtDd = (html) => [...String(html ?? '').matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)]
    .map(([, dt, dd]) => ({ rolle: reinerText(dt), text: reinerText(dd.replace(/<span class="deg">[\s\S]*?<\/span>/g, '')) }));

/** Der Termin einer Terminseite der Oper Frankfurt mit seinen Mitwirkenden – oder null. */
export function frankfurtAbend(html) {
    const seite = String(html ?? '');
    const auswahl = seite.split('Ihre Auswahl')[1]?.split('id="castdata"')[0] || '';
    const angaben = dtDd(auswahl);
    const m = angaben.map(a => a.text).join(' ').match(/(\d{1,2})\.\s*([a-zäöü]+)\s+(\d{4})/i);
    const monat = m && MONATE_LANG[m[2].toLowerCase()];
    if (!m || !monat) return null;
    const beginn = angaben.find(a => /^beginn$/i.test(a.rolle))?.text.match(/(\d{1,2})[.:](\d{2})/);
    const listen = (seite.split('id="castdata"')[1]?.split('</section>')[0] || '').split(/<dl class="dl-list[^"]*">/).slice(1);
    const team = dtDd(listen[0]);
    const rollen = dtDd(listen.slice(1).join(''));
    const wer = (muster) => team.filter(z => muster.test(z.rolle)).map(z => z.text).filter(Boolean);
    const abend = {};
    if (beginn) abend.zeit = `${beginn[1].padStart(2, '0')}:${beginn[2]}`;
    const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
    const regie = wer(REGIE);
    // Mit Schrägstrich: noch nicht entschieden, wer singt.
    const besetzung = rollen.filter(z => z.text && !z.text.includes('/') && !GRUPPE.test(z.rolle))
        .map(z => ({ rolle: z.rolle, name: z.text }));
    if (dirigent.length && !dirigent.some(d => d.includes('/'))) abend.dirigent = dirigent.join(', ');
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.regie && !abend.besetzung) return null;
    return { datum: `${m[3]}-${monat}-${m[1].padStart(2, '0')}`, abend };
}

async function frankfurtLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'oper-frankfurt' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    const holen = async (url) => {
        abrufe++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); return null; }
        return r.text();
    };
    for (const [url, werk] of seiten) {
        const stueck = await holen(url);
        if (!stueck) continue;
        for (const id of frankfurtTermine(stueck)) {
            await pause(1000);
            const termin = await holen(`${url.split('?')[0]}?id_datum=${id}`);
            const a = termin && frankfurtAbend(termin);
            if (a) abende[`${werk}|${a.datum}`] = a.abend;
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Hamburgische Staatsoper ─────────────────────────────────────────────

const HH = 'https://www.die-hamburgische-staatsoper.de';
const HH_GRUPPE = /chor(e|es)?\b|orchester|statisterie|komparserie|musiker/i;
const hhPerson = (href) => String(href ?? '').match(/\/personen\/(\d+)-/)?.[1] || '';

/**
 * Die Opernabende des Kalenders: [{ datum, zeit, titel, komponist, stueck,
 * dirigent, regie, mit: [{ id, name }] }]. stueck ist der Pfad der Stückseite.
 */
export function hamburgKalender(html) {
    const tage = String(html ?? '').split(/<div class="cal__day" data-day="/).slice(1);
    return tage.flatMap(tag => {
        const datum = tag.slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return [];
        return tag.split(/<li class="event-entry">/).slice(1).map(e => {
            const stueck = e.match(/class="event__title">\s*<a href="([^"]+)"/)?.[1] || '';
            const titel = reinerText(e.match(/class="event__title">([\s\S]*?)<\/div>/)?.[1]);
            const komponist = reinerText(e.match(/class="event__subtitle">([\s\S]*?)<\/div>/)?.[1]);
            const zeit = e.match(/<span class="event__datetime">\s*(\d{1,2}):(\d{2})/);
            const team = (muster) => [...e.matchAll(/<li class="production-infos__item">\s*<span class="label">([\s\S]*?)<\/span>\s*<span class="content">([\s\S]*?)<\/span>\s*<\/li>/g)]
                .filter(([, label]) => muster.test(reinerText(label)))
                .map(([, , inhalt]) => reinerText(inhalt)).filter(Boolean);
            const mitText = e.match(/<p>\s*Mit:([\s\S]*?)<\/p>/)?.[1] || '';
            const mit = [...mitText.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
                .map(([, href, name]) => ({ id: hhPerson(href), name: reinerText(name) }))
                .filter(p => p.name && !HH_GRUPPE.test(p.name));
            return {
                datum, titel, komponist, stueck,
                zeit: zeit ? `${zeit[1].padStart(2, '0')}:${zeit[2]}` : '',
                dirigent: team(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i).join(', '),
                regie: team(REGIE).join(', '),
                mit,
            };
        });
    });
}

/** "3.1.27" → "2027-01-03". */
const hhDatum = (t) => {
    const m = String(t).match(/(\d{1,2})\.(\d{1,2})\.(\d{2})/);
    return m ? `20${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
};

/** Die Rollen einer Stückseite: [{ rolle, id, daten: [iso…] | null }] – null heißt an allen Terminen. */
export function hamburgRollen(html) {
    const block = String(html ?? '').split('data-section="besetzung"')[1]?.split('data-section="')[0] || '';
    return [...block.matchAll(/<li class="production-infos__item"[^>]*>\s*<div class="label">([\s\S]*?)<\/div>([\s\S]*?)(?=<li class="production-infos__item"|<\/ul>\s*<\/div>\s*<\/div>|$)/g)]
        .flatMap(([, label, rest]) => {
            const rolle = reinerText(label);
            return rest.split(/<div class="content content--person">/).slice(1).map(p => {
                const daten = [...p.matchAll(/<li class="toggable__element[^"]*">\s*<span>([^<]*)<\/span>/g)].map(m => hhDatum(m[1])).filter(Boolean);
                return { rolle, id: hhPerson(p.match(/href="([^"]+)"/)?.[1]), daten: daten.length ? daten : null };
            });
        })
        .filter(r => r.id);
}

/** Ein Kalenderabend mit den Rollen seiner Stückseite in unserer Form – oder null. */
export function hamburgAbend(k, rollen = []) {
    // In der Reihenfolge der Rollenliste auf der Stückseite, wie bei den
    // anderen Häusern – nicht in der des Kalenders. Der nennt die Namen in
    // eigener Folge; bei La Bohème standen Mimì und Musetta so erst hinter
    // Benoît (Jonas, 1.12.2026). Wer keine Rolle hat, bleibt hinten.
    const stelle = p => {
        const i = rollen.findIndex(r => r.id === p.id && !GRUPPE.test(r.rolle) && (!r.daten || r.daten.includes(k.datum)));
        return i < 0 ? Infinity : i;
    };
    const besetzung = k.mit
        .map((p, i) => ({ p, i, stelle: stelle(p) }))
        .sort((a, b) => a.stelle - b.stelle || a.i - b.i)
        .map(({ p }) => {
            const passend = rollen.filter(r => r.id === p.id && !GRUPPE.test(r.rolle) && (!r.daten || r.daten.includes(k.datum)));
            const rolle = [...new Set(passend.map(r => r.rolle))].join(', ');
            return { rolle, name: p.name };
        });
    const abend = {};
    if (k.zeit) abend.zeit = k.zeit;
    if (k.dirigent) abend.dirigent = k.dirigent;
    if (k.regie) abend.regie = k.regie;
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.regie || abend.besetzung ? abend : null;
}

async function hamburgLesen() {
    const holen = async (url) => {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
        return r.text();
    };
    const verzeichnis = werkVerzeichnis();
    const kalender = hamburgKalender(await holen(`${HH}/de/kalender/oper`)).filter(k => {
        const werk = verzeichnis.get(titelSchluessel(k.titel));
        if (!werk) return false;
        // Nur der Anfang des Nachnamens, wie bei Leipzig.
        const nachname = nachnameAnfang(werk.composer);
        if (k.komponist && nachname && !titelSchluessel(k.komponist).includes(nachname)) return false;
        k.werk = werk.id;
        return true;
    });
    const rollen = new Map();
    let seiten = 1;
    for (const stueck of new Set(kalender.map(k => k.stueck).filter(s => s.startsWith('/de/programm/')))) {
        await pause(1500);
        try { rollen.set(stueck, hamburgRollen(await holen(HH + stueck))); seiten++; }
        catch (e) { console.warn(e.message); }
    }
    const abende = {};
    for (const k of kalender) {
        const abend = hamburgAbend(k, rollen.get(k.stueck));
        if (abend) abende[`${k.werk}|${k.datum}`] = abend;
    }
    return { abende, seiten };
}

// ── Staatstheater Mainz ─────────────────────────────────────────────────

/** "6.11., 21.11." → ISO-Daten; die Spielzeit beginnt im August des Jahres beginn. */
const mainzKurzdaten = (text, beginn) => [...String(text).matchAll(/(\d{1,2})\.(\d{1,2})\.(?!\d)/g)]
    .map(([, t, m]) => `${Number(m) >= 8 ? beginn : beginn + 1}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`);

/** "Corby Welch / Heiko Börner (6.11., 21.11.)" → [{ name, daten }]; daten null heißt ohne Angabe. */
function mainzWahl(text, beginn) {
    return String(text).split(/\s+\/\s+/).map(teil => {
        const klammer = teil.match(/\(([^)]*)\)/);
        const name = teil.replace(/\([^)]*\)/g, '').replace(/[*∗]/g, '').replace(/\s+/g, ' ').trim();
        const daten = klammer ? mainzKurzdaten(klammer[1], beginn) : [];
        return { name, daten: daten.length ? daten : null };
    }).filter(w => w.name);
}

/** Wer an diesem Abend dran ist, oder null, wenn das offen bleibt. */
function mainzFuer(wahl, datum) {
    if (wahl.length === 1) return wahl[0].daten && !wahl[0].daten.includes(datum) ? null : wahl[0].name;
    const genannt = wahl.filter(w => w.daten?.includes(datum));
    if (genannt.length === 1) return genannt[0].name;
    const sonst = wahl.filter(w => !w.daten);
    return genannt.length === 0 && sonst.length === 1 ? sonst[0].name : null;
}

/**
 * Die Abende einer Stückseite des Staatstheaters Mainz. beginn: das Jahr, in
 * dem die Spielzeit beginnt; weitere: Daten aus dem Spielplan der App, die
 * die Seite nicht mehr nennt (schon gespielt).
 */
export function mainzAbende(html, beginn, weitere = []) {
    const seite = String(html ?? '');
    const termine = reinerText(seite.split('TERMINE')[1]?.split('<p')[0] || '');
    const daten = [...new Set([
        ...[...termine.matchAll(/(\d{2})\.(\d{2})\.(\d{4})/g)].map(([, t, m, j]) => `${j}-${m}-${t}`),
        ...weitere,
    ])].sort();
    const block = seite.split('BESETZUNG')[1]?.split('</p>')[0] || '';
    const zeilen = block.split(/<br\s*\/?>/).map(z => {
        const m = z.match(/<em>([^<]*?):?\s*<\/em>\s*:?([\s\S]*)/);
        return m ? { rolle: reinerText(m[1]).replace(/:$/, ''), text: reinerText(m[2].replace(/<\/?em>/g, '')).replace(/^[,:\s]+|[,\s]+$/g, '') } : null;
    }).filter(z => z && z.rolle && z.text);
    const team = (muster) => zeilen.filter(z => muster.test(z.rolle));
    const dirigat = team(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
    const regie = team(REGIE);
    // Das Leitungsteam steht vor der ersten Leerzeile, die Rollen danach.
    const rollenBlock = block.split(/<br>\s*<br\s*\/?>/).slice(1).join('<br />');
    const rollen = zeilen.filter(z => rollenBlock.includes(z.rolle) && !GRUPPE.test(z.rolle) && !HH_GRUPPE.test(z.text));
    return daten.map(datum => {
        const abend = {};
        const dirigent = dirigat.map(z => mainzFuer(mainzWahl(z.text, beginn), datum));
        if (dirigent.length && dirigent.every(Boolean)) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie[0].text;
        const besetzung = rollen.flatMap(z => {
            // Mehrere Namen mit Komma: alle zusammen (Vier Edeldamen …).
            if (!z.text.includes('/')) return z.text.split(/\s*,\s*/).map(n => n.replace(/[*∗]/g, '').trim()).filter(Boolean).map(name => ({ rolle: z.rolle, name }));
            const name = mainzFuer(mainzWahl(z.text, beginn), datum);
            return name ? [{ rolle: z.rolle, name }] : [];
        });
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.regie || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function mainzLesen() {
    const seiten = new Map();
    for (const e of spielplan.filter(e => e.haus === 'staatstheater-mainz' && e.url)) {
        const s = seiten.get(e.url) || { werk: e.werk, termine: [] };
        s.termine.push(...(e.termine || []));
        seiten.set(e.url, s);
    }
    const abende = {};
    let abrufe = 0;
    for (const [url, { werk, termine }] of seiten) {
        if (abrufe) await pause(1500);
        abrufe++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const beginn = 2000 + Number(url.match(/-(\d{2})-\d{2}\//)?.[1] ?? NaN);
        if (!Number.isFinite(beginn)) continue;
        for (const { datum, abend } of mainzAbende(await r.text(), beginn, termine)) abende[`${werk}|${datum}`] = abend;
    }
    return { abende, seiten: abrufe };
}

// ── Wiener Staatsoper ───────────────────────────────────────────────────

const WSO = 'https://www.wiener-staatsoper.at';
const WSO_MONATE = { ...MONATE_LANG, maerz: '03' };

/** Die Monatsseiten des Opernkalenders, die der Kalender selbst verlinkt, nach Monat sortiert. */
export function wienMonate(html) {
    const pfade = [...String(html ?? '').matchAll(/href="(\/kalender\/oper\/(\d{4})\/([a-z]+)\/)"/g)]
        .filter(([, , , monat]) => WSO_MONATE[monat])
        .map(([, pfad, jahr, monat]) => ({ pfad, monat: `${jahr}-${WSO_MONATE[monat]}` }));
    return [...new Map(pfade.map(p => [p.pfad, p])).values()].sort((a, b) => a.monat.localeCompare(b.monat));
}

/** Die Opernabende einer Monatsseite: Datum, Seite des Termins, Titel, Komponist. */
export function wienKalender(html) {
    return String(html ?? '').split('class="event-list-item').slice(1)
        .filter(teil => /^[^"]*\bopera\b/.test(teil))
        .map(teil => {
            const link = teil.match(/\/kalender\/detail\/([^/"]+)\/(\d{4}-\d{2}-\d{2})\//);
            if (!link) return null;
            return {
                datum: link[2],
                pfad: link[0],
                titel: reinerText(teil.match(/class="event-title">([\s\S]*?)<\/h2>/)?.[1]),
                komponist: reinerText(teil.match(/class="event-lead[^"]*">([\s\S]*?)<\/span>/)?.[1]),
            };
        })
        .filter(Boolean);
}

/**
 * Ein Termin aus seiner Seite: "Besetzung am …" (#cast) mit zwei Gruppen,
 * swiper-role-type-K für die Rollen und -L für die Leitung. Namen stehen als
 * Link oder, ohne eigene Seite, als <span>.
 */
export function wienAbend(html) {
    const seite = String(html ?? '');
    const start = seite.indexOf('id="cast"');
    if (start < 0) return null;
    const ende = seite.indexOf('scroll-section', start + 30);
    const cast = seite.slice(start, ende < 0 ? undefined : ende);
    const zeilen = [...cast.matchAll(/class="d-flex justify-content-between">\s*<p>([\s\S]*?)<\/p>\s*<div class="d-flex flex-column text-end">([\s\S]*?)<\/div>\s*<\/div>/g)]
        .map(z => {
            const vorher = cast.slice(0, z.index);
            const art = [...vorher.matchAll(/swiper-role-type-([A-Z]+)/g)].pop()?.[1];
            const namen = [...z[2].matchAll(/<(?:a|span)\b[^>]*>([\s\S]*?)<\/(?:a|span)>/g)].map(m => reinerText(m[1])).filter(Boolean);
            return { art, rolle: reinerText(z[1]), namen };
        });
    const leitung = (muster) => zeilen.filter(z => z.art === 'L' && muster.test(z.rolle)).flatMap(z => z.namen);
    const besetzung = zeilen
        .filter(z => z.art === 'K' && z.rolle && !GRUPPE.test(z.rolle))
        .flatMap(z => z.namen.map(name => ({ rolle: z.rolle, name })));
    const abend = {};
    const zeit = seite.match(/class="production-time">\s*(\d{1,2}:\d{2})/)?.[1];
    if (zeit) abend.zeit = zeit.padStart(5, '0');
    const dirigent = leitung(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigat$/i);
    // Auch "Inszenierung und Bühne" (La Bohème, Zeffirelli).
    const regie = leitung(REGIE);
    if (dirigent.length) abend.dirigent = dirigent.join(', ');
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.regie || abend.besetzung ? abend : null;
}

async function wienLesen() {
    const holen = async (pfad) => {
        const r = await fetch(WSO + pfad, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) throw new Error(`${WSO}${pfad}: HTTP ${r.status}`);
        return r.text();
    };
    const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna' }).format(new Date());
    const verzeichnis = werkVerzeichnis();
    const erste = await holen('/kalender/oper/');
    let seiten = 1;
    const termine = new Map();
    const aufnehmen = (html) => {
        for (const k of wienKalender(html)) {
            if (k.datum < heute) continue;
            const werk = verzeichnis.get(titelSchluessel(k.titel));
            if (!werk) continue;
            // Nur der Anfang des Nachnamens, wie bei Leipzig.
            const nachname = nachnameAnfang(werk.composer);
            if (k.komponist && nachname && !titelSchluessel(k.komponist).includes(nachname)) continue;
            termine.set(`${werk.id}|${k.datum}`, k.pfad);
        }
    };
    aufnehmen(erste);
    const diesMonat = heute.slice(0, 7);
    for (const { pfad, monat } of wienMonate(erste)) {
        if (monat <= diesMonat) continue;   // der laufende Monat ist die erste Seite
        await pause(1500);
        try { aufnehmen(await holen(pfad)); seiten++; } catch (e) { console.warn(e.message); }
    }
    const abende = {};
    for (const [schluessel, pfad] of termine) {
        await pause(1500);
        try {
            const abend = wienAbend(await holen(pfad));
            seiten++;
            if (abend) abende[schluessel] = abend;
        } catch (e) { console.warn(e.message); }
    }
    return { abende, seiten };
}

// ── Opernhaus Zürich ────────────────────────────────────────────────────

/**
 * Die Abende einer Stückseite aus ihren schema.org-Einträgen: je Vorstellung
 * ein "Event" mit startDate und performer (Name, description = Rolle oder
 * Aufgabe) – für genau diesen Abend, mit wechselndem Dirigat. Welche
 * Aufgaben Rollen sind, sagt die Besetzungsliste der Seite (bio-legend); das
 * Leitungsteam (Bühnenbild, Licht, Dramaturgie …) bleibt so draußen.
 */
export function zuerichAbende(html) {
    const seite = String(html ?? '');
    const rollen = new Set([...seite.matchAll(/<span class="function">([\s\S]*?)<\/span>/g)].map(m => reinerText(m[1])));
    const abende = new Map();
    for (const [, json] of seite.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        let e;
        try { e = JSON.parse(json); } catch { continue; }
        if (e?.['@type'] !== 'Event') continue;
        const m = String(e.startDate || '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
        if (!m || abende.has(m[1])) continue;
        // Im JSON stehen manche Zeichen noch als HTML ("Key&#039;mon Murrah").
        const mit = (e.performer || []).map(p => ({ aufgabe: reinerText(p.description), name: reinerText(p.name) })).filter(p => p.name);
        const team = (muster) => mit.filter(p => muster.test(p.aufgabe)).map(p => p.name);
        const besetzung = mit.filter(p => rollen.has(p.aufgabe) && !GRUPPE.test(p.aufgabe)).map(p => ({ rolle: p.aufgabe, name: p.name }));
        const abend = { zeit: m[2] };
        const dirigent = team(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$/i);
        const regie = team(REGIE);
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (abend.dirigent || abend.regie || abend.besetzung) abende.set(m[1], abend);
    }
    return [...abende].map(([datum, abend]) => ({ datum, abend }));
}

/** Die Stückseiten, auf die der Spielplan der App schon verlinkt – wie bei der Semperoper. */
async function zuerichLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'opernhaus-zuerich' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of zuerichAbende(await r.text())) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Oper Köln ───────────────────────────────────────────────────────────

/** Rollen und Namen aus einer Liste bko-role-grouped-roles (h3 oder h4 je Rolle). */
function koelnRollen(html) {
    return [...String(html ?? '').matchAll(/<h[34] class="bko-role-grouped-roles__title">([\s\S]*?)<\/h[34]>\s*<ul class="bko-role-grouped-roles__persons[^"]*"[^>]*>([\s\S]*?)<\/ul>/g)]
        .map(([, rolle, liste]) => ({
            rolle: reinerText(rolle),
            namen: [...liste.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => reinerText(m[1]).replace(/\s*\/$/, '').trim()).filter(Boolean),
            // Namen mit Schrägstrich dazwischen: noch offen, wer an diesem Abend singt.
            offen: /<span aria-hidden="true">\s*\/\s*<\/span>/.test(liste),
        }));
}

/**
 * Die Abende einer Stückseite: je Termin ein verborgener Block
 * (s-js-production-label) mit <time datetime="2027-05-02CEST18:00"> und der
 * Besetzung dieses Abends, darin auch die Musikalische Leitung. Die
 * Inszenierung steht einmal für die Produktion unter "Mitwirkende".
 * Steht eine Rolle mit Schrägstrich da ("Malcolm: Wesley Harrison / Geonmuk
 * Lim"), ist sie für diesen Abend noch offen und bleibt weg.
 */
export function koelnAbende(html) {
    const seite = String(html ?? '');
    const [kopf, ...termine] = seite.split('<div class="s-js-production-label">');
    const regie = koelnRollen(kopf.split('mitwirkende</h2>')[1] || '')
        // Auch "Inszenierung, Bühne und Kostüme" (Hoffmanns Erzählungen).
        .filter(r => REGIE.test(r.rolle)).flatMap(r => r.namen);
    const abende = new Map();
    for (const teil of termine) {
        const m = teil.match(/datetime="(\d{4}-\d{2}-\d{2})[A-Z]*(\d{2}:\d{2})/);
        if (!m || abende.has(m[1])) continue;
        const rollen = koelnRollen(teil.split('s-js-cast')[1] || '').filter(r => !r.offen && r.namen.length);
        const dirigent = rollen.filter(r => /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$/i.test(r.rolle)).flatMap(r => r.namen);
        const besetzung = rollen
            .filter(r => !/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$/i.test(r.rolle) && !REGIE.test(r.rolle) && !GRUPPE.test(r.rolle))
            .flatMap(r => r.namen.map(name => ({ rolle: r.rolle, name })));
        const abend = { zeit: m[2] };
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (abend.dirigent || besetzung.length) abende.set(m[1], abend);
    }
    return [...abende].map(([datum, abend]) => ({ datum, abend }));
}

/** Die Stückseiten, auf die der Spielplan der App schon verlinkt – wie bei der Semperoper. */
async function koelnLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'oper-koeln' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of koelnAbende(await r.text())) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Staatsoper Stuttgart ────────────────────────────────────────────────

/**
 * Die Vorstellungen einer Stückseite: je Termin eine Kennung, das Datum aus
 * dem Kalender-Link ("/kalender-eintrag/9567/ical-2027-01-12-9567.ics") und
 * die Uhrzeit. Dasselbe System wie die Komische Oper, nur andere Klassen.
 */
export function stuttgartTermine(html) {
    return String(html ?? '').split(/class="nextperformances__performance[\s"]/).slice(1).map(teil => {
        const ics = teil.match(/\/kalender-eintrag\/(\d+)\/ical-(\d{4}-\d{2}-\d{2})-\d+\.ics/);
        if (!ics) return null;
        const zeit = reinerText(teil.match(/class="nextperformances__time">([\s\S]*?)<\/div>/)?.[1]).match(/\d{1,2}:\d{2}/)?.[0];
        return { id: ics[1], datum: ics[2], zeit: zeit ? zeit.padStart(5, '0') : null };
    }).filter(Boolean);
}

/** Leitung und Rollen aus dem HTML von get-cast-and-crew: Zeilen "Rolle <b>Namen</b><br />". */
export function stuttgartBesetzung(html) {
    const spalte = (art) => {
        const teil = String(html ?? '').split(`nextperformances__${art}">`)[1]?.split('</div>')[0] || '';
        return teil.split(/<br\s*\/?>/).map(zeile => ({
            rolle: ohneTrennung(reinerText(zeile.split('<b>')[0])),
            namen: [...zeile.matchAll(/class="ci-\d+-\d+">([\s\S]*?)<\/(?:a|span)>/g)].map(n => ohneTrennung(reinerText(n[1]))).filter(Boolean),
        })).filter(z => z.rolle && z.namen.length);
    };
    return { team: spalte('crew'), rollen: spalte('cast') };
}

async function stuttgartLesen() {
    const basis = 'https://www.staatsoper-stuttgart.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'staatstheater-stuttgart' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const baselink = new URL(url).pathname;
        const besetzungen = [];
        for (const t of stuttgartTermine(await r.text())) {
            await pause(1000);
            const adresse = `${basis}/callbacks/get-cast-and-crew.json?performanceId=${encodeURIComponent(t.id)}&baselink=${encodeURIComponent(baselink)}`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json().catch(() => null);
            if (!d?.Html) continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...stuttgartBesetzung(d.Html) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Staatsoper Hannover ─────────────────────────────────────────────────

/**
 * Die Termine einer Stückseite: je Vorstellung ein <article class="further-event">
 * mit Datum und Beginn im aria-label ("Don Giovanni Samstag, 19. Juni 2027,
 * 19:30 – 22:30 Uhr, Opernhaus") und, aufklappbar, der Besetzung dieses
 * Abends als Paare person-role / person-names. Chor und Orchester stehen ohne
 * Rolle da und bleiben weg. Die Inszenierung steht nicht je Termin, sondern
 * einmal im Produktionsteam (<li class="person">) und gilt für alle Abende.
 */
export function hannoverAbende(html) {
    // Namen mit und ohne eigene Seite (Link): "Simon Yang," wie "<a …>Matteo Guerzè</a>,".
    const namenAus = (teil) => reinerText(teil).split(/\s*[,/]\s*/).map(n => n.trim()).filter(Boolean);
    const abende = [];
    const produktionsRegie = [...String(html ?? '').matchAll(/<li class="person">\s*<span class="person-role\s*">([\s\S]*?)<\/span>\s*<span class="person-names">([\s\S]*?)<\/span>/g)]
        // Auch "Nach einer Inszenierung von" (Hänsel und Gretel, eine alte Produktion).
        .filter(([, rolle]) => REGIE.test(reinerText(rolle)))
        .flatMap(([, , namen]) => namenAus(namen));
    for (const [, label, inhalt] of String(html ?? '').matchAll(/<article class="further-event[^"]*"[^>]*aria-label="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) {
        const text = entschluesseln(label);
        const m = text.match(/(\d{1,2})\.\s*([A-Za-zäÄ]+)\s+(\d{4})/);
        const monat = m && MONATE_LANG[m[2].toLowerCase()];
        if (!monat) continue;
        const zeit = text.match(/,\s*(\d{1,2}:\d{2})/)?.[1];
        const paare = [...inhalt.matchAll(/<span class="person-role\s*">([\s\S]*?)<\/span>\s*<span class="person-names">([\s\S]*?)<\/span>/g)]
            .map(([, rolle, namen]) => ({
                rolle: reinerText(rolle).replace(/:\s*$/, ''),
                namen: namenAus(namen),
            }))
            .filter(z => z.rolle && z.namen.length);
        const dirigent = paare.filter(z => /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle)).flatMap(z => z.namen);
        const eigeneRegie = paare.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen);
        const regie = eigeneRegie.length ? eigeneRegie : produktionsRegie;
        const besetzung = paare
            .filter(z => !/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle) && !REGIE.test(z.rolle) && !GRUPPE.test(z.rolle))
            .flatMap(z => z.namen.map(name => ({ rolle: z.rolle, name })));
        const abend = {};
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (abend.dirigent || abend.besetzung) abende.push({ datum: `${m[3]}-${monat}-${m[1].padStart(2, '0')}`, abend });
    }
    return abende;
}

async function hannoverLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'niedersaechsische-staatsoper' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of hannoverAbende(await r.text())) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Hessisches Staatstheater Wiesbaden ──────────────────────────────────

/** Die Vorstellungen einer Stückseite aus der Auswahl "Besetzung am …": Kennung, Datum, Beginn. */
export function wiesbadenTermine(html) {
    const seite = String(html ?? '');
    return {
        produktion: seite.match(/data-production-id="(\d+)"/)?.[1] || seite.match(/data-production="(\d+)"/)?.[1] || null,
        termine: [...seite.matchAll(/<option[^>]*value="(\d+)"[^>]*>\s*(\d{2})\.(\d{2})\.(\d{4})\s+(\d{1,2}:\d{2})\s*<\/option>/g)]
            .map(([, id, t, m, j, zeit]) => ({ id, datum: `${j}-${m}-${t}`, zeit: zeit.padStart(5, '0') })),
    };
}

/** Leitung (crewitem) und Rollen (ensembleitem) aus dem HTML der Schnittstelle /api/production/…/cast/…/. */
export function wiesbadenBesetzung(html) {
    const seite = String(html ?? '');
    const team = [...seite.matchAll(/productioncastandcrew__crewrole">([\s\S]*?)<\/h4>\s*<div class="productioncastandcrew__crewnames">([\s\S]*?)<\/div>/g)]
        .map(([, rolle, namen]) => ({
            rolle: reinerText(rolle).replace(/:\s*$/, ''),
            namen: [...namen.matchAll(/>([^<>]+)<\/(?:a|span)>/g)].map(n => reinerText(n[1])).filter(Boolean),
        })).filter(z => z.rolle && z.namen.length);
    const jeRolle = new Map();
    for (const [, rolle, name] of seite.matchAll(/ensembleitem__textitem--colored">([\s\S]*?)<\/div>\s*<div class="ensembleitem__textitem">([\s\S]*?)<\/div>/g)) {
        const r = reinerText(rolle).replace(/:\s*$/, '');
        const n = reinerText(name);
        if (!r || !n) continue;
        jeRolle.set(r, [...(jeRolle.get(r) || []), n]);
    }
    return { team, rollen: [...jeRolle].map(([rolle, namen]) => ({ rolle, namen })) };
}

async function wiesbadenLesen() {
    const basis = 'https://www.staatstheater-wiesbaden.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'wuerttembergische-staatstheater' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const { produktion, termine } = wiesbadenTermine(await r.text());
        if (!produktion) continue;
        const baseLink = new URL(url).pathname;
        const besetzungen = [];
        for (const t of termine) {
            await pause(1000);
            const adresse = `${basis}/api/production/${produktion}/cast/${t.id}/?baseLink=${encodeURIComponent(baseLink)}&scope=`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json().catch(() => null);
            if (typeof d?.castAndCrew !== 'string') continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...wiesbadenBesetzung(d.castAndCrew) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Nationaltheater Mannheim ─────────────────────────────────────────────

/** Die Vorstellungen einer Stückseite: Kennung und Datum aus dem Kalender-Link, Beginn aus der Zeile davor. */
export function mannheimTermine(html) {
    return String(html ?? '').split('class="productionnextperformances__item').slice(1).map(teil => {
        const ics = teil.match(/\/kalender-eintrag\/(\d+)\/ical-(\d{4}-\d{2}-\d{2})-\d+\.ics/);
        if (!ics) return null;
        const zeit = reinerText(teil.match(/class="productionnextperformances__date">([\s\S]*?)<\/div>/)?.[1]).match(/(\d{1,2}):(\d{2})/);
        return { id: ics[1], datum: ics[2], zeit: zeit ? `${zeit[1].padStart(2, '0')}:${zeit[2]}` : null };
    }).filter(Boolean);
}

/** Leitung und Rollen aus dem HTML von get-cast-and-crew-popup ("Abendbesetzung"). */
export function mannheimBesetzung(html) {
    const spalte = (art) => {
        const teil = String(html ?? '').split(`castandcrewpopup__${art}"`)[1]?.split(/castandcrewpopup__(?:cast|crew)"/)[0] || '';
        return [...teil.matchAll(/castandcrewpopup__role">([\s\S]*?)<\/span>\s*<span class="castandcrewpopup__names">([\s\S]*?)<\/span>\s*<\/div>/g)]
            .map(([, rolle, namen]) => ({
                rolle: ohneTrennung(reinerText(rolle)),
                namen: [...namen.matchAll(/class="ci-\d+-\d+">([\s\S]*?)<\/(?:a|span)>/g)].map(n => ohneTrennung(reinerText(n[1]))).filter(Boolean),
            }))
            .filter(z => z.rolle && z.namen.length);
    };
    return { team: spalte('crew'), rollen: spalte('cast') };
}

async function mannheimLesen() {
    const basis = 'https://www.nationaltheater-mannheim.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'nationaltheater-mannheim' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        // "/spielplan/aschenputtel/4520/" → "/spielplan/aschenputtel/", so wie die Seite es schickt.
        const baselink = new URL(url).pathname.replace(/\d+\/?$/, '');
        const besetzungen = [];
        for (const t of mannheimTermine(await r.text())) {
            await pause(1000);
            const adresse = `${basis}/callbacks/get-cast-and-crew-popup.json?performanceId=${encodeURIComponent(t.id)}&baselink=${encodeURIComponent(baselink)}`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json().catch(() => null);
            if (d?.ResultCode !== 'Ok' || !d.Html) continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...mannheimBesetzung(d.Html) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) abende[`${werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Volksoper Wien ──────────────────────────────────────────────────────

/** Kennungen der Vorstellungen einer Produktionsseite und die Regie aus dem Leitungsteam. */
export function volksoperSeite(html) {
    const seite = String(html ?? '');
    const regie = [...seite.matchAll(/<span class="role">([\s\S]*?)<\/span>\s*<span class="name">([\s\S]*?)<\/span>\s*(?=<\/p>|<span class="role">)/g)]
        .filter(([, rolle]) => REGIE.test(reinerText(rolle)))
        .flatMap(([, , namen]) => reinerText(namen).split(/\s*,\s*/).filter(Boolean));
    return { termine: [...new Set([...seite.matchAll(/data-event-id="(\d+)"/g)].map(m => m[1]))], regie: [...new Set(regie)] };
}

/** Ein Abend aus /rest/event-v3/get-besetzung: { datum, cast: { produktion: [{ name, info }] } }. */
export function volksoperAbend(daten, regie = []) {
    const datum = String(daten?.datum || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return null;
    const alle = Object.values(daten?.cast || {}).flat().map(x => ({ rolle: reinerText(x?.info), name: reinerText(x?.name) })).filter(x => x.name);
    const dirigent = alle.filter(x => /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(x.rolle)).map(x => x.name);
    const eigeneRegie = alle.filter(x => REGIE.test(x.rolle)).map(x => x.name);
    const besetzung = alle.filter(x => x.rolle && !/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(x.rolle) && !REGIE.test(x.rolle) && !GRUPPE.test(x.rolle));
    const abend = {};
    if (dirigent.length) abend.dirigent = [...new Set(dirigent)].join(', ');
    const r = eigeneRegie.length ? eigeneRegie : regie;
    if (r.length) abend.regie = [...new Set(r)].join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.besetzung ? { datum, abend } : null;
}

async function volksoperLesen() {
    const basis = 'https://www.volksoper.at';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'volksoper-wien' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const { termine, regie } = volksoperSeite(await r.text());
        for (const id of termine) {
            await pause(1000);
            const c = await fetch(`${basis}/rest/event-v3/get-besetzung?eventId=${encodeURIComponent(id)}`, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const a = volksoperAbend(await c.json().catch(() => null), regie);
            if (a) abende[`${werk}|${a.datum}`] = a.abend;
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Badisches Staatstheater Karlsruhe ───────────────────────────────────


/**
 * Die Besetzungsliste der Produktion: Rolle → volle Namen. Zweitbesetzungen
 * stehen in Folgezeilen ohne Rolle; danach kommen Chor und Orchester ohne
 * Rolle und das Leitungsteam.
 */
export function karlsruheListe(html) {
    const tabelle = String(html ?? '').split('<caption class="visually-hidden">Besetzung</caption>')[1]?.split('</table>')[0] || '';
    const liste = new Map();
    let rolle = null;
    for (const [, th, td] of tabelle.matchAll(/<tr>\s*(?:<th[^>]*>([\s\S]*?)<\/th>|<td>\s*<\/td>)\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)) {
        if (th !== undefined) rolle = reinerText(th) || null;
        const name = ohneTitel(reinerText(td));
        if (!rolle || !name || /^\s*$/.test(name)) { if (th === undefined && !/\S/.test(name)) rolle = null; continue; }
        liste.set(rolle, [...(liste.get(rolle) || []), name]);
    }
    return liste;
}

/**
 * Die Abschnitte der Besetzungsliste bei einem Abend aus mehreren Werken:
 * eine Zeile in Großbuchstaben ohne Namen ("IL TABARRO") beginnt einen
 * Abschnitt. [{ titel, rollen: Set }], leer ohne solche Zeilen.
 */
export function karlsruheTeile(html) {
    const tabelle = String(html ?? '').split('<caption class="visually-hidden">Besetzung</caption>')[1]?.split('</table>')[0] || '';
    const teile = [];
    for (const [, th, td] of tabelle.matchAll(/<tr>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g)) {
        const text = reinerText(th);
        if (!text) continue;
        if (!reinerText(td) && /\p{Lu}/u.test(text) && text === text.toUpperCase()) teile.push({ titel: text, rollen: new Set() });
        else teile.at(-1)?.rollen.add(text);
    }
    return teile;
}

/**
 * Die Rollen eines Abends nach Werken getrennt: Map Werk-Id → Rollenpaare.
 * Die Paare stehen in der Reihenfolge der Werke; eine Rolle, die in zwei
 * Werken vorkommt, gehört zum ersten Werk ab dem zuletzt erkannten.
 */
function nachTeilen(paare, teile, werke) {
    const werkVon = teile.map(t => werke.find(w => titelSchluessel(operas.find(o => o.id === w)?.title) === titelSchluessel(t.titel)) ?? null);
    const je = new Map(werkVon.filter(Boolean).map(w => [w, []]));
    let ab = 0;
    for (const p of paare) {
        let i = teile.findIndex((t, n) => n >= ab && t.rollen.has(p.rolle));
        if (i < 0) i = teile.findIndex(t => t.rollen.has(p.rolle));
        if (i < 0 || !werkVon[i]) continue;
        ab = i;
        je.get(werkVon[i]).push(p);
    }
    return je;
}

/**
 * Die Termine der Stückseite mit der Besetzung je Abend. Dort stehen nur
 * Nachnamen ("ML Willig; Rosalinde von Eisenstein: Ks. Schlingensiepen,
 * Adele, deren Kammerzofe: Taratorkina, …"); die vollen Namen kommen aus der
 * Besetzungsliste. Wer dort nicht steht und nur mit Nachnamen genannt ist,
 * bleibt weg – ein halber Name wäre eine falsche Person.
 *
 * Seit 2.12.2026 zusätzlich das Ensemble des Hauses (karlsruheEnsemble):
 * Dirigiert ein Kapellmeister, der nicht in der Besetzungsliste steht
 * ("ML Barile" bei Rigoletto, die Liste nennt nur Johannes Willig), kommt
 * der volle Name von dort – aber nur, wenn genau eine Person passt.
 *
 * Termine ohne Besetzung tragen manchmal nur "18:30 Einführung"; Uhrzeiten
 * werden vor dem Zerlegen entfernt, sonst wäre "18" eine Rolle und
 * "30 Einführung" ein Sänger.
 *
 * @param {number} spielzeit  das Jahr, in dem die Spielzeit beginnt (Termine ohne Jahr)
 * @param {string[]} [ensemble]  volle Namen aus /ensemble/
 */
export function karlsruheAbende(html, spielzeit, ensemble = [], werke = []) {
    const seite = String(html ?? '');
    // Ein Abend aus mehreren Werken (Il trittico, Premiere 3.7.2027): die
    // Liste ist in Abschnitte je Werk geteilt, die Zeile eines Abends nicht.
    const abschnitte = werke.length > 1 ? karlsruheTeile(seite) : [];
    const sammel = abschnitte.length > 1 ? werke.find(w => ENTHAELT[w]) ?? null : null;
    const liste = karlsruheListe(seite);
    const alle = [...new Set([...liste.values()].flat())];
    const schluessel = (t) => titelSchluessel(ohneTitel(t));
    const voll = (kurz, bevorzugt = []) => {
        const k = schluessel(kurz);
        if (!k) return null;
        const passt = (n) => { const s = schluessel(n); return s === k || s.endsWith(` ${k}`); };
        const treffer = [...new Set([...bevorzugt.filter(passt), ...alle.filter(passt)])];
        if (treffer.length) return treffer[0];
        const imHaus = [...new Set(ensemble.map(ohneTitel).filter(passt))];
        if (imHaus.length === 1) return imHaus[0];
        return /\s/.test(ohneTitel(kurz).trim()) ? ohneTitel(kurz).trim() : null;
    };
    const aus = (muster) => [...liste].filter(([r]) => muster.test(r)).flatMap(([, n]) => n);
    const dirigenten = aus(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
    const regie = aus(REGIE);
    const abende = [];
    for (const [, tag, monat, zeit, zeile] of seite.matchAll(/<b>[A-Za-zäöüÄÖÜ]+,\s*(\d{1,2})\.(\d{1,2})\.<\/b>,\s*(\d{1,2}:\d{2})[\s\S]*?<span class="small">([\s\S]*?)<\/span>/g)) {
        const text = reinerText(zeile).replace(/\b\d{1,2}[:.]\d{2}\b(\s*Uhr)?/g, ' ').trim();
        const [vorne, hinten = ''] = text.includes(';') ? text.split(/;\s*/, 2) : ['', text];
        const ml = vorne.match(/^ML\s+(.+)$/i)?.[1];
        // "Rolle: Name, Rolle, mit Komma: Name, …" – Namen enthalten kein Komma, Rollen schon.
        const teile = hinten.split(/:\s*/);
        const paare = [];
        for (let i = 1; i < teile.length; i++) {
            const rolle = i === 1 ? teile[0].trim() : teile[i - 1].slice(teile[i - 1].indexOf(',') + 1).trim();
            const wert = i === teile.length - 1 ? teile[i] : teile[i].split(',')[0];
            paare.push({ rolle, kurz: wert.trim() });
        }
        const besetzung = paare
            .filter(p => /\p{L}/u.test(p.rolle) && !GRUPPE.test(p.rolle))
            .map(p => ({ rolle: p.rolle, name: voll(p.kurz, liste.get(p.rolle) || []) }))
            .filter(p => p.name && !/\d/.test(p.name));
        const m = Number(monat);
        const abend = { zeit: zeit.padStart(5, '0') };
        const dirigent = ml ? voll(ml, dirigenten) : null;
        if (dirigent) abend.dirigent = dirigent;
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        const datum = `${m >= 8 ? spielzeit : spielzeit + 1}-${String(m).padStart(2, '0')}-${tag.padStart(2, '0')}`;
        if (abschnitte.length > 1) {
            for (const [werk, paare] of nachTeilen(besetzung, abschnitte, werke)) {
                const teil = abendGeordnet({ ...abend, besetzung: paare });
                if (teil.dirigent || teil.besetzung) abende.push({ datum, werk, abend: teil });
            }
            if (sammel && (abend.dirigent || abend.besetzung)) abende.push({ datum, werk: sammel, abend });
        } else if (abend.dirigent || abend.besetzung) {
            abende.push(werke.length > 1 ? { datum, werk: werke.at(-1), abend } : { datum, abend });
        }
    }
    return abende;
}

/** Die vollen Namen der Ensembleseite (<a href="ensemble/id/4774/">Giuseppe Barile</a>). */
export function karlsruheEnsemble(html) {
    return [...new Set([...String(html ?? '').matchAll(/<a href="[^"]*ensemble\/id\/\d+\/?">([^<]+)<\/a>/g)]
        .map(([, name]) => ohneTitel(reinerText(name))).filter(n => /\s/.test(n)))];
}

async function karlsruheLesen() {
    const seiten = [...seitenMitWerken('badisches-staatstheater')];
    const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    const spielzeit = Number(heute.slice(0, 4)) - (Number(heute.slice(5, 7)) >= 8 ? 0 : 1);
    const abende = {};
    let ensemble = [];
    const e = await fetch('https://staatstheater-karlsruhe.de/ensemble/', { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
    if (e.ok) ensemble = karlsruheEnsemble(await e.text()); else console.warn(`Karlsruhe Ensemble: HTTP ${e.status}`);
    await pause(1500);
    for (const [url, werke] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const { datum, werk, abend } of karlsruheAbende(await r.text(), spielzeit, ensemble, werke)) abende[`${werk ?? werke[0]}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Deutsches Nationaltheater Weimar ────────────────────────────────────

/** Zeilen "Rolle: Name, Name<br>" eines Besetzungsblocks; Zeilen ohne Doppelpunkt sind Chor und Orchester. */
function weimarZeilen(html) {
    return String(html ?? '').split(/<br\s*\/?>/).map(zeile => {
        const text = reinerText(zeile);
        const i = text.indexOf(':');
        if (i < 1) return null;
        return { rolle: text.slice(0, i).trim(), namen: text.slice(i + 1).split(/\s*[,/]\s*/).map(n => n.trim()).filter(Boolean) };
    }).filter(z => z && z.namen.length);
}

/**
 * Die Abende einer Stückseite: eine Auswahl der Termine (<option value="Kennung">8.01.2027</option>)
 * und je Kennung ein Block data-ter-pid mit der Besetzung dieses Abends. Die
 * Regie steht im Abschnitt "Team", nicht in den Blöcken der Abende.
 */
export function weimarAbende(html) {
    const seite = String(html ?? '');
    const daten = new Map([...seite.matchAll(/<option value="(\d+)">\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*<\/option>/g)]
        .map(([, id, t, m, j]) => [id, `${j}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`]));
    const bloecke = new Map([...seite.matchAll(/<div data-ter-pid="(\d+)" class="castList"[^>]*>([\s\S]*?)<\/div>/g)].map(([, id, inhalt]) => [id, weimarZeilen(inhalt)]));
    // Die Regie steht im Abschnitt "Team" (id="accTeam"), nicht in den Blöcken der Abende.
    const team = weimarZeilen(seite.split('id="accTeam"')[1]?.split('</p>')[0] || '');
    const alleZeilen = [...bloecke.values()].flat().concat(team);
    const regie = [...new Set(alleZeilen.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen))];
    const abende = [];
    for (const [id, datum] of daten) {
        const zeilen = bloecke.get(id);
        if (!zeilen?.length) continue;
        const dirigent = zeilen.filter(z => /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle)).flatMap(z => z.namen);
        const besetzung = zeilen
            .filter(z => !/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle) && !REGIE.test(z.rolle) && !GRUPPE.test(z.rolle))
            .flatMap(z => z.namen.map(name => ({ rolle: z.rolle, name })));
        const abend = {};
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (abend.dirigent || abend.besetzung) abende.push({ datum, abend });
    }
    return abende;
}

async function weimarLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'dnt-weimar' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    for (const [url, werk] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const zeiten = spielplan.find(e => e.haus === 'dnt-weimar' && e.werk === werk)?.zeiten || {};
        for (const { datum, abend } of weimarAbende(await r.text())) {
            const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
            abende[`${werk}|${datum}`] = zeit ? { zeit: zeit.padStart(5, '0'), ...abend } : abend;
        }
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Bühnen Halle (Oper Halle) ───────────────────────────────────────────

/**
 * Die Besetzungsliste der Produktion: je Rolle die Personen, und bei denen,
 * die nur an einzelnen Abenden dabei sind, diese Abende ("30.10.", ohne Jahr).
 */
export function halleListe(html) {
    return String(html ?? '').split('class="grid-x grid-margin-x cast-item"').slice(1).map(teil => {
        const rolle = reinerText(teil.match(/<span class="cell medium-6 role">([\s\S]*?)<\/span>/)?.[1]);
        const personen = teil.split('class="name-set__person"').slice(1).map(p => ({
            name: reinerText(p.match(/class="name"[^>]*>([\s\S]*?)<\/(?:a|span)>/)?.[1]),
            tage: [...(p.split('class="dates"')[1] || '').matchAll(/<li>\s*(\d{1,2})\.(\d{1,2})\.\s*<\/li>/g)].map(([, t, m]) => `${m.padStart(2, '0')}-${t.padStart(2, '0')}`),
        })).filter(p => p.name);
        return { rolle, personen };
    }).filter(z => z.rolle && z.personen.length);
}

/**
 * Die Abende einer Produktion: termine aus dem Spielplan der App (mit Jahr),
 * die Besetzung aus der Liste. Wer Termine hat, singt nur an diesen; wer
 * keine hat, an allen. Stehen für eine Rolle mehrere ohne Termine da, ist
 * offen, wer singt – die Rolle bleibt weg.
 */
export function halleAbende(html, termine = [], zeiten = {}) {
    const liste = halleListe(html);
    const fuer = (personen, datum) => {
        const tag = datum.slice(5);
        const mitTag = personen.filter(p => p.tage.includes(tag));
        if (mitTag.length) return mitTag.map(p => p.name);
        const ohne = personen.filter(p => !p.tage.length);
        return ohne.length === 1 ? [ohne[0].name] : [];
    };
    return termine.map(datum => {
        const wer = (muster) => liste.filter(z => muster.test(z.rolle)).flatMap(z => fuer(z.personen, datum));
        const dirigent = wer(/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i);
        const regie = wer(REGIE);
        const besetzung = liste
            .filter(z => !/^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle) && !REGIE.test(z.rolle) && !GRUPPE.test(z.rolle) && !HALLE_TEAM.test(z.rolle))
            .flatMap(z => fuer(z.personen, datum).map(name => ({ rolle: z.rolle, name })));
        const abend = {};
        const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        if (dirigent.length) abend.dirigent = dirigent.join(', ');
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

// Das Leitungsteam steht in Halle in derselben Liste wie die Rollen.
const HALLE_TEAM = /^(co-)?(bühne|bühnenbild|kostüm|kostümbild|kostüme|video|licht|dramaturgie|choreografie|choreographie|studienleitung|einstudierung|choreinstudierung|chorleitung|szenische|regieassistenz|abendspielleitung|inspizienz|soufflage)/i;

async function halleLesen() {
    const seiten = spielplan.filter(e => e.haus === 'oper-halle' && e.url);
    const abende = {};
    for (const e of seiten) {
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of halleAbende(await r.text(), e.termine, e.zeiten || {})) abende[`${e.werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Staatstheater Braunschweig ──────────────────────────────────────────

const BS = 'https://staatstheater-braunschweig.de';

/** Die Termine der Stückseite: [{ datum, zeit, pfad }] – pfad ist die Seite des Abends. */
export function braunschweigTermine(html) {
    return String(html ?? '').split('<div class="production-eventlist-item">').slice(1).map(eintrag => {
        const d = eintrag.match(/production-eventlist-date">\s*[A-Za-z]{2}\s+(\d{2})\.(\d{2})\.(\d{4})/);
        const z = eintrag.match(/production-eventlist-date">\s*(\d{1,2}):(\d{2})\s*</);
        const pfad = eintrag.match(/href="(\/produktion\/[^"]+)"[^>]*>\s*Details/)?.[1];
        if (!d || !pfad) return null;
        return { datum: `${d[3]}-${d[2]}-${d[1]}`, zeit: z ? `${z[1].padStart(2, '0')}:${z[2]}` : null, pfad };
    }).filter(Boolean);
}

/** Die Besetzung auf der Seite eines Abends: { datum, abend } – oder null ohne "Besetzung am …". */
export function braunschweigAbend(html) {
    const block = String(html ?? '').split('class="production-castlist"')[1]?.split('castlist-spacer-bottom')[0] || '';
    const d = block.match(/<h3>\s*Besetzung\s+am\s+(\d{2})\.(\d{2})\.(\d{4})\s*<\/h3>/);
    if (!d) return null;
    const spalten = block.split(/<div class="col-md-6 castlist-casts[^"]*"\s*>/).slice(1);
    const team = weimarZeilen(spalten[0]);
    const rollen = weimarZeilen(spalten.slice(1).join(''));
    const dirigent = team.filter(z => /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo))?$|^dirigent/i.test(z.rolle)).flatMap(z => z.namen);
    const regie = team.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen);
    const besetzung = rollen
        .filter(z => z.namen.length === 1 && !GRUPPE.test(z.rolle) && !/^band$/i.test(z.rolle))
        .map(z => ({ rolle: z.rolle, name: z.namen[0] }));
    const abend = {};
    if (dirigent.length === 1) abend.dirigent = dirigent[0];
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.besetzung) return null;
    return { datum: `${d[3]}-${d[2]}-${d[1]}`, abend };
}

async function braunschweigLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'staatstheater-braunschweig' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    const holen = async (url) => {
        abrufe++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); return null; }
        return r.text();
    };
    for (const [url, werk] of seiten) {
        const stueck = await holen(url);
        if (!stueck) continue;
        for (const termin of braunschweigTermine(stueck)) {
            await pause(1000);
            const seite = await holen(BS + termin.pfad);
            const a = seite && braunschweigAbend(seite);
            // Nur wenn die Seite wirklich diesen Abend meint.
            if (!a || a.datum !== termin.datum) continue;
            abende[`${werk}|${a.datum}`] = termin.zeit ? { zeit: termin.zeit, ...a.abend } : a.abend;
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Aalto-Theater Essen ─────────────────────────────────────────────────

/** Die Termine der Stückseite: [{ produktion, id, datum, zeit }]. */
export function essenTermine(html) {
    return String(html ?? '').split(/<div class="nextperformance nextperformance--/).slice(1).map(teil => {
        const beginn = teil.match(/itemprop="startDate" content="(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
        const produktion = teil.match(/js-marker-cast-loader" data-production="(\d+)"/)?.[1];
        const id = teil.match(/data-performance="(\d+)">\s*Besetzung einblenden/)?.[1];
        if (!beginn || !produktion || !id) return null;
        return { produktion, id, datum: beginn[1], zeit: beginn[2] };
    }).filter(Boolean);
}

/** Leitung und Rollen aus dem HTML der Schnittstelle: Spalte "Team" und Spalte "Besetzung". */
export function essenBesetzung(html) {
    const spalten = String(html ?? '').split('<div class="productioncastandcrew__col">').slice(1);
    const zeilen = (teil) => [...teil.matchAll(/productioncastandcrew__role">([\s\S]*?)<\/div>\s*<div class="productioncastandcrew__names">([\s\S]*?)<\/div>/g)]
        .map(([, rolle, namen]) => ({
            rolle: ohneTrennung(reinerText(rolle)),
            namen: [...namen.matchAll(/>([^<>]+)<\/(?:a|span)>/g)].map(n => ohneTitel(ohneTrennung(reinerText(n[1])))).filter(Boolean),
        }))
        .filter(z => z.rolle && z.namen.length);
    const kopf = (teil) => reinerText(teil.match(/productioncastandcrew__colheadline">([\s\S]*?)<\/h5>/)?.[1]);
    return {
        team: spalten.filter(t => /^team$/i.test(kopf(t))).flatMap(zeilen),
        // Mehrere Namen bei einer Rolle (Silvio in Cav/Pag): am Abend noch offen.
        rollen: spalten.filter(t => /^besetzung$/i.test(kopf(t))).flatMap(zeilen).filter(z => z.namen.length === 1),
    };
}

async function essenLesen() {
    const basis = 'https://www.theater-essen.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'theater-essen' && e.url).map(e => [e.url, e.werk])).entries()];
    const abende = {};
    let abrufe = 0;
    // Cavalleria und Pagliacci teilen sich eine Seite: beide Werke bekommen den Abend.
    const werkeJeSeite = new Map();
    for (const e of spielplan.filter(e => e.haus === 'theater-essen' && e.url)) werkeJeSeite.set(e.url, [...(werkeJeSeite.get(e.url) || []), e.werk]);
    for (const [url] of seiten) {
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const baseLink = new URL(url).pathname;
        const besetzungen = [];
        for (const t of essenTermine(await r.text())) {
            await pause(1000);
            const adresse = `${basis}/api/production/${t.produktion}/cast/${t.id}/?baseLink=${encodeURIComponent(baseLink)}`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json().catch(() => null);
            if (typeof d?.castAndCrew !== 'string') continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...essenBesetzung(d.castAndCrew) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) {
            for (const werk of werkeJeSeite.get(url) || []) abende[`${werk}|${datum}`] = abend;
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Festspielhaus Baden-Baden ───────────────────────────────────────────

// Leitungsteam ohne Dirigat und Regie: fällt aus der Besetzung.
const BB_TEAM = /bühne|kostüm|licht|video|choreo|dramaturg|einstudierung|ausstattung|mitarbeit|assistenz|klangregie|sounddesign|illustration|silhouette|animation/i;
// Ohne eigenes Ensemble leitet oft eine Person Musik und Szene zugleich
// ("Musikalische Leitung und Inszenierung"), konzertante Abende haben eine
// "Szenische Gestaltung".
const BB_DIRIGAT = /^musikalische leitung(?:\s*(?:,|und|&)\s*(?:hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo|inszenierung|regie))?$|^dirigent/i;
const BB_REGIE = /^szenische (?:gestaltung|einrichtung)|und (?:inszenierung|regie)$/i;

/**
 * Eine Abendseite: Datum und Beginn aus dem schema.org-Eintrag, Mitwirkende
 * aus der Liste "Name – Rolle" (<strong>Name</strong><span>Rolle</span>, bei Namen mit
 * eigener Seite steckt <strong> in einem <button>).
 * Mehrere Namen für eine Rolle: am Abend noch offen, die Rolle bleibt weg.
 */
export function badenBadenAbend(html) {
    const seite = String(html ?? '');
    const beginn = seite.match(/"@type":"Event"[\s\S]*?"startDate":"(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (!beginn) return null;
    const zeilen = [...seite.matchAll(/<li class="event-role__item"[^>]*>\s*(?:<button[^>]*>\s*)?<strong[^>]*>([\s\S]*?)<\/strong>\s*(?:<\/button>\s*)?(?:<span[^>]*>([\s\S]*?)<\/span>)?/g)]
        .map(([, name, rolle]) => ({ name: reinerText(name), rolle: reinerText(rolle || '') }))
        // Knabenchöre singen oft die drei Knaben: eine Gruppe, keine Person.
        .filter(z => z.name && z.rolle && !/knaben|chor|orchest|ensemble|kinder/i.test(z.name));
    const jeRolle = new Map();
    for (const z of zeilen) jeRolle.set(z.rolle, [...(jeRolle.get(z.rolle) || []), z.name]);
    const dirigent = zeilen.filter(z => BB_DIRIGAT.test(z.rolle)).map(z => z.name);
    const regie = zeilen.filter(z => REGIE.test(z.rolle) || BB_REGIE.test(z.rolle)).map(z => z.name);
    const besetzung = [...jeRolle]
        .filter(([rolle, namen]) => namen.length === 1 && !BB_DIRIGAT.test(rolle) && !/^musikalische leitung/i.test(rolle) && !REGIE.test(rolle) && !BB_REGIE.test(rolle) && !BB_TEAM.test(rolle) && !GRUPPE.test(rolle))
        .map(([rolle, [name]]) => ({ rolle, name }));
    const abend = { zeit: beginn[2] };
    if (dirigent.length === 1) abend.dirigent = dirigent[0];
    if (regie.length) abend.regie = [...new Set(regie)].join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.besetzung) return null;
    return { datum: beginn[1], abend };
}

async function badenBadenLesen() {
    const basis = 'https://www.festspielhaus.de';
    const eintraege = spielplan.filter(e => e.haus === 'festspielhaus-baden-baden' && e.url);
    // Jeder Abend hat seine eigene Seite (/de/programm/beethoven-fidelio/89, /90, …);
    // das Werk ergibt sich aus dem Namen der Seite, wie ihn der Spielplan kennt.
    const werkJeName = new Map(eintraege.map(e => [new URL(e.url).pathname.split('/')[3], e.werk]));
    const r = await fetch(`${basis}/de/programm?genre=2`, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
    if (!r.ok) throw new Error(`Opernübersicht: HTTP ${r.status}`);
    const seiten = [...new Set([...(await r.text()).matchAll(/href="(\/de\/programm\/([a-z0-9-]+)\/\d+)"/g)]
        .filter(([, , name]) => werkJeName.has(name)).map(([, pfad]) => pfad))];
    // Was der Spielplan sonst kennt (Ergänzungen von Hand), auch.
    for (const e of eintraege) { const p = new URL(e.url).pathname; if (!seiten.includes(p)) seiten.push(p); }
    const abende = {};
    for (const pfad of seiten) {
        await pause(1500);
        const s = await fetch(basis + pfad, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!s.ok) { console.warn(`${pfad}: HTTP ${s.status}`); continue; }
        const a = badenBadenAbend(await s.text());
        if (a) abende[`${werkJeName.get(pfad.split('/')[3])}|${a.datum}`] = a.abend;
    }
    return { abende, seiten: seiten.length + 1 };
}

// ── Grand Théâtre de Genève ─────────────────────────────────────────────

const MOIS = { janvier: '01', 'février': '02', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06', juillet: '07', 'août': '08', aout: '08', septembre: '09', octobre: '10', novembre: '11', 'décembre': '12', decembre: '12' };
const GTG_REGIE = /^mise en sc[eè]ne/i;
const GTG_DIRIGAT = /^direction musicale/i;
const GTG_TEAM = /^(direction|mise en sc|sc[ée]nograph|costume|lumi[eè]re|dramaturg|chor[ée]graph|vid[ée]o|collaboration|d[ée]cor|assistan|conception|r[ée]alisation|cr[ée]ation)/i;

/** "13, 15 et 31 décembre 2026, 2 janvier 2027" → ['2026-12-13', '2026-12-15', '2026-12-31', '2027-01-02'] */
export function genfDaten(text) {
    const daten = [];
    let offen = [];
    for (const [, zahl, mois, jahr] of String(text ?? '').matchAll(/(\d{1,2})(?:er)?|([a-zéû]+)\s+(\d{4})/gi)) {
        if (zahl) { offen.push(zahl); continue; }
        const m = MOIS[mois.toLowerCase()];
        if (!m) { offen = []; continue; }
        daten.push(...offen.map(t => `${jahr}-${m}-${t.padStart(2, '0')}`));
        offen = [];
    }
    return daten;
}

/**
 * Die Abende einer Stückseite: unter DISTRIBUTION zuerst das Leitungsteam,
 * dann die Rollen, je Zeile "<strong>Rolle</strong> Name". Singen mehrere,
 * stehen ihre Termine in Klammern ("Philippe Sly (13, 15 … décembre 2026) |
 * Jared Mac Werlein (18, 28 décembre 2026)"); wer ohne Termine dabeisteht,
 * singt die übrigen – sind es zwei ohne Termine, bleibt die Rolle offen.
 *
 * @param {string[]} termine  die Termine aus dem Spielplan der App
 * @param {Record<string,string>} zeiten
 */
export function genfAbende(html, termine = [], zeiten = {}) {
    const seite = String(html ?? '');
    const block = seite.split('<strong>DISTRIBUTION</strong>')[1]?.split(/Avec le soutien|<div class="item/)[0] || '';
    const absaetze = [...block.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => m[1]);
    const zeilen = (absatz) => absatz.split(/<br\s*\/?>/).map(z => {
        const rolle = reinerText(z.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] || '');
        const text = reinerText(z.replace(/<strong>[\s\S]*?<\/strong>/, ''));
        return rolle && text ? { rolle, text } : null;
    }).filter(Boolean);
    // Leitungsteam und Rollen stehen mal in getrennten Absätzen, mal in einem.
    const alle = absaetze.flatMap(zeilen);
    const team = alle.filter(z => GTG_TEAM.test(z.rolle));
    const rollen = alle.filter(z => !GTG_TEAM.test(z.rolle));
    const dirigent = team.filter(z => GTG_DIRIGAT.test(z.rolle)).map(z => z.text);
    const regie = team.filter(z => GTG_REGIE.test(z.rolle)).map(z => z.text);
    // Je Rolle: wer an welchem Abend singt.
    const jeAbend = new Map(termine.map(t => [t, []]));
    for (const { rolle, text } of rollen) {
        const teile = text.split(/\s*\|\s*|,\s*(?=[A-ZÀ-Ý][^,()]*\()/).map(t => t.trim()).filter(Boolean);
        const mit = teile.map(t => ({ name: t.replace(/\s*\([^)]*\)\s*$/, '').trim(), daten: genfDaten(t.match(/\(([^)]*)\)/)?.[1] || '') }));
        const datiert = mit.filter(m => m.daten.length);
        const ohne = mit.filter(m => !m.daten.length);
        for (const t of termine) {
            const da = datiert.filter(m => m.daten.includes(t));
            const wer = da.length === 1 ? da[0].name : (!da.length && ohne.length === 1 ? ohne[0].name : null);
            if (wer && !/[()\d]/.test(wer)) jeAbend.get(t).push({ rolle, name: wer });
        }
    }
    return termine.map(datum => {
        const abend = {};
        const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        if (dirigent.length === 1) abend.dirigent = dirigent[0];
        if (regie.length) abend.regie = regie.join(', ');
        if (jeAbend.get(datum).length) abend.besetzung = jeAbend.get(datum);
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function genfLesen() {
    const seiten = spielplan.filter(e => e.haus === 'grand-theatre-geneve' && e.url);
    const abende = {};
    for (const e of seiten) {
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of genfAbende(await r.text(), e.termine, e.zeiten || {})) abende[`${e.werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Oper Graz ───────────────────────────────────────────────────────────

const GRAZ_MONATE = { jan: '01', 'jän': '01', feb: '02', 'mär': '03', mrz: '03', apr: '04', mai: '05', jun: '06', jul: '07', aug: '08', sep: '09', okt: '10', nov: '11', dez: '12' };
const GRAZ_TEAM = /^(bühne|kostüm|licht|dramaturg|chor|kinderchor|singschul|choreo|video|einstudierung|ausstattung|mitarbeit|assistenz)/i;

/** "Dez: 2, 4, 10, Jan: 8" → die passenden Termine aus dem Spielplan der App. */
export function grazDaten(text, termine = []) {
    const tage = [];
    let monat = null;
    for (const teil of String(text ?? '').split(/,\s*/)) {
        const m = teil.trim().match(/^(?:(\p{L}+)\.?:\s*)?(\d{1,2})$/u);
        if (!m) continue;
        if (m[1]) monat = GRAZ_MONATE[m[1].slice(0, 3).toLowerCase()] || null;
        if (monat) tage.push(`${monat}-${m[2].padStart(2, '0')}`);
    }
    return termine.filter(t => tage.includes(t.slice(5)));
}

/** Wer an einem Termin dran ist: eindeutig datiert, sonst der einzige ohne Termine, sonst niemand. */
function amTermin(teile, termin) {
    const da = teile.filter(t => t.daten.includes(termin));
    const ohne = teile.filter(t => !t.daten.length);
    if (da.length === 1) return da[0].name;
    return !da.length && ohne.length === 1 ? ohne[0].name : null;
}

/**
 * Eine Produktionsseite der Oper Graz: "Besetzung" mit Leitungsteam
 * (ul.leading-team) und Rollen (ul.artists), je Zeile "Rolle: Name". Singen
 * mehrere, stehen ihre Termine dahinter: "Hanna Park (Jan: 8, 14) /
 * Katharina Melnikova (Dez: 2, 4)". Die Termine kommen aus dem Spielplan.
 */
export function grazAbende(html, termine = [], zeiten = {}) {
    const zeilen = [...String(html ?? '').matchAll(/<ul class="(leading-team|artists) nlist">([\s\S]*?)<\/ul>/g)]
        .flatMap(([, art, ul]) => [...ul.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) => {
            const rolle = reinerText(li.match(/<span class="role">([\s\S]*?)<\/span>/)?.[1] || '').replace(/\s*:\s*$/, '');
            const teile = li.replace(/<span class="role">[\s\S]*?<\/span>/, '').split(/\s\/\s/).map(t => ({
                name: reinerText(t.replace(/\([^)]*\)/g, '')),
                daten: grazDaten(reinerText(t).match(/\(([^)]*)\)/)?.[1] || '', termine),
            })).filter(t => t.name);
            return { team: art === 'leading-team', rolle, teile };
        }))
        .filter(z => z.rolle && z.teile.length);
    return termine.map(datum => {
        const abend = {};
        const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        const regie = [];
        const besetzung = [];
        for (const z of zeilen) {
            const wer = amTermin(z.teile, datum);
            if (!wer) continue;
            if (/^musikalische leitung/i.test(z.rolle)) { if (z.team) abend.dirigent = wer; }
            else if (/^(inszenierung|regie)/i.test(z.rolle)) regie.push(wer);
            else if (!z.team && !GRAZ_TEAM.test(z.rolle) && !GRUPPE.test(z.rolle)) besetzung.push({ rolle: z.rolle, name: wer });
        }
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function grazLesen() {
    const seiten = spielplan.filter(e => e.haus === 'oper-graz' && e.url);
    const abende = {};
    for (const e of seiten) {
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of grazAbende(await r.text(), e.termine, e.zeiten || {})) abende[`${e.werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Tiroler Landestheater Innsbruck ─────────────────────────────────────

const INNSBRUCK_TEAM = /bühne|kostüm|licht|video|choreo|dramaturg|einstudierung|ausstattung|mitarbeit|assistenz|spielleitung/i;

/** Die Auswahl der Abende auf der Produktionsseite: <option value="63056">5.6.27</option>. */
export function innsbruckTermine(html) {
    return [...String(html ?? '').matchAll(/<option value="(\d+)"[^>]*>\s*(\d{1,2})\.(\d{1,2})\.(\d{2})\s*</g)]
        .map(([, id, t, m, j]) => ({ id, datum: `20${j}-${m.padStart(2, '0')}-${t.padStart(2, '0')}` }));
}

/** Die Besetzung eines Abends (das "template" aus /api/activity/casts): Rolle über den Namen. */
export function innsbruckAbend(template) {
    const zeilen = [...String(template ?? '').matchAll(/<div class="production__cast-role">\s*<span class="text text--label">([\s\S]*?)<\/span>[\s\S]*?<span class="production__cast-role-names">([\s\S]*?)<\/span>\s*<\/div>/g)]
        .map(([, rolle, namen]) => {
            const verlinkt = [...namen.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(m => reinerText(m[1]));
            return { rolle: reinerText(rolle), namen: (verlinkt.length ? verlinkt : reinerText(namen).split(/\s*,\s*/)).filter(Boolean) };
        })
        .filter(z => z.rolle && z.namen.length);
    const abend = {};
    const dirigat = zeilen.find(z => /^musikalische leitung$|^dirigent/i.test(z.rolle));
    if (dirigat?.namen.length === 1) abend.dirigent = dirigat.namen[0];
    const regie = zeilen.filter(z => /^(regie|inszenierung)$/i.test(z.rolle)).flatMap(z => z.namen);
    if (regie.length) abend.regie = regie.join(', ');
    const besetzung = zeilen
        .filter(z => z.namen.length === 1 && !/^musikalische leitung|^dirigent|^regie$|^inszenierung$/i.test(z.rolle)
            && !INNSBRUCK_TEAM.test(z.rolle) && !GRUPPE.test(z.rolle))
        .map(z => ({ rolle: z.rolle, name: z.namen[0] }));
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.besetzung ? abend : null;
}

async function innsbruckLesen() {
    const eintraege = spielplan.filter(e => e.haus === 'tiroler-landestheater' && e.url);
    const abende = {};
    let abrufe = 0;
    for (const e of eintraege) {
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        await pause(1500);
        for (const { id, datum } of innsbruckTermine(await r.text())) {
            if (!(e.termine || []).includes(datum)) continue;
            // Dieselbe Abfrage, die die Seite beim Wechsel des Datums stellt.
            const a = await fetch('https://www.landestheater.at/api/activity/casts', {
                method: 'POST',
                headers: { 'User-Agent': KENNUNG, 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ data: { productionId: '', activityId: id, format: 'template', allCasts: false } }),
            });
            abrufe++;
            await pause(1500);
            if (!a.ok) { console.warn(`Innsbruck ${e.werk} ${datum}: HTTP ${a.status}`); continue; }
            const abend = innsbruckAbend((await a.json())?.template);
            if (!abend) continue;
            const zeit = String(e.zeiten?.[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
            abende[`${e.werk}|${datum}`] = zeit ? { zeit: zeit.padStart(5, '0'), ...abend } : abend;
        }
    }
    return { abende, seiten: abrufe };
}

// ── Theater Bielefeld ───────────────────────────────────────────────────

const BIELEFELD_TEAM = /bühne|kostüm|licht|video|choreo|dramaturg|einstudierung|ausstattung|mitarbeit|assistenz|pädagog|betreuung|director|spielleitung/i;
// Mehrere Dirigate ohne Angabe, wer wann dirigiert: dann bleibt das Pult leer.
const BIELEFELD_DIRIGAT = /musikalische leitung|dirigat|dirigent/;
const KLEINE_WOERTER = new Set(['der', 'die', 'das', 'des', 'dem', 'den', 'und', 'von', 'vom', 'zu', 'zur', 'zum', 'im', 'in', 'am', 'an', 'aus', 'auf', 'mit', 'als', 'of', 'the', 'and', 'de', 'di', 'del', 'della', 'la', 'le', 'il', 'du', 'et']);

/** Bielefeld schreibt Rollen klein ("königin der nacht"); groß wie überall sonst: "Königin der Nacht". */
export function rolleGross(rolle) {
    return String(rolle ?? '').replace(/\s*\/\s*/g, ' / ').trim().split(' ')
        .map((w, i) => (i && KLEINE_WOERTER.has(w) ? w : w.replace(/^([("„]?)(\p{L})/u, (_, vor, b) => vor + b.toLocaleUpperCase('de'))))
        .join(' ');
}

/**
 * Eine Stückseite des Theaters Bielefeld: "Auf der Bühne" und "Das Team" als
 * Kacheln (Name, darunter die Rolle klein geschrieben). Singen zwei eine
 * Rolle, steht beim Termin "Heute als Pamina und Papagena: Mayan Goldenfeld".
 * Die Termine kommen aus dem Spielplan der App.
 */
export function bielefeldAbende(html, termine = [], zeiten = {}) {
    const seite = String(html ?? '');
    const kacheln = (ueberschrift) => {
        const i = seite.search(new RegExp(`>\\s*${ueberschrift}\\s*<`));
        if (i < 0) return [];
        return [...seite.slice(i).split('</section>')[0].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) => {
            const teile = entschluesseln(li.replace(/<[^>]+>/g, '|')).split('|').map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
            return teile.length >= 2 ? { name: teile.slice(0, -1).join(''), rolle: teile.at(-1) } : null;
        }).filter(Boolean);
    };
    const alle = [...kacheln('Auf der Bühne'), ...kacheln('Das Team')];
    const jeRolle = new Map();
    for (const { name, rolle } of alle) jeRolle.set(rolle.toLowerCase(), [...(jeRolle.get(rolle.toLowerCase()) || []), name]);
    // "Heute als …" je Termin: hinter jedem Datum bis zum nächsten.
    const text = entschluesseln(seite.replace(/<[^>]+>/g, '\n'));
    const heute = new Map();
    let datum = null;
    for (const zeile of text.split('\n').map(z => z.trim()).filter(Boolean)) {
        const d = zeile.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (d) { datum = `${d[3]}-${d[2]}-${d[1]}`; continue; }
        const h = zeile.match(/^Heute als (.+?):\s*(.+)$/);
        if (h && datum) heute.set(datum, [...(heute.get(datum) || []), { rolle: h[1].toLowerCase(), name: h[2].trim() }]);
    }
    return termine.map(datum => {
        const abend = {};
        const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        const regie = [];
        const besetzung = [];
        const pult = [...new Set([...jeRolle].filter(([rolle]) => BIELEFELD_DIRIGAT.test(rolle)).flatMap(([, namen]) => namen))];
        if (pult.length === 1) abend.dirigent = pult[0];
        for (const [rolle, namen] of jeRolle) {
            if (BIELEFELD_DIRIGAT.test(rolle)) continue;
            const angesagt = (heute.get(datum) || []).find(h => h.rolle === rolle)?.name;
            const wer = angesagt || (namen.length === 1 ? namen[0] : null);
            if (!wer) continue;
            if (/^(inszenierung|regie)$/.test(rolle)) regie.push(wer);
            else if (!BIELEFELD_TEAM.test(rolle) && !GRUPPE.test(rolle) && !/^die drei knaben$/.test(rolle)) besetzung.push({ rolle: rolleGross(rolle), name: wer });
        }
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function bielefeldLesen() {
    const seiten = spielplan.filter(e => e.haus === 'theater-bielefeld' && e.url);
    const abende = {};
    for (const e of seiten) {
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        for (const { datum, abend } of bielefeldAbende(await r.text(), e.termine, e.zeiten || {})) abende[`${e.werk}|${datum}`] = abend;
        await pause(1500);
    }
    return { abende, seiten: seiten.length };
}

// ── Bühnen Bern ─────────────────────────────────────────────────────────

const BERN = 'https://www.buehnenbern.ch';
const BERN_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)/i;

/** Die Stückseiten aus der Übersicht der Sparte Oper (/buhnen-bern/oper/). */
export function bernStuecke(html) {
    return [...new Set([...String(html ?? '').matchAll(/href="(\/spielplan\/programm\/[a-z0-9-]+\/)"/g)].map(m => m[1]))];
}

/**
 * Ein Abschnitt der Stückseite nach seiner Überschrift ("Ensemble",
 * "Produktionsteam", "Spieldaten"). Nicht nach der id: bei Cavalleria/Pagliacci
 * heißt auch das Produktionsteam id="ensemble".
 */
function bernAbschnitt(seite, ueberschrift) {
    return seite.split(/<div id="[a-z]+" class="cp-mob-only-acc-item/).slice(1)
        .find(teil => reinerText(teil.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1]) === ueberschrift) || '';
}

/** Bei Doppelabenden (Cavalleria/Pagliacci) je Werk ein Teil mit Überschrift, sonst einer ohne. */
function bernTeile(abschnitt) {
    const teile = abschnitt.split(/<div class="cp-accordion-item-inner[^"]*"[^>]*>/).slice(1);
    if (!teile.length) return [{ titel: null, html: abschnitt }];
    return teile.map(t => ({ titel: reinerText(t.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]), html: t }));
}

/**
 * Eine Stückseite der Bühnen Bern: Ensemble (Name, darunter die Rolle) und
 * Produktionsteam, bei Doppelabenden je Werk. Die Auswahl "Vorstellung,
 * 10. Dezember 2026" trägt je Termin eine Nummer; mit ?activityId=<Nummer>
 * liefert das Haus die Seite mit der Besetzung dieses Abends.
 */
export function bernSeite(html) {
    const seite = String(html ?? '');
    const titel = reinerText(seite.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
    const termine = [];
    for (const [, id, text] of seite.matchAll(/<option value="(\d+)"[^>]*>\s*Vorstellung,\s*([^<]+?)\s*<\/option>/g)) {
        const m = text.match(/^(\d{1,2})\.\s*(\p{L}+)\s+(\d{4})$/u);
        const monat = m && MONATE_LANG[m[2].toLowerCase()];
        if (monat && !termine.some(t => t.id === id)) termine.push({ id, datum: `${m[3]}-${monat}-${m[1].padStart(2, '0')}` });
    }
    // Spieldaten: "So 03.01.2027 11:00 Stadttheater Oper Matinee zu …". Eine
    // Matinee steht auch in der Auswahl als "Vorstellung" – sie ist keine.
    const zeiten = {};
    const matinee = new Set();
    const kalender = reinerText(bernAbschnitt(seite, 'Spieldaten'));
    const daten = [...kalender.matchAll(/(\d{2})\.(\d{2})\.(\d{4}) (\d{1,2}:\d{2})/g)];
    daten.forEach((m, k) => {
        const [, t, mo, j, zeit] = m;
        const datum = `${j}-${mo}-${t}`;
        const eintrag = kalender.slice(m.index + m[0].length, daten[k + 1]?.index);
        if (/\b(Matinee|Einführungsmatinee|Werkstatt)\b/i.test(eintrag)) { matinee.add(datum); return; }
        zeiten[datum] ??= zeit.padStart(5, '0');
    });
    for (const datum of Object.keys(zeiten)) matinee.delete(datum);
    const team = bernTeile(bernAbschnitt(seite, 'Produktionsteam'));
    const teile = bernTeile(bernAbschnitt(seite, 'Ensemble')).map((teil, i) => {
        const besetzung = [...teil.html.matchAll(/<h3 class="name">([\s\S]*?)<\/h3>\s*<p class="function">([\s\S]*?)<\/p>/g)]
            .map(([, name, rolle]) => ({ name: reinerText(name), rolle: reinerText(rolle) }))
            // Kinder aus dem Kinderchor in kleinen Rollen ("Mael S. (Kinderchor der
            // Bühnen Bern)") bekommen keine Personenseite.
            .filter(b => b.name && b.rolle && !GRUPPE.test(b.rolle) && !/\([^)]*kinder/i.test(b.name));
        const leute = [...((team.find(t => t.titel && t.titel === teil.titel) || team[i] || team[0])?.html || '')
            .matchAll(/<h3 class="function">([\s\S]*?)<\/h3>\s*<a [^>]*class="h3 name"[^>]*>([\s\S]*?)<\/a>/g)]
            .map(([, funktion, name]) => ({ funktion: reinerText(funktion), name: reinerText(name) }));
        const pult = [...new Set(leute.filter(l => BERN_DIRIGAT.test(l.funktion)).map(l => l.name))];
        const regie = [...new Set(leute.filter(l => REGIE.test(l.funktion)).map(l => l.name))];
        return { titel: teil.titel || titel, dirigent: pult.length === 1 ? pult[0] : null, regie: regie.join(', ') || null, besetzung };
    });
    return { titel, termine: termine.filter(t => !matinee.has(t.datum)), zeiten, teile };
}

/** Ein Teil der Seite als Abend der App. */
export function bernAbend(teil, zeit) {
    const abend = {};
    if (zeit) abend.zeit = zeit;
    if (teil.dirigent) abend.dirigent = teil.dirigent;
    if (teil.regie) abend.regie = teil.regie;
    if (teil.besetzung.length) abend.besetzung = teil.besetzung;
    return abend.dirigent || abend.besetzung ? abend : null;
}

async function bernLesen() {
    const verzeichnis = werkVerzeichnis();
    const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());
    const holen = async (pfad) => {
        const r = await fetch(BERN + pfad, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        await pause(1500);
        if (!r.ok) throw new Error(`${pfad}: HTTP ${r.status}`);
        return r.text();
    };
    const imSpielplan = new Map(spielplan.filter(e => e.haus === 'buehnen-bern').map(e => [e.werk, new Set(e.termine)]));
    const stuecke = bernStuecke(await holen('/buhnen-bern/oper/'));
    const abende = {};
    for (const pfad of stuecke) {
        const seite = bernSeite(await holen(pfad));
        // Welche Teile sind Werke, die die App in Bern führt?
        const werke = seite.teile.map(t => verzeichnis.get(titelSchluessel(t.titel))?.id);
        if (!werke.some(w => imSpielplan.has(w))) continue;
        for (const { id, datum } of seite.termine) {
            if (datum < heute || !werke.some(w => imSpielplan.get(w)?.has(datum))) continue;
            const tag = bernSeite(await holen(`${pfad}?activityId=${id}`));
            tag.teile.forEach((teil, i) => {
                const werk = werke[i];
                const abend = imSpielplan.get(werk)?.has(datum) && bernAbend(teil, seite.zeiten[datum]);
                if (abend) abende[`${werk}|${datum}`] = abend;
            });
        }
    }
    return { abende, seiten: stuecke.length };
}

// ── Theater Krefeld und Mönchengladbach ─────────────────────────────────

const KREFELD = 'https://theater-kr-mg.de';
const KREFELD_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)/i;

/** Die Stückseiten aus dem Spielplan: /spielplan/<stück>/. */
export function krefeldStuecke(html) {
    return [...new Set([...String(html ?? '').matchAll(/href="https?:\/\/(?:www\.)?theater-kr-mg\.de(\/spielplan\/[a-z0-9-]+\/)"/g)].map(m => m[1]))];
}

/** Welches Werk eine Stückseite ist, aus der Adresse: der längste bekannte Titel darin. */
export function krefeldWerk(pfad, kandidaten, verzeichnis) {
    const s = ` ${titelSchluessel(pfad.split('/').filter(Boolean).pop().replace(/-/g, ' '))} `;
    let treffer = null;
    for (const [schluessel, werk] of verzeichnis) {
        if (kandidaten.has(werk.id) && s.includes(` ${schluessel} `) && (!treffer || schluessel.length > treffer.schluessel.length)) treffer = { schluessel, werk };
    }
    return treffer?.werk.id || null;
}

/**
 * Eine Stückseite in Krefeld/Mönchengladbach: "Leitung" (Name, darunter die
 * Aufgabe) und je Termin ein Knopf "Tagesbesetzung anzeigen" mit einer
 * Nummer; die Tagesbesetzung selbst kommt von admin-ajax.php.
 */
export function krefeldSeite(html) {
    const seite = String(html ?? '');
    const leitung = [];
    const i = seite.search(/members__division-title[^>]*>\s*Leitung\s*</);
    if (i >= 0) {
        const abschnitt = seite.slice(i).split('</section>')[0];
        for (const [, art] of abschnitt.matchAll(/<article class="member-teaser[\s\S]*?>([\s\S]*?)<\/article>/g)) {
            const name = reinerText(art.match(/member-teaser__title[^>]*>([\s\S]*?)<\/h3>/)?.[1]);
            const funktion = reinerText(art.match(/member-teaser__subtitle[^>]*>([\s\S]*?)<\/p>/)?.[1]);
            if (name && funktion) leitung.push({ name, funktion });
        }
    }
    const pult = [...new Set(leitung.filter(l => KREFELD_DIRIGAT.test(l.funktion)).map(l => l.name))];
    const regie = [...new Set(leitung.filter(l => REGIE.test(l.funktion)).map(l => l.name))];
    const termine = [...seite.matchAll(/data-modal-action="get_performance_cast" data-modal-args='\{"id":(\d+)\}'[\s\S]*?<time[^>]*datetime="(\d{4}-\d{2}-\d{2}) (\d{1,2}:\d{2})"/g)]
        .map(([, id, datum, zeit]) => ({ id, datum, zeit: zeit.padStart(5, '0') }));
    return { dirigent: pult.length === 1 ? pult[0] : null, regie: regie.join(', ') || null, termine };
}

/**
 * Die Tagesbesetzung (Antwort von get_performance_cast): Name und Rolle. Steht
 * der Abend noch nicht fest, kommt die ganze Besetzung mit allen Zweitbesetzungen
 * ("Schaunard" zweimal) – solche Rollen bleiben weg, bis das Haus entscheidet.
 */
export function krefeldTagesbesetzung(html) {
    const alle = [...String(html ?? '').matchAll(/<strong class="t-strong">([\s\S]*?)<\/strong>\s*<span class="member-teaser__subtitle[^"]*">([\s\S]*?)<\/span>/g)]
        .map(([, name, rolle]) => ({ name: reinerText(name), rolle: reinerText(rolle) }))
        .filter(b => b.name && b.rolle && !GRUPPE.test(b.rolle));
    // "Benoit / Alcindor" und "Alcindor" mit zwei Namen widersprechen sich ebenso.
    const teile = (rolle) => rolle.toLowerCase().split(/\s*\/\s*/);
    const strittig = (b) => alle.some(x => x.name !== b.name && teile(x.rolle).some(t => teile(b.rolle).includes(t)));
    return alle.filter((b, i) => !strittig(b) && alle.findIndex(x => x.rolle === b.rolle) === i);
}

async function krefeldLesen() {
    const verzeichnis = werkVerzeichnis();
    const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    const holen = async (adresse) => {
        const r = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        await pause(1500);
        if (!r.ok) throw new Error(`${adresse}: HTTP ${r.status}`);
        return r.text();
    };
    const imSpielplan = new Map(spielplan.filter(e => e.haus === 'theater-krefeld-mg').map(e => [e.werk, new Set(e.termine)]));
    const stuecke = krefeldStuecke(await holen(`${KREFELD}/spielplan/`));
    const abende = {};
    let seiten = 0;
    for (const pfad of stuecke) {
        const werk = krefeldWerk(pfad, imSpielplan, verzeichnis);
        if (!werk) continue;
        seiten++;
        const seite = krefeldSeite(await holen(KREFELD + pfad));
        for (const { id, datum, zeit } of seite.termine) {
            if (datum < heute || !imSpielplan.get(werk).has(datum)) continue;
            const frage = new URLSearchParams({ action: 'get_performance_cast', args: JSON.stringify({ id: Number(id) }) });
            const besetzung = krefeldTagesbesetzung(await holen(`${KREFELD}/wp-admin/admin-ajax.php?${frage}`));
            const abend = { zeit };
            if (seite.dirigent) abend.dirigent = seite.dirigent;
            if (seite.regie) abend.regie = seite.regie;
            if (besetzung.length) abend.besetzung = besetzung;
            if (abend.dirigent || abend.besetzung) abende[`${werk}|${datum}`] = abend;
        }
    }
    return { abende, seiten };
}

// ── Staatstheater am Gärtnerplatz ───────────────────────────────────────
//
// Jede Vorstellung hat ihre eigene Adresse: die Stückseite mit
// ?ID_Vorstellung=N. Dort steht "Besetzung am TT.MM.JJJJ", darunter Paare aus
// <span class="function"> (Aufgabe oder Partie) und <span class="person">.
// Das Leitungsteam kommt zuerst, nach einem <br /> folgen die Partien. Ohne
// Vorstellungsnummer zeigt die Seite alle Sängerinnen und Sänger einer Partie
// nebeneinander – daraus ließe sich kein Abend ablesen.

const GTP = 'https://www.gaertnerplatztheater.de/de/';

/** Die Vorstellungen einer Stückseite: [{ id, datum, zeit }], jede einmal. */
export function gaertnerplatzTermine(html) {
    const termine = new Map();
    for (const m of String(html ?? '').matchAll(/\?ID_Vorstellung=(\d+)"[^>]*aria-label="[^"]*\bam (\d{2})\.(\d{2})\.(\d{2})(?: (\d{1,2}):(\d{2}))?/g)) {
        const [, id, t, mo, j, h, min] = m;
        if (!termine.has(id)) termine.set(id, { id, datum: `20${j}-${mo}-${t}`, zeit: h ? `${h.padStart(2, '0')}:${min}` : null });
    }
    return [...termine.values()];
}

/** Paare aus Aufgabe und Namen in einem Stück HTML: [{ rolle, namen }]. */
function gaertnerplatzPaare(html) {
    return String(html ?? '').split('class="function ').slice(1).map(teil => {
        const rolle = reinerText(teil.match(/^[^>]*>([\s\S]*?)<\/span>/)?.[1]);
        const person = teil.match(/class="person[^"]*">([\s\S]*?)<\/span>/)?.[1] ?? '';
        const verlinkt = [...person.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(m => reinerText(m[1])).filter(Boolean);
        const namen = verlinkt.length ? verlinkt : reinerText(person).split(/\s*[,/]\s*/).filter(Boolean);
        return { rolle, namen };
    }).filter(z => z.rolle && z.namen.length);
}

/** Die Besetzung auf der Seite einer Vorstellung: { datum, abend } – oder null ohne "Besetzung am …". */
export function gaertnerplatzAbend(html) {
    const text = String(html ?? '');
    const d = text.match(/>\s*Besetzung\s*(?:<[^>]+>\s*)*am (\d{2})\.(\d{2})\.(\d{4})/);
    if (!d) return null;
    const block = text.slice(d.index).split(/id="termineBox"/)[0];
    const trenner = block.search(/<br\s*\/?>/);
    const team = gaertnerplatzPaare(trenner > 0 ? block.slice(0, trenner) : '');
    const rollen = gaertnerplatzPaare(trenner > 0 ? block.slice(trenner) : block);
    const dirigent = team.filter(z => /^(dirigat|musikalische leitung)$/i.test(z.rolle)).flatMap(z => z.namen);
    const regie = team.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen);
    // Die drei Knaben der Zauberflöte singen hier Kinder (Solisten aus
    // Knabenchören); Kinder bekommen keine Personenseite.
    const besetzung = rollen
        .filter(z => z.namen.length === 1 && !GRUPPE.test(z.rolle) && !/^(erster|zweiter|dritter) knabe$/i.test(z.rolle))
        .map(z => ({ rolle: z.rolle, name: z.namen[0] }));
    const abend = {};
    if (dirigent.length === 1) abend.dirigent = dirigent[0];
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.besetzung) return null;
    return { datum: `${d[3]}-${d[2]}-${d[1]}`, abend };
}

async function gaertnerplatzLesen() {
    const heute = new Date().toISOString().slice(0, 10);
    const eintraege = spielplan.filter(e => e.haus === 'gaertnerplatztheater' && e.url);
    const abende = {};
    let seiten = 0;
    const holen = async (url) => {
        seiten++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); return null; }
        return r.text();
    };
    for (const e of eintraege) {
        const stueck = await holen(e.url);
        await pause(1200);
        if (!stueck) continue;
        // Nur Abende, die auch in der App stehen; vergangene fragt der Lauf nicht mehr ab.
        for (const t of gaertnerplatzTermine(stueck).filter(t => t.datum >= heute && e.termine.includes(t.datum))) {
            const seite = await holen(`${e.url}?ID_Vorstellung=${t.id}`);
            await pause(1200);
            const a = seite && gaertnerplatzAbend(seite);
            // Nur wenn die Seite wirklich diesen Abend meint.
            if (!a || a.datum !== t.datum) continue;
            abende[`${e.werk}|${a.datum}`] = t.zeit ? { zeit: t.zeit, ...a.abend } : a.abend;
        }
    }
    return { abende, seiten };
}

// ── Theater Bonn ────────────────────────────────────────────────────────
//
// Der Kalender lädt seine Abende als JSON nach (event.json, 20 je Seite).
// Jeder Abend trägt im Feld Ensemble die Besetzung genau dieses Abends –
// Gruppen "Performers" (Partien), "Ensembles" (Chor, Orchester) und
// "Management_team_…" (Leitung). Hinweis von Jonas, 3.12.2026; die
// Stückseiten selbst liefen vorher in eine Weiterleitungsschleife.
// DateFrom ist der Beginn der ganzen Serie; das Datum des Abends steht in
// EventDateYear/DateMonthNum/EventDateDay.

const BONN = 'https://theater-bonn.de';
// Musikerinnen und Musiker auf der Bühne (La Bohème: Trommel, Flöte, Trompete).
const BONN_INSTRUMENT = /^(trommel|flöte|piccolo|trompete|posaune|horn|klarinette|oboe|fagott|harfe|gitarre|mandoline|violine|geige|bratsche|cello|kontrabass|schlagzeug|pauke|klavier|orgel|akkordeon|banda|bühnenmusik)/i;

const bonnName = (html) => reinerText(String(html ?? '').replace(/<span class="person-suffix">[\s\S]*?<\/span>/g, ''));

/** Ein Abend aus event.json: { titel, datum, zeit, abend } – oder null. */
export function bonnAbend(e) {
    if (!e || e.IsCancled) return null;
    const datum = `${e.EventDateYear}-${String(e.DateMonthNum).padStart(2, '0')}-${String(e.EventDateDay).padStart(2, '0')}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return null;
    const z = String(e.DateTimeStart ?? '').trim().match(/^(\d{1,2})[.:](\d{2})$/);
    const zeilen = (e.Ensemble || []).flatMap(g => (g.Persons || []).map(p => ({
        gruppe: String(g.GroupName || ''),
        rolle: reinerText(p.AssociatedRole),
        name: bonnName(p.Name),
    }))).filter(r => r.rolle && r.name);
    const team = zeilen.filter(r => /^management/i.test(r.gruppe));
    const dirigent = team.filter(r => /^(musikalische leitung|dirigent)/i.test(r.rolle)).map(r => r.name);
    const regie = team.filter(r => REGIE.test(r.rolle)).map(r => r.name);
    // Die Knaben der Zauberflöte und den Hirten in Tosca singen in Bonn
    // Mitglieder des Kinder- und Jugendchors; Kinder bekommen keine Personenseite.
    const partien = zeilen.filter(r => /^performers$/i.test(r.gruppe) && !GRUPPE.test(r.rolle) && !BONN_INSTRUMENT.test(r.rolle)
        && !/^(\d\.|erster|zweiter|dritter) knabe$|^ein hirt$/i.test(r.rolle));
    // Eine Partie mit mehreren Namen ist für diesen Abend nicht entschieden.
    const anzahl = new Map();
    for (const r of partien) anzahl.set(r.rolle, (anzahl.get(r.rolle) || 0) + 1);
    const besetzung = partien.filter(r => anzahl.get(r.rolle) === 1).map(r => ({ rolle: r.rolle, name: r.name }));
    const abend = {};
    if (dirigent.length === 1) abend.dirigent = dirigent[0];
    if (regie.length) abend.regie = [...new Set(regie)].join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.besetzung) return null;
    return { titel: reinerText(e.Title), datum, zeit: z ? `${z[1].padStart(2, '0')}:${z[2]}` : null, abend };
}

async function bonnLesen() {
    const heute = new Date().toISOString().slice(0, 10);
    const verzeichnis = werkVerzeichnis();
    const inDerApp = spielplan.filter(e => e.haus === 'theater-bonn');
    const abende = {};
    let seiten = 0;
    for (let p = 1; p <= 30; p++) {
        const url = `${BONN}/de_DE/event.json?current_page=kalender&date_from=${heute}&location=alle&category=oper&status=alle&search=&p=${p}`;
        seiten++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); break; }
        const daten = await r.json();
        for (const e of daten.EventOverview || []) {
            const a = bonnAbend(e);
            const werk = a && verzeichnis.get(titelSchluessel(a.titel))?.id;
            // Nur Abende, die auch in der App stehen.
            if (!werk || !inDerApp.some(z => z.werk === werk && z.termine.includes(a.datum))) continue;
            abende[`${werk}|${a.datum}`] = a.zeit ? { zeit: a.zeit, ...a.abend } : a.abend;
        }
        if (daten.Pager?.IsLastPage || !(daten.EventOverview || []).length) break;
        await pause(1200);
    }
    return { abende, seiten };
}

// ── Theater Lübeck ──────────────────────────────────────────────────────
//
// Die Stückseite listet alle Termine (<div class="termin …">, Datum als
// "Fr 23/04/27 · 19.30 Uhr"), und unter jedem Termin klappt die
// Tagesbesetzung auf (id="tagesbesetzung_N"): zuerst das Dirigat, dann die
// Partien, je <span class="fw-bold">Partie</span><span>Name</span>. Die Regie
// steht nur einmal, im Team der Produktion.

/** Paare aus Aufgabe und Namen: [{ rolle, namen }]. */
function luebeckPaare(html) {
    return [...String(html ?? '').matchAll(/<span class="fw-bold">([\s\S]*?)<\/span>\s*<span>([\s\S]*?)<\/span>/g)].map(([, r, n]) => {
        const verlinkt = [...n.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(m => reinerText(m[1])).filter(Boolean);
        return { rolle: reinerText(r), namen: verlinkt.length ? verlinkt : reinerText(n).split(/\s*[,/]\s*/).filter(Boolean) };
    }).filter(z => z.rolle && z.namen.length);
}

/** Die Abende einer Stückseite: [{ datum, zeit, abend }]. */
export function luebeckAbende(html) {
    // Die Abschnitte "Termine" und "Besetzung" (Team der ganzen Produktion)
    // stehen je nach Stück in anderer Reihenfolge; jeder reicht bis zur
    // nächsten <h2>.
    const abschnitt = (name) => String(html ?? '').split(new RegExp(`<h2[^>]*>\\s*${name}\\s*</h2>`))[1]?.split(/<h2[\s>]/)[0] || '';
    const teile = abschnitt('Termine').split(/<div class="termin\b/);
    const team = luebeckPaare(abschnitt('Besetzung'));
    const regie = [...new Set(team.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen))];
    return teile.slice(1).map(teil => {
        const d = teil.match(/class="fs-4">\s*[A-Za-z]{2}\s+(\d{2})\/(\d{2})\/(\d{2})(?:\s*(?:&middot;|·)\s*(\d{1,2})\.(\d{2}))?/);
        const block = teil.split(/id="tagesbesetzung_\d+"[^>]*>/)[1];
        if (!d || !block) return null;
        const paare = luebeckPaare(block);
        const dirigent = paare.filter(z => /^(dirigat|musikalische leitung)$/i.test(z.rolle)).flatMap(z => z.namen);
        // Kinderrollen ("Floria, das Mädchen mit dem goldenen Ball" in Tosca,
        // Knaben, Hirt) bekommen keine Personenseite.
        const besetzung = paare
            .filter(z => z.namen.length === 1 && !/^(dirigat|musikalische leitung)$/i.test(z.rolle) && !GRUPPE.test(z.rolle) && !TEAM_ROLLE.test(z.rolle) && !REGIE.test(z.rolle)
                && !/\bmädchen\b|\bknabe\b|\bkind(er)?\b|^ein hirte?$/i.test(z.rolle))
            .map(z => ({ rolle: z.rolle, name: z.namen[0] }));
        const abend = {};
        if (dirigent.length === 1) abend.dirigent = dirigent[0];
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        if (!abend.dirigent && !abend.besetzung) return null;
        return { datum: `20${d[3]}-${d[2]}-${d[1]}`, zeit: d[4] ? `${d[4].padStart(2, '0')}:${d[5]}` : null, abend };
    }).filter(Boolean);
}

async function luebeckLesen() {
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'theater-luebeck' && e.url).map(e => [e.url, e])).values()];
    const abende = {};
    let abrufe = 0;
    for (const e of seiten) {
        abrufe++;
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        // Nur Abende, die auch in der App stehen (also keine Einführungen).
        for (const a of luebeckAbende(await r.text()).filter(a => e.termine.includes(a.datum))) {
            abende[`${e.werk}|${a.datum}`] = a.zeit ? { zeit: a.zeit, ...a.abend } : a.abend;
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Oper Chemnitz ───────────────────────────────────────────────────────
//
// Die Stückseite hat die Besetzung der ganzen Serie (section#content_besetzung):
// links das Team (cc_sp_personal), rechts die Partien (cc_sp_actors), je
// <div class="cc_role"> und <div class="cc_name">. Stehen mehrere Namen in
// einer Zeile, sagt eine Klammer, an welchen Abenden wer singt:
// "Menna Cazel (29.12.2026 / 16.01. / 28.02.2027)". Das Jahr steht nur am
// letzten Datum einer Gruppe; zwei Vorstellungen an einem Tag tragen die
// Uhrzeit dazu ("06.12., 14:00"). Mehrere Namen ohne Klammer heißt: im
// Wechsel, ohne dass man weiß wann – dann bleibt die Partie leer.
// robots.txt verlangt 5 Sekunden zwischen zwei Abrufen.

const CHEMNITZ_DIRIGAT = /^(musikalische leitung|nachdirigat|dirigat)$/i;

/**
 * "(29.12.2026 / 16.01. / 06.12., 14:00 / 28.02.2027" -> [{ datum, zeit }].
 * Das Jahr kommt vom nächsten Datum mit Jahr. Fehlt es ganz – "(06.12.,
 * 14:00)" –, steht statt des Jahres "????" und es zählen Tag und Monat.
 */
export function chemnitzDaten(klammer) {
    const teile = [...String(klammer ?? '').matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4})?(?:,\s*(\d{1,2})[:.](\d{2}))?/g)];
    // Rückwärts: jedes Datum ohne Jahr gehört zum Jahr des nächsten – außer
    // über einen Jahreswechsel ("06.12. / 10.01.2027": der 6.12. ist 2026).
    let jahr = null;
    let monatDanach = 13;
    const daten = [];
    for (let i = teile.length - 1; i >= 0; i--) {
        const [, t, m, j, h, min] = teile[i];
        if (j) jahr = Number(j);
        else if (jahr && Number(m) > monatDanach) jahr--;
        monatDanach = Number(m);
        daten.unshift({ datum: `${jahr || '????'}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`, zeit: h ? `${h.padStart(2, '0')}:${min}` : null });
    }
    return daten;
}

/** Zeilen eines Abschnitts: [{ rolle, namen: [{ name, daten: null | [{ datum, zeit }] }] }]. */
function chemnitzZeilen(html) {
    return [...String(html ?? '').matchAll(/<div class="cc_role">([\s\S]*?)<\/div>\s*<div class="cc_name">([\s\S]*?)<\/div>/g)].map(([, r, n]) => ({
        rolle: reinerText(r),
        namen: n.split(/<br\s*\/?>/i).map((stueck) => {
            const klammer = stueck.match(/\(([^)]*)\)?/);
            const name = echterName(reinerText(stueck.replace(/\([^)]*\)?/, '')));
            return name && !/^n\.\s*n\.?$/i.test(name) ? { name, daten: klammer ? chemnitzDaten(klammer[1]) : null } : null;
        }).filter(Boolean),
    })).filter(z => z.rolle && z.namen.length);
}

/** Steht der Name an diesem Abend auf der Bühne? Ohne Klammer: immer. */
const chemnitzDabei = (n, datum, zeit) => !n.daten || n.daten.some(d =>
    (d.datum === datum || (d.datum.startsWith('????') && d.datum.slice(4) === datum.slice(4))) && (!d.zeit || d.zeit === zeit));

/** Wer an diesem Abend auftritt; nur wenn es genau einer ist. */
function chemnitzWer(namen, datum, zeit) {
    const passt = namen.filter(n => chemnitzDabei(n, datum, zeit));
    return passt.length === 1 ? passt[0].name : null;
}

/**
 * Die Abende einer Stückseite für die Termine der App: [{ datum, abend }].
 * @param {string[]} termine  ISO-Daten aus dem Spielplan
 * @param {Object<string,string>} zeiten  Beginn je Datum, für Tage mit zwei Vorstellungen
 */
export function chemnitzAbende(html, termine, zeiten = {}) {
    const bereich = String(html ?? '').split('id="content_besetzung"')[1]?.split('</section>')[0] || '';
    const [teamHtml, rollenHtml] = bereich.split(/class="cc_partright"/);
    const team = chemnitzZeilen(teamHtml);
    const rollen = chemnitzZeilen(rollenHtml);
    const regie = [...new Set(team.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen.map(n => n.name)))];
    return termine.map((datum) => {
        const zeit = zeiten[datum]?.slice(0, 5) || null;
        const dirigent = [...new Set(team.filter(z => CHEMNITZ_DIRIGAT.test(z.rolle)).flatMap(z => z.namen)
            .filter(n => chemnitzDabei(n, datum, zeit)).map(n => n.name))];
        // Kinder (Edelknaben, Knaben) bekommen keine Personenseite, und
        // Tänzer ("Ein Tänzer" im Figaro) keine Stimme.
        const besetzung = rollen
            .filter(z => !GRUPPE.test(z.rolle) && !/knabe|\bkind(er)?\b|\bmädchen\b|tänzer/i.test(z.rolle))
            .map(z => ({ rolle: z.rolle, name: chemnitzWer(z.namen, datum, zeit) }))
            .filter(z => z.name && !/\b(chor|mitglieder|ensemble|statisterie|philharmonie)\b/i.test(z.name));
        const abend = {};
        if (dirigent.length === 1) abend.dirigent = dirigent[0];
        if (regie.length) abend.regie = regie.join(', ');
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

async function chemnitzLesen() {
    const heute = new Date().toISOString().slice(0, 10);
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'oper-chemnitz' && e.url).map(e => [e.url, e])).values()];
    const abende = {};
    let abrufe = 0;
    for (const e of seiten) {
        const termine = e.termine.filter(t => t >= heute);
        if (!termine.length) continue;
        if (abrufe) await pause(5000);
        abrufe++;
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        for (const a of chemnitzAbende(await r.text(), termine, e.zeiten || {})) abende[`${e.werk}|${a.datum}`] = a.abend;
    }
    return { abende, seiten: abrufe };
}

// ── Deutsche Oper am Rhein ──────────────────────────────────────────────

/** Die kommenden Termine der Stückseite: [{ id, datum, zeit }]. */
export function rheinTermine(html) {
    return String(html ?? '').split(/<div class="nextperformance[\s"]/).slice(1).map(teil => {
        const ics = teil.match(/\/kalender-eintrag\/(\d+)\/ical-(\d{4}-\d{2}-\d{2})-\d+\.ics/);
        if (!ics) return null;
        const zeit = reinerText(teil.match(/class="nextperformance__time">([\s\S]*?)<\/div>/)?.[1]).match(/\d{1,2}:\d{2}/)?.[0];
        return { id: ics[1], datum: ics[2], zeit: zeit ? zeit.padStart(5, '0') : null };
    }).filter(Boolean);
}

/** Leitung und Rollen aus der Antwort von get-cast-and-crew: { team, rollen } als [{ rolle, namen }]. */
export function rheinBesetzung({ CastHtml = '', CrewHtml = '' } = {}) {
    const zeilen = (html, art) => String(html ?? '').split(new RegExp(`<div class="${art}__item">`)).slice(1).map(item => ({
        rolle: ohneTrennung(reinerText(item.match(new RegExp(`class="${art}__role">([\\s\\S]*?)</div>`))?.[1])),
        namen: [...item.matchAll(/class="ci-\d+-\d+">([\s\S]*?)<\/(?:a|span)>/g)].map(n => ohneTrennung(reinerText(n[1]))).filter(Boolean),
    })).filter(z => z.rolle && z.namen.length);
    // Kinder ("Ein Junge" in La Bohème, Knaben, Hirtenknabe) bekommen keine
    // Personenseite, Tänzer keine Stimme.
    const rollen = zeilen(CastHtml, 'cast').filter(z => !/\bjunge\b|knabe|\bkind(er)?\b|\bmädchen\b|tänzer/i.test(z.rolle));
    return { team: zeilen(CrewHtml, 'crew'), rollen };
}

async function rheinLesen() {
    const basis = 'https://www.operamrhein.de';
    const seiten = [...new Map(spielplan.filter(e => e.haus === 'deutsche-oper-am-rhein' && e.url).map(e => [e.url, e])).values()];
    const abende = {};
    let abrufe = 0;
    for (const e of seiten) {
        if (abrufe) await pause(1500);
        const r = await fetch(e.url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        abrufe++;
        if (!r.ok) { console.warn(`${e.url}: HTTP ${r.status}`); continue; }
        const baselink = new URL(e.url).pathname;
        const besetzungen = [];
        // Nur Abende, die auch in der App stehen.
        for (const t of rheinTermine(await r.text()).filter(t => e.termine.includes(t.datum))) {
            await pause(1000);
            const adresse = `${basis}/callbacks/get-cast-and-crew.json?performanceId=${encodeURIComponent(t.id)}&baselink=${encodeURIComponent(baselink)}`;
            const c = await fetch(adresse, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
            abrufe++;
            if (!c.ok) continue;
            const d = await c.json().catch(() => null);
            if (d?.ResultCode !== 'Ok') continue;
            besetzungen.push({ datum: t.datum, zeit: t.zeit, ...rheinBesetzung(d) });
        }
        for (const { datum, abend } of komischeAbende(besetzungen)) abende[`${e.werk}|${datum}`] = abend;
    }
    return { abende, seiten: abrufe };
}

// ── Theater Dortmund ────────────────────────────────────────────────────
//
// Die Stückseite listet jeden Abend als <div class="dates-tile-column"
// id="event-N" data-button-state="…" data-start="<Unix-Zeit>">, darunter
// klappt die "Tagesaktuelle Besetzung am 5. Dezember 2026" auf
// (<div id="eventcast-N">): je <strong>Partie</strong> und verlinkte Namen,
// das Dirigat als "Musikalische Leitung" am Ende. Bei einem Doppelabend
// (Cavalleria / Gianni Schicchi) steht vor jedem Teil der Titel des Werks,
// ohne Namen. Abgesagte Abende (data-button-state="cancelled", "Fällt
// aus") zählen nicht. Die Regie steht nur einmal, im Team der Produktion.

const DO_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)$/i;
const DO_KIND = /\bmädchen\b|\bknabe\b|\bkind(er)?\b|^ein hirte?$/i;

/** Paare aus Aufgabe und Namen: [{ rolle, namen }], auch ohne Namen (Werktitel). */
function dortmundPaare(html) {
    return String(html ?? '').split(/<br\s*\/?>|<\/p>/i).map(stueck => {
        const m = stueck.match(/<strong[^>]*>([\s\S]*?)<\/strong>([\s\S]*)$/i);
        if (!m) return null;
        const verlinkt = [...m[2].matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(x => reinerText(x[1])).filter(Boolean);
        const namen = verlinkt.length ? verlinkt : reinerText(m[2]).split(/\s*,\s*/).map(n => n.replace(/\*+$/, '').trim()).filter(Boolean);
        return { rolle: reinerText(m[1]), namen };
    }).filter(z => z?.rolle);
}

const berlinTag = (ms) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(ms));
const berlinZeit = (ms) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));

/**
 * Die Abende einer Stückseite des Theaters Dortmund: [{ datum, zeit, werke }],
 * werke je Werk-Id ihr Abend. `werke` sind die Werke, die in der App unter
 * dieser Seite stehen; bei mehreren entscheidet der Titel vor jedem Teil.
 */
export function dortmundAbende(html, werke = [], verzeichnis = werkVerzeichnis()) {
    const seite = String(html ?? '');
    // Das Team der Produktion steht unter der Terminliste; in den
    // Tagesbesetzungen kommt keine Regie vor.
    const regie = [...new Set(dortmundPaare(seite).filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen))];
    return seite.split(/<div class="dates-tile-column"/).slice(1).map(teil => {
        if (/data-button-state="cancelled"/.test(teil.slice(0, 400))) return null;
        const start = Number(teil.match(/data-start="(\d+)"/)?.[1]);
        // Der letzte Abend reicht sonst bis in die Besetzung der ganzen
        // Produktion hinein, die als nächster Abschnitt folgt.
        const block = teil.split(/<div id="eventcast-\d+"[^>]*>/)[1]?.split(/<div class="section[\s"]/)[0];
        if (!start || !block) return null;
        const ueberschrift = reinerText(block.match(/Tagesaktuelle Besetzung am([^<]*)/)?.[1]);
        const datum = berlinTag(start * 1000);
        let aktuell = werke.length === 1 ? werke[0] : null;
        const jeWerk = new Map(werke.map(w => [w, []]));
        let dirigent = [];
        for (const z of dortmundPaare(block)) {
            if (!z.namen.length) {
                // Ein Titel ohne Namen beginnt den Teil eines Werks.
                const w = verzeichnis.get(titelSchluessel(z.rolle))?.id;
                if (w && jeWerk.has(w)) aktuell = w;
                continue;
            }
            if (DO_DIRIGAT.test(z.rolle)) { dirigent = z.namen; continue; }
            // Mehrere Namen in einer Partie: offen (oder Kinder, wie die drei
            // Gherardinos aus dem Knabenchor) – bleibt leer.
            if (z.namen.length !== 1 || GRUPPE.test(z.rolle) || TEAM_ROLLE.test(z.rolle) || REGIE.test(z.rolle) || DO_KIND.test(z.rolle)) continue;
            if (aktuell) jeWerk.get(aktuell).push({ rolle: z.rolle, name: z.namen[0] });
        }
        const ergebnis = {};
        for (const [w, besetzung] of jeWerk) {
            const abend = {};
            if (dirigent.length === 1) abend.dirigent = dirigent[0];
            if (regie.length) abend.regie = regie.join(', ');
            if (besetzung.length) abend.besetzung = besetzung;
            if (abend.dirigent || abend.besetzung) ergebnis[w] = abend;
        }
        if (!Object.keys(ergebnis).length || (ueberschrift && !ueberschrift.includes(String(Number(datum.slice(8)))))) return null;
        return { datum, zeit: berlinZeit(start * 1000), werke: ergebnis };
    }).filter(Boolean);
}

async function dortmundLesen() {
    const werkeJeSeite = new Map();
    for (const e of spielplan.filter(e => e.haus === 'oper-dortmund' && e.url)) werkeJeSeite.set(e.url, [...(werkeJeSeite.get(e.url) || []), e]);
    const verzeichnis = werkVerzeichnis();
    const abende = {};
    let abrufe = 0;
    for (const [url, eintraege] of werkeJeSeite) {
        abrufe++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        for (const a of dortmundAbende(await r.text(), eintraege.map(e => e.werk), verzeichnis)) {
            for (const e of eintraege) {
                // Nur Abende, die auch in der App stehen.
                if (!a.werke[e.werk] || !e.termine.includes(a.datum)) continue;
                abende[`${e.werk}|${a.datum}`] = { zeit: a.zeit, ...a.werke[e.werk] };
            }
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Wuppertaler Bühnen ──────────────────────────────────────────────────
//
// Die Seiten von oper-wuppertal.de bauen sich im Browser aus einer offenen
// Schnittstelle (API Platform, https://api.wb.c4c.it/api/docs) auf:
// /api/productions/<slug>/performances gibt die Abende einer Produktion
// (startDateTime mit Versatz), /api/performances/<id>/roles die Mitwirkenden,
// je { title, isLeading, ensembles: [{ firstName, lastName }] }. isLeading
// ist das Team. Bisher steht dort für jeden Abend dieselbe Besetzung der
// ganzen Serie; Partien mit zwei Namen ("Cassio: Milan de Korte, Zicong
// Han*") sind im Wechsel ohne Daten und bleiben leer. Gäste tragen ", a. G.",
// das Opernstudio einen Stern.

const WB_API = 'https://api.wb.c4c.it/api';
const WB_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)$/i;
const WB_KIND = /\bmädchen\b|\bknabe\b|\bkind(er)?\b|^ein hirte?$/i;

/** "Xavier Hetherington, a. G." -> "Xavier Hetherington"; Sterne fallen weg. */
const wbName = (e) => [e?.firstName, e?.lastName].map(x => String(x ?? '').trim()).filter(Boolean).join(' ')
    .replace(/,?\s*a\.\s*G\.$/i, '').replace(/\*+$/, '').trim();

/** Die Mitwirkenden eines Abends aus /api/performances/<id>/roles. */
export function wuppertalAbend(rollen = []) {
    const abend = {};
    const regie = [];
    const besetzung = [];
    for (const r of Array.isArray(rollen) ? rollen : []) {
        const titel = String(r?.title ?? '').trim();
        const namen = (r?.ensembles || []).filter(e => String(e?.firstName ?? '').trim()).map(wbName).filter(Boolean);
        if (!titel || !namen.length) continue;
        if (WB_DIRIGAT.test(titel)) { if (namen.length === 1) abend.dirigent = namen[0]; continue; }
        if (REGIE.test(titel)) { regie.push(...namen); continue; }
        if (r.isLeading || namen.length !== 1 || GRUPPE.test(titel) || TEAM_ROLLE.test(titel) || WB_KIND.test(titel)) continue;
        besetzung.push({ rolle: titel, name: namen[0] });
    }
    if (regie.length) abend.regie = [...new Set(regie)].join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.besetzung ? abend : null;
}

/** "2026-12-11T19:30:00+01:00" -> { datum, zeit } in der Zeit des Hauses. */
export function wuppertalTermin(start) {
    const m = String(start ?? '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    return m ? { datum: m[1], zeit: m[2] } : null;
}

async function wuppertalLesen() {
    const holen = async (pfad) => {
        const r = await fetch(`${WB_API}${pfad}`, { headers: { 'User-Agent': KENNUNG, Accept: 'application/json' } });
        if (!r.ok) throw new Error(`${pfad}: HTTP ${r.status}`);
        return r.json();
    };
    const abende = {};
    let abrufe = 0;
    for (const e of spielplan.filter(e => e.haus === 'theater-wuppertal' && e.url)) {
        const slug = new URL(e.url).pathname.split('/').filter(Boolean).pop();
        let abendListe;
        try { abendListe = await holen(`/productions/${encodeURIComponent(slug)}/performances`); abrufe++; }
        catch (fehler) { console.warn(fehler.message); continue; }
        for (const p of Array.isArray(abendListe) ? abendListe : []) {
            const t = wuppertalTermin(p.startDateTime);
            // Nur Abende, die auch in der App stehen.
            if (!t || !e.termine.includes(t.datum) || !p.id) continue;
            await pause(1000);
            let rollen;
            try { rollen = await holen(`/performances/${encodeURIComponent(p.id)}/roles`); abrufe++; }
            catch (fehler) { console.warn(fehler.message); continue; }
            const abend = wuppertalAbend(rollen);
            if (abend) abende[`${e.werk}|${t.datum}`] = { zeit: t.zeit, ...abend };
        }
        await pause(1500);
    }
    return { abende, seiten: abrufe };
}

// ── Musiktheater Linz ───────────────────────────────────────────────────
//
// landestheater-linz.at zeigt die Stückseite (/stuecke/detail?ref=…) erst im
// Browser; die Daten kommen aus der GraphQL-Schnittstelle /ltl-events-api.
// production(identifier: <ref>) { subEvent { … contributor, performer } }
// gibt jeden Abend der Produktion mit seinem Team (namedPosition) und seiner
// Besetzung (roleName), die von Abend zu Abend wechselt. "Nachdirigat" steht
// bei jedem Abend und ist nicht der Dirigent des Abends. Ensembles (Chor,
// Orchester, Statisterie) haben keinen Vornamen.

const LINZ_API = 'https://www.landestheater-linz.at/ltl-events-api';
const LINZ_ABFRAGE = `query production($identifier: String!) {
  production(identifier: $identifier) {
    identifier
    subEvent(includeRunning: true) {
      identifier startDate cancelled
      contributor { namedPosition actor { givenName familyName } }
      performer { roleName actor { givenName familyName } }
    }
  }
}`;
const LINZ_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)$/i;
// Kinder bekommen keine Personenseite (Gottfried im Lohengrin ist ein Kind),
// stumme Rollen der Statisterie wie der Schwan auch nicht.
const LINZ_OHNE = /\bknaben?\b|\bkind(er)?\b|\bmädchen\b|\bjunge\b|^herzog gottfried$|^der schwan$/i;

const linzName = (a) => [a?.givenName, a?.familyName].map(x => String(x ?? '').trim()).filter(Boolean).join(' ');

/** Ein Abend aus subEvent: { datum, zeit, abend } oder null. */
export function linzAbend(e) {
    const m = String(e?.startDate ?? '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (!m || e.cancelled) return null;
    const personen = (z) => (z?.actor || []).filter(a => String(a?.givenName ?? '').trim()).map(linzName).filter(Boolean);
    const abend = {};
    const regie = [];
    for (const z of e.contributor || []) {
        const aufgabe = String(z?.namedPosition ?? '').trim();
        const namen = personen(z);
        if (LINZ_DIRIGAT.test(aufgabe) && namen.length === 1) abend.dirigent = namen[0];
        else if (REGIE.test(aufgabe)) regie.push(...namen);
    }
    const besetzung = [];
    for (const z of e.performer || []) {
        const rolle = String(z?.roleName ?? '').trim();
        const namen = personen(z);
        // Mehrere Namen an einem Abend: noch offen, bleibt leer.
        if (!rolle || namen.length !== 1 || GRUPPE.test(rolle) || TEAM_ROLLE.test(rolle) || LINZ_OHNE.test(rolle)) continue;
        besetzung.push({ rolle, name: namen[0] });
    }
    if (regie.length) abend.regie = [...new Set(regie)].join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    return abend.dirigent || abend.besetzung ? { datum: m[1], zeit: m[2], abend } : null;
}

async function linzLesen() {
    const abende = {};
    let abrufe = 0;
    for (const e of spielplan.filter(e => e.haus === 'musiktheater-linz' && e.url)) {
        const ref = new URL(e.url).searchParams.get('ref');
        if (!ref) continue;
        if (abrufe) await pause(1500);
        abrufe++;
        const r = await fetch(LINZ_API, {
            method: 'POST',
            headers: { 'User-Agent': KENNUNG, 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ query: LINZ_ABFRAGE, variables: { identifier: ref } }),
        });
        if (!r.ok) { console.warn(`Linz ${ref}: HTTP ${r.status}`); continue; }
        const d = await r.json().catch(() => null);
        const gelesen = (d?.data?.production?.subEvent || []).map(linzAbend).filter(Boolean);
        for (const a of gelesen) {
            // Nur Abende, die auch in der App stehen; bei zwei Vorstellungen
            // an einem Tag entscheidet die Uhrzeit der App ("19:30-22:15").
            if (!e.termine.includes(a.datum)) continue;
            if (gelesen.filter(b => b.datum === a.datum).length > 1 && !String(e.zeiten?.[a.datum] || '').startsWith(a.zeit)) continue;
            abende[`${e.werk}|${a.datum}`] = { zeit: a.zeit, ...a.abend };
        }
    }
    return { abende, seiten: abrufe };
}

// ── Staatstheater Darmstadt ─────────────────────────────────────────────
//
// Die Stückseite (/veranstaltungen/<stück>.<id>/) hat den Abschnitt
// "Besetzung" (aria-labelledby="section-title-besetzung") mit zwei Listen:
// Rollen und Team, je <dt> Aufgabe und <dd> mit einem <div data-termine='[…]'>
// je Name. data-termine sind die Unix-Zeiten der Abende, an denen dieser Name
// dran ist – auch vergangene, und bei zwei Vorstellungen an einem Tag
// (Silvester 15:00 und 19:30) getrennt. Eine Doppelrolle steht als "Contessa
// di Coigny / Madelon" und bleibt so. Bei Cavalleria / Pagliacci auf einer
// Seite steht "Turiddu / Canio": dann bekommt jedes Werk seinen Teil, und
// Rollen, die keinem Werk gehören, fallen weg.

const DA_DIRIGAT = /^(musikalische leitung|dirigat|dirigent)$/i;
const DA_KIND = /\bknaben?\b|\bkind(er)?\b|\bmädchen\b|\bjunge\b|\bhirte\b/i;
/** Rollen je Werk, nur für Seiten mit zwei Werken. */
const DA_ROLLEN = {
    'cavalleria-rusticana': /^(santuzza|turiddu|alfio|lola|mamma lucia|lucia)$/i,
    'pagliacci': /^(canio|nedda|tonio|beppe|peppe|silvio|bauer (tenor|bariton))$/i,
};

/** Die Zeilen einer <dl>: [{ aufgabe, namen: [{ name, termine: [Unix-Zeit] }] }]. */
function darmstadtZeilen(dl) {
    return [...String(dl).matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map(([, dt, dd]) => ({
        aufgabe: reinerText(dt),
        namen: dd.split(/data-termine='/).slice(1).map(stueck => {
            const termine = (stueck.match(/^\[([^\]]*)\]/)?.[1].match(/\d+/g) || []).map(Number);
            // "5 Termine mit … anzeigen" klappt unter dem Namen auf; der Name ist das erste <span>.
            const ohneListe = stueck.replace(/<details-utils[\s\S]*?<\/details-utils>/g, '');
            const name = reinerText(ohneListe.match(/<span[^>]*>([\s\S]*?)<\/span>/)?.[1]);
            return name ? { name, termine } : null;
        }).filter(Boolean),
    })).filter(z => z.aufgabe);
}

/**
 * Die Abende einer Darmstädter Stückseite: [{ datum, zeit, werke }], werke je
 * Werk-Id ihr Abend. `werke` sind die Werke, die in der App unter dieser
 * Seite stehen; `zeiten` je Datum die Uhrzeit aus der App, die bei zwei
 * Vorstellungen an einem Tag entscheidet.
 */
export function darmstadtAbende(html, werke = [], zeiten = {}) {
    const seite = String(html ?? '');
    const start = seite.indexOf('aria-labelledby="section-title-besetzung"');
    if (start < 0 || !werke.length) return [];
    const ende = seite.indexOf('</section>', start);
    const abschnitt = seite.slice(start, ende < 0 ? undefined : ende);
    const listen = abschnitt.split(/<dl\b/).slice(1).map(darmstadtZeilen);
    // Die Teamliste ist die mit dem Dirigat; vor der Premiere fehlt die Rollenliste.
    const team = listen.find(l => l.some(z => DA_DIRIGAT.test(z.aufgabe))) || [];
    const rollen = listen.find(l => l !== team) || [];
    const zeitstempel = [...new Set([...team, ...rollen].flatMap(z => z.namen.flatMap(n => n.termine)))].sort((a, b) => a - b);
    const jeTag = new Map();
    for (const t of zeitstempel) jeTag.set(berlinTag(t * 1000), [...(jeTag.get(berlinTag(t * 1000)) || []), t]);
    const ergebnis = [];
    for (const [datum, stempel] of jeTag) {
        // Zwei Vorstellungen an einem Tag: die Uhrzeit aus der App wählt
        // ("15:00" oder "15:00-17:30").
        const t = stempel.length === 1 ? stempel[0] : stempel.find(s => String(zeiten[datum] || '').startsWith(berlinZeit(s * 1000)));
        if (!t) continue;
        const wer = (z) => z.namen.filter(n => n.termine.includes(t)).map(n => n.name);
        const dirigent = team.filter(z => DA_DIRIGAT.test(z.aufgabe)).flatMap(wer);
        const regie = [...new Set(team.filter(z => REGIE.test(z.aufgabe)).flatMap(wer))];
        const jeWerk = {};
        for (const w of werke) {
            const abend = {};
            if (dirigent.length === 1) abend.dirigent = dirigent[0];
            if (regie.length) abend.regie = regie.join(', ');
            const besetzung = [];
            for (const z of rollen) {
                const namen = wer(z);
                if (z.aufgabe === 'Mit' || namen.length !== 1 || GRUPPE.test(z.aufgabe) || TEAM_ROLLE.test(z.aufgabe) || DA_KIND.test(z.aufgabe)) continue;
                let rolle = z.aufgabe;
                if (werke.length > 1) {
                    rolle = rolle.split(/\s*\/\s*/).find(teil => DA_ROLLEN[w]?.test(teil));
                    if (!rolle) continue;
                }
                besetzung.push({ rolle, name: namen[0] });
            }
            if (besetzung.length) abend.besetzung = besetzung;
            if (abend.dirigent || abend.besetzung) jeWerk[w] = abend;
        }
        if (Object.keys(jeWerk).length) ergebnis.push({ datum, zeit: berlinZeit(t * 1000), werke: jeWerk });
    }
    return ergebnis;
}

async function darmstadtLesen() {
    const werkeJeSeite = new Map();
    for (const e of spielplan.filter(e => e.haus === 'staatstheater-darmstadt' && e.url)) werkeJeSeite.set(e.url, [...(werkeJeSeite.get(e.url) || []), e]);
    const abende = {};
    let abrufe = 0;
    for (const [url, eintraege] of werkeJeSeite) {
        if (abrufe) await pause(1500);
        abrufe++;
        const r = await fetch(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { console.warn(`${url}: HTTP ${r.status}`); continue; }
        const zeiten = Object.assign({}, ...eintraege.map(e => e.zeiten || {}));
        for (const a of darmstadtAbende(await r.text(), eintraege.map(e => e.werk), zeiten)) {
            for (const e of eintraege) {
                // Nur Abende, die auch in der App stehen.
                if (!a.werke[e.werk] || !e.termine.includes(a.datum)) continue;
                abende[`${e.werk}|${a.datum}`] = { zeit: a.zeit, ...a.werke[e.werk] };
            }
        }
    }
    return { abende, seiten: abrufe };
}

// ── Staatstheater Nürnberg ──────────────────────────────────────────────
//
// Jede Vorstellung hat ihre eigene Adresse mit Datum und Beginn; beides kennt
// der Spielplan der App, eine Übersichtsseite braucht der Leser also nicht.
//
// Zurückhaltend, weil das Haus automatische Läufe sperrt (September und
// November 2026, bis über 11 Stunden) und der monatliche Spielplan-Lauf die
// Seiten ebenfalls braucht: höchstens NBG_SEITEN Abende je Lauf, zehn Sekunden
// Pause, Schluss bei der ersten Sperre.

const NBG_SEITEN = 15;
const NBG_NAH_TAGE = 28;
const NBG_PAUSE = 10;
const NBG_DIRIGAT = /^(tagesaktuelle[sr]?\s+)?(dirigat|dirigent(in)?|musikalische leitung)$/i;
const NBG_OHNE = /chor\b|orchester|statisterie|komparserie|\bknaben?\b|\bkind(er)?\b|\bmädchen\b|^(ein )?hirte?$/i;

/**
 * Die Abende, deren Seite dieser Lauf liest: [{ werk, datum, zeit, url }].
 * Zuerst die nahen (Umbesetzungen), dann die noch nie gelesenen, zuletzt
 * ferne ohne Dirigat, je nach Datum.
 */
export function nuernbergZiele(eintraege, alt = {}, heute, { hoechstens = NBG_SEITEN, nahTage = NBG_NAH_TAGE } = {}) {
    const nah = new Date(Date.parse(`${heute}T00:00:00Z`) + nahTage * 864e5).toISOString().slice(0, 10);
    const ziele = [];
    for (const e of eintraege) {
        const stueck = String(e.url || '').replace(/\/\d{2}-\d{2}-\d{4}\/\d{4}\/?$/, '');
        for (const datum of e.termine || []) {
            const zeit = String(e.zeiten?.[datum] || '').match(/^(\d{2}):(\d{2})/);
            if (datum < heute || !stueck || !zeit) continue;
            const gelesen = alt[`${e.werk}|${datum}`];
            const rang = datum <= nah ? 0 : !gelesen ? 1 : !gelesen.dirigent ? 2 : null;
            if (rang === null) continue;
            ziele.push({ rang, werk: e.werk, datum, zeit: `${zeit[1]}:${zeit[2]}`, url: `${stueck}/${datum.split('-').reverse().join('-')}/${zeit[1]}${zeit[2]}` });
        }
    }
    return ziele.sort((a, b) => a.rang - b.rang || a.datum.localeCompare(b.datum) || a.werk.localeCompare(b.werk))
        .slice(0, hoechstens).map(({ rang, ...ziel }) => ziel);
}

/** Die Besetzung auf der Seite eines Abends: { datum, abend } – oder null ohne "Besetzung am …". */
export function nuernbergAbend(html) {
    const text = String(html ?? '').replace(/<!--[\s\S]*?-->/g, '');
    const d = text.match(/>\s*Besetzung am (\d{2})\.(\d{2})\.(\d{4})\s*</);
    if (!d) return null;
    // Das Leitungsteam steht davor, als Paare aus Aufgabe und Namen.
    const team = [...text.slice(0, d.index).matchAll(/<p class="col-xs-12 col-sm-3">([\s\S]*?)<\/p>\s*<p class="col-xs-12 col-sm-9[^"]*">([\s\S]*?)<\/p>/g)]
        .map(([, aufgabe, wer]) => ({ rolle: reinerText(aufgabe), namen: nuernbergNamen(wer) }));
    // Die Abendbesetzung: erst der Name, dann die Partie. Danach folgen die weiteren Termine.
    const block = text.slice(d.index).split(/<section class="section-large dates/)[0];
    const zeilen = [...block.matchAll(/<section class="flex-columns flex-columns-2">\s*<p[^>]*>([\s\S]*?)<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/g)]
        .map(([, wer, rolle]) => ({ rolle: reinerText(rolle), namen: nuernbergNamen(wer) }));
    if (!zeilen.length) return null;
    // Das Dirigat des Abends steht bei der Besetzung. Fehlt die Zeile ganz
    // (Werther, 16.1.2027), gilt die Musikalische Leitung der Produktion –
    // sofern sie ein einziger Name ist; bei mehreren bleibt offen, wer dirigiert.
    const amAbend = zeilen.filter(z => NBG_DIRIGAT.test(z.rolle));
    const dirigent = (amAbend.length ? amAbend : team.filter(z => NBG_DIRIGAT.test(z.rolle))).flatMap(z => z.namen);
    const regie = team.filter(z => REGIE.test(z.rolle)).flatMap(z => z.namen);
    // Mehrere Namen für eine Partie heißt: für den Abend noch offen.
    const besetzung = zeilen
        .filter(z => z.rolle && z.namen.length === 1 && !NBG_DIRIGAT.test(z.rolle) && !GRUPPE.test(z.rolle) && !NBG_OHNE.test(z.rolle))
        .map(z => ({ rolle: z.rolle, name: z.namen[0] }));
    const abend = {};
    if (dirigent.length === 1) abend.dirigent = dirigent[0];
    if (regie.length) abend.regie = regie.join(', ');
    if (besetzung.length) abend.besetzung = besetzung;
    if (!abend.dirigent && !abend.besetzung) return null;
    return { datum: `${d[3]}-${d[2]}-${d[1]}`, abend };
}

/** Namen einer Zeile, verlinkt oder nicht; "Gaja Napast*" (Opernstudio) ohne Stern. */
function nuernbergNamen(html) {
    const verlinkt = [...String(html ?? '').matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map(m => reinerText(m[1]));
    return (verlinkt.length ? verlinkt : reinerText(html).split(/\s*[,/|]\s*/)).map(n => n.replace(/\*+/g, '').trim()).filter(Boolean);
}

/**
 * Was robots.txt allen Programmen für einen Pfad erlaubt: { erlaubt, pause }
 * (pause in Sekunden, aus Crawl-delay). Der längste passende Eintrag gilt.
 */
export function robotsRegel(text, pfad) {
    let gilt = false, imKopf = false, pause = 0, beste = { laenge: -1, erlaubt: true };
    for (const zeile of String(text ?? '').split(/\r?\n/)) {
        const m = zeile.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
        if (!m) continue;
        const feld = m[1].toLowerCase(), wert = m[2];
        if (feld === 'user-agent') { gilt = (imKopf && gilt) || wert === '*'; imKopf = true; continue; }
        imKopf = false;
        if (!gilt) continue;
        if (feld === 'crawl-delay') pause = Math.max(pause, Number(wert) || 0);
        if ((feld !== 'disallow' && feld !== 'allow') || !wert) continue;
        const muster = new RegExp('^' + wert.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'));
        const erlaubt = feld === 'allow';
        if (muster.test(pfad) && (wert.length > beste.laenge || (wert.length === beste.laenge && erlaubt))) beste = { laenge: wert.length, erlaubt };
    }
    return { erlaubt: beste.erlaubt, pause };
}

/** Liest die Ziele nacheinander. 404 heißt nur: diesen Abend gibt es so nicht mehr. Alles andere beendet den Lauf. */
export async function nuernbergLesen({ alt = {}, heute, eintraege = spielplan.filter(e => e.haus === 'staatstheater-nuernberg'), abruf = (...a) => fetch(...a), warten = pause, github = process.env.GITHUB_ACTIONS } = {}) {
    if (!github) throw new Error('nur auf GitHub: Nürnberg sperrt den eigenen Anschluss nach einem Lauf stundenlang');
    const ziele = nuernbergZiele(eintraege, alt, heute);
    const abende = {};
    if (!ziele.length) return { abende, seiten: 0 };
    const holen = (url) => abruf(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' }, signal: AbortSignal.timeout(30000) });
    // Ohne Antwort auf robots.txt gar nicht erst anfangen; 404 heißt: keine Regeln.
    const r = await holen(new URL('/robots.txt', ziele[0].url).href);
    if (!r.ok && r.status !== 404) throw new Error(`robots.txt: HTTP ${r.status}`);
    const regeln = r.ok ? await r.text() : '';
    let seiten = 1;
    for (const z of ziele) {
        const regel = robotsRegel(regeln, new URL(z.url).pathname);
        if (!regel.erlaubt) { console.warn(`${z.url}: robots.txt erlaubt das nicht`); continue; }
        await warten(Math.max(NBG_PAUSE, regel.pause) * 1000);
        try {
            seiten++;
            const s = await holen(z.url);
            if (s.status === 404) { console.warn(`${z.url}: HTTP 404`); continue; }
            if (!s.ok) throw new Error(`HTTP ${s.status}`);
            const a = nuernbergAbend(await s.text());
            // Nur wenn die Seite wirklich diesen Abend meint.
            if (a?.datum === z.datum) abende[`${z.werk}|${z.datum}`] = { zeit: z.zeit, ...a.abend };
        } catch (e) {
            // Eine Sperre: aufhören, das bisher Gelesene behalten.
            if (!Object.keys(abende).length) throw e;
            melden(`${z.url}: ${e.cause?.code || e.message} – Lauf für Nürnberg beendet`);
            break;
        }
    }
    return { abende, seiten };
}

// ── Häuser mit einer Besetzung je Produktion ────────────────────────────
//
// Ulm, Flensburg, Halberstadt/Quedlinburg, Hagen, Heidelberg und Coburg
// (seit 24.12.2026), Koblenz und Luzern (seit 25.12.2026). Jede Stückseite nennt die Besetzung der ganzen Serie;
// wer nur an einzelnen Abenden dabei ist, hat seine Termine dabei. Die
// Termine selbst kommen aus dem Spielplan der App. Je Haus übersetzt eine
// kleine Funktion die Seite in { team, rollen } aus { aufgabe, text }, der
// Rest ist für alle gleich.

const SERIE_DIRIGAT = /^(musikalische (gesamt)?leitung|nacht?dirigat|dirigat|dirigentin|dirigent)$/i;
const SERIE_TEAM = /assistenz|hospitanz|einstudierung|repetit|inspizienz|soufflage|übertitel|spielleitung|coaching|pädagog/i;
const SERIE_INSTRUMENT = /^(hammerklavier|hammerflügel|cembalo|klavier|fortepiano|continuo)\b/i;
const SERIE_KIND = /knaben?\b|\bkind(er)?\b|^(ein |das )?mädchen$|^(ein |der )?(junge|hirte?)$/i;

/**
 * "Anna Muster (6.11., 21.11.) / Eva Beispiel" → die Namen mit ihren Terminen,
 * als "2026-11-06" oder, ohne Jahr, als "11-06". `offen`: die Angabe ist eine
 * Spanne oder Ausnahme ("ab 5.2.", "außer am 3.3."), die sich so nicht lesen lässt.
 */
export function mitwirkende(text) {
    return String(text ?? '').split(/\s*[/,]\s*(?=\p{Lu})/u).map(teil => {
        const [, name, rest] = teil.trim().match(/^([^(\d]*)([\s\S]*)$/);
        const daten = [...rest.matchAll(/(\d{1,2})\.\s?(\d{1,2})\.(\d{4}|\d{2}(?!\d))?/g)]
            .map(([, t, m, j]) => `${j ? `${j.padStart(4, '20')}-` : ''}${m.padStart(2, '0')}-${t.padStart(2, '0')}`);
        return { name: name.trim(), daten, offen: /(^|[\s(])(au(ß|ss)er|nicht|ab|bis|vom)\s/i.test(rest) };
    }).filter(m => m.name);
}

/** Wer an diesem Abend: Namen mit diesem Termin gehen vor, sonst wer als Einziger keine Termine hat. */
function werAmAbend(namen, datum) {
    if (namen.some(m => m.offen)) return null;
    const da = [...new Set(namen.filter(m => m.daten.some(d => datum.endsWith(d))).map(m => m.name))];
    if (da.length) return da.length === 1 ? da[0] : null;
    const immer = [...new Set(namen.filter(m => !m.daten.length).map(m => m.name))];
    return immer.length === 1 ? immer[0] : null;
}

/** Die Abende einer Serie: [{ datum, abend }]. */
export function serienAbende({ team = [], rollen = [] } = {}, termine = [], zeiten = {}) {
    // Heidelberg nennt unter "Vorstellungsdirigat" jeden Abend; sonst zählen
    // musikalische Leitung und Nachdirigat zusammen – ohne Termine bleibt offen, wer dirigiert.
    const genau = team.filter(z => /^vorstellungsdirigate?$/i.test(z.aufgabe));
    const dirigat = (genau.length ? genau : team.filter(z => SERIE_DIRIGAT.test(z.aufgabe))).flatMap(z => mitwirkende(z.text));
    const regie = [...new Set(team.filter(z => REGIE.test(z.aufgabe)).flatMap(z => mitwirkende(z.text)).map(m => m.name))];
    // Dieselbe Rolle zweimal in der Liste ist eine Doppelbesetzung.
    const jeRolle = new Map();
    for (const { aufgabe, text } of rollen) {
        if (!/\p{L}/u.test(aufgabe) || [GRUPPE, TEAM_ROLLE, SERIE_TEAM, SERIE_INSTRUMENT, SERIE_KIND, SERIE_DIRIGAT, REGIE].some(r => r.test(aufgabe))) continue;
        const rolle = aufgabe.replace(/^\p{Ll}/u, b => b.toLocaleUpperCase('de'));
        jeRolle.set(rolle, [...(jeRolle.get(rolle) || []), ...mitwirkende(text)]);
    }
    return termine.map(datum => {
        const abend = {};
        const zeit = String(zeiten[datum] || '').match(/^\d{1,2}:\d{2}/)?.[0];
        if (zeit) abend.zeit = zeit.padStart(5, '0');
        const dirigent = werAmAbend(dirigat, datum);
        if (dirigent) abend.dirigent = dirigent;
        if (regie.length) abend.regie = regie.join(', ');
        const besetzung = [...jeRolle].map(([rolle, namen]) => ({ rolle, name: werAmAbend(namen, datum) })).filter(b => b.name);
        if (besetzung.length) abend.besetzung = besetzung;
        return abend.dirigent || abend.besetzung ? { datum, abend } : null;
    }).filter(Boolean);
}

/** Alle Stückseiten eines solchen Hauses; `lesen(html, werk)` liefert { team, rollen }. */
export const serienLeser = (haus, lesen) => async ({ alt = {}, heute, eintraege = spielplan, abruf = (...a) => fetch(...a), warten = pause } = {}) => {
    const abende = {};
    const stuecke = eintraege.filter(e => e.haus === haus && e.url);
    const seiten = [...new Set(stuecke.map(e => e.url))];
    for (const [i, url] of seiten.entries()) {
        if (i) await warten(1500);
        const r = await abruf(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (!r.ok) { melden(`${url}: HTTP ${r.status}`); continue; }
        const html = await r.text();
        for (const e of stuecke.filter(e => e.url === url)) {
            for (const { datum, abend } of serienAbende(lesen(html, e.werk), e.termine, e.zeiten || {})) {
                const schluessel = `${e.werk}|${datum}`;
                // Ein gespielter Abend behält, was damals dastand: Wechselt
                // die Besetzung später, gilt das nur für die folgenden Abende.
                if (!(datum < heute && alt[schluessel])) abende[schluessel] = abend;
            }
        }
    }
    return { abende, seiten: seiten.length };
};

/**
 * Häuser mit einer eigenen Seite je kommendem Abend. `links(html, url)` liefert
 * [{ datum, url, … }] von der Stückseite, `tag(html, link)` die Besetzung
 * dieses Abends als { team, rollen } – oder null, wenn die Seite einen anderen
 * meint. Gespielte Abende haben keine eigene Seite mehr; für sie und wenn eine
 * fehlt, zählt `lesen(html)`, die Besetzung der ganzen Serie – ohne die
 * Aufgaben, bei denen ein gelesener Abend anders besetzt ist (Aachen: die
 * Csárdásfürstin dirigieren zwei, die Stückseite nennt einen).
 */
export const tagesLeser = (haus, { stueck = (url) => url, links, tag, lesen }) => async ({ alt = {}, heute, eintraege = spielplan, abruf = (...a) => fetch(...a), warten = pause } = {}) => {
    const abende = {};
    let seiten = 0;
    const holen = async (url) => {
        if (seiten++) await warten(1500);
        const r = await abruf(url, { headers: { 'User-Agent': KENNUNG, Accept: 'text/html' } });
        if (r.ok) return r.text();
        melden(`${url}: HTTP ${r.status}`);
        return null;
    };
    for (const e of eintraege.filter(e => e.haus === haus && e.url)) {
        const adresse = stueck(e.url);
        const html = await holen(adresse);
        if (!html) continue;
        const eintragen = (daten, datum) => {
            const [treffer] = serienAbende(daten, [datum], e.zeiten || {});
            if (treffer) abende[`${e.werk}|${datum}`] = treffer.abend;
        };
        const serie = lesen(html);
        const eigene = links(html, adresse);
        const wechselnd = new Set();
        const ohneSeite = [];
        for (const datum of e.termine) {
            if (datum < heute && alt[`${e.werk}|${datum}`]) continue;
            // Zwei Vorstellungen an einem Tag: offen, welche gemeint ist.
            const ziele = datum < heute ? [] : eigene.filter(l => l.datum === datum);
            const seite = ziele.length === 1 ? await holen(ziele[0].url) : null;
            const daten = seite && tag(seite, ziele[0]);
            if (!daten) { ohneSeite.push(datum); continue; }
            for (const teil of ['team', 'rollen']) for (const z of serie[teil]) {
                if (daten[teil].find(d => d.aufgabe === z.aufgabe)?.text !== z.text) wechselnd.add(z.aufgabe);
            }
            eintragen(daten, datum);
        }
        const fest = (zeilen) => zeilen.filter(z => !wechselnd.has(z.aufgabe));
        for (const datum of ohneSeite) eintragen({ team: fest(serie.team), rollen: fest(serie.rollen) }, datum);
    }
    return { abende, seiten };
};

/**
 * Aachen, Trier und Meiningen haben dasselbe Redaktionssystem: Jeder kommende
 * Termin der Stückseite führt auf "…html?ID_Vorstellung=1426", das Datum steht
 * im Link oder in seinem aria-label ("Mehr Infos zu L'Orfeo (20.02.27)").
 */
export function vorstellungsLinks(html, url) {
    const seite = String(html ?? '');
    const basis = new URL(seite.match(/<base href="([^"]+)"/)?.[1] ?? '/', url);
    const links = new Map();
    for (const [link, href, id] of seite.matchAll(/<a\b[^>]*\bhref="([^"]*\bID_Vorstellung=(\d+)[^"]*)"[^>]*>[\s\S]*?<\/a>/g)) {
        const ziel = new URL(entschluesseln(href), basis);
        const d = link.match(/\b(\d{2})\.(\d{2})\.(\d{2})\b/);
        // Links auf andere Stücke ("Vielleicht interessiert Sie das auch?") nicht.
        if (d && !links.has(id) && ziel.pathname === new URL(url).pathname) links.set(id, { datum: `20${d[3]}-${d[2]}-${d[1]}`, url: ziel.href });
    }
    return [...links.values()];
}

/** "Besetzung am 09.01.27, 19:00 Uhr", "Besetzung am Di 29.12.2026", "Tagesbesetzung (14.02.2027, 18:00)" -> das Datum. */
function besetzungVom(html) {
    const d = reinerText(String(html ?? '').match(/<h2[^>]*>(?:\s|<span[^>]*>)*(?:Tagesb|B)esetzung[\s\S]*?<\/h2>(?:\s*<span class="besetzungsDate">[^<]*)?/)?.[0]).match(/(\d{2})\.(\d{2})\.\s?(?:20)?(\d{2})/);
    return d ? `20${d[3]}-${d[2]}-${d[1]}` : '';
}
const wennVom = (lesen) => (html, { datum }) => (besetzungVom(html) === datum ? lesen(html) : null);

/** Eine Zeile ohne Aufgabe setzt die vorige fort. */
const mitFortsetzung = (zeilen) => zeilen.reduce((alle, z) => {
    if (z.aufgabe) alle.push({ ...z });
    else if (alle.length && z.text) alle.at(-1).text += ` / ${z.text}`;
    return alle;
}, []);

/**
 * Theater Ulm: links das Team ("<p>Regie</p>", darunter die Namen), unter
 * "Besetzung" je Rolle eine Zeile, bei Doppelbesetzung mit mehreren Namen
 * untereinander und ohne Termine.
 */
export function ulmProduktion(html) {
    const seite = String(html ?? '').replace(/<!--[\s\S]*?-->/g, '');
    const [vorn, hinten = ''] = seite.split(/<h2[^>]*>\s*Besetzung\s*<\/h2>/);
    return {
        team: mitFortsetzung(vorn.split(/<p class="[^"]*\bfont-thin\b[^"]*"[^>]*>/).slice(1).map(stueck => {
            const [aufgabe, rest = ''] = stueck.split('</div>')[0].split('</p>');
            return { aufgabe: reinerText(aufgabe), text: [...rest.matchAll(/<(a|span)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => reinerText(m[2])).join(' / ') };
        })),
        rollen: hinten.split('</section>')[0].split(/<div class="grid grid-cols-1\b[^>]*>/).slice(1).map(zeile => ({
            aufgabe: reinerText(zeile.match(/<span\b[^>]*>([\s\S]*?)<\/span>/)?.[1]),
            text: zeile.split(/<div class="[^"]*\bflex-col gap-1 py-4\b[^"]*"[^>]*>/).slice(1).map(n => reinerText(n.split('</div>')[0])).join(' / '),
        })),
    };
}

/**
 * Schleswig-Holsteinisches Landestheater (Flensburg): Zeilen "Rolle: Name"
 * unter "Leitung" und "Mit". Die Termine eines Namens stehen im Hinweisfeld
 * von "(Termine)", nur mit Tag und Monat und nur die kommenden. Wer neben
 * solchen Namen ohne Termine dasteht, ist an keinem davon dabei.
 */
export function flensburgProduktion(html) {
    const [leitung, mit = ''] = (String(html ?? '').split(/<h3[^>]*>\s*Leitung\s*<\/h3>/)[1] ?? '').split(/<h3[^>]*>\s*Mit\s*<\/h3>/);
    const zeilen = (teil) => teil.split('<span class="fw-bold">').slice(1).map(stueck => {
        const [aufgabe, ...rest] = stueck.split('</div>')[0].split('</span>');
        const namen = reinerText(rest.join('</span>').replace(/<a\b[^>]*\bdata-bs-content="([^"]*)"[^>]*>/g, ' ($1) ')).split(' / ');
        const datiert = namen.filter(n => /\d/.test(n));
        return { aufgabe: reinerText(aufgabe).replace(/:$/, '').trim(), text: (datiert.length ? datiert : namen).join(' / ') };
    });
    return { team: zeilen(leitung), rollen: zeilen(mit) };
}

/** Nordharzer Städtebundtheater: "credit-role"/"credit-persons" und "cast-role"/"cast-persons". */
export function harzProduktion(html) {
    const zeilen = (art) => [...String(html ?? '').matchAll(new RegExp(`class="play-detail__${art}-role">([\\s\\S]*?)</span>[\\s\\S]*?class="play-detail__${art}-persons">([\\s\\S]*?)</span>`, 'g'))]
        .map(([, aufgabe, namen]) => ({
            aufgabe: reinerText(aufgabe),
            text: [...namen.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(m => reinerText(m[1])).join(' / '),
        }));
    return { team: zeilen('credit'), rollen: zeilen('cast') };
}

/**
 * Theater Hagen: zwei Listen, links das Team, rechts die Rollen. Eine Zeile
 * ohne Rolle setzt die vorige fort. Teilen sich zwei Werke den Abend, steht
 * vor jedem Teil eine Zeile ohne Namen: "Mit (Cavalleria Rusticana)".
 */
export function hagenProduktion(html, werk, verzeichnis = werkVerzeichnis()) {
    const listen = [...String(html ?? '').matchAll(/<ul class="actors">([\s\S]*?)<\/ul>/g)].map(([, liste]) => {
        let teil = null;
        return mitFortsetzung([...liste.matchAll(/<span class="role">([\s\S]*?)<\/span>\s*<span class="actor">([\s\S]*?)<\/li>/g)]
            .map(([, rolle, name]) => ({ aufgabe: reinerText(rolle), text: reinerText(name) })))
            .map(z => {
                if (!z.text) teil = verzeichnis.get(titelSchluessel(z.aufgabe.match(/\(([^)]*)\)/)?.[1] ?? z.aufgabe))?.id ?? teil;
                return { ...z, teil };
            });
    });
    return { team: listen[0] || [], rollen: listen.slice(1).flat().filter(z => !z.teil || !werk || z.teil === werk) };
}

/**
 * Theater Heidelberg: Zeilen aus Rolle und Namen unter "Besetzung" und
 * "Team"; bei jedem wechselnden Namen stehen alle seine Abende mit Jahr.
 */
export function heidelbergProduktion(html) {
    const [besetzung, team = ''] = String(html ?? '').split(/<h3>\s*Team\s*<\/h3>/);
    const zeilen = (teil) => teil.split(/<div class="preview-pople-list__role[^>]*>/).slice(1).map(stueck => {
        const [aufgabe, rest = ''] = stueck.split(/<div class="preview-pople-list__names">/);
        return {
            aufgabe: reinerText(aufgabe),
            text: rest.split(/<\/div>\s*<\/div>/)[0].split('<span class="preview-pople-list__name">').slice(1).map(n => reinerText(n).replace(/\s*\/\s*$/, '')).join(' / '),
        };
    });
    return { team: zeilen(team), rollen: zeilen(besetzung) };
}

/**
 * Landestheater Coburg: im Team erst der Name, dann in Klammern die Aufgabe,
 * dann, wenn nötig, die Termine ("David Preil (Dirigat) 25.12.2026 und
 * 05.02.2027"). Die Rollen stehen als Kacheln: Name, darunter die Rolle.
 */
export function coburgProduktion(html) {
    const [vorn, hinten = ''] = String(html ?? '').split('id="section-ensemble"');
    const team = [];
    for (const [, eintrag] of vorn.matchAll(/<li class="text-table-entry">([\s\S]*?)<\/li>/g)) {
        const teile = reinerText(eintrag).split(/\(([^)]*)\)/);
        // Name, Aufgabe, Termine + nächster Name, Aufgabe, …
        for (let i = 0; i + 1 < teile.length; i += 2) {
            const name = teile[i].match(/\p{Lu}[^\d]*$/u)?.[0].trim() ?? '';
            const nachher = teile[i + 2] ?? '';
            const naechster = i + 3 < teile.length ? nachher.match(/\p{Lu}[^\d]*$/u)?.index ?? nachher.length : nachher.length;
            if (name) team.push({ aufgabe: teile[i + 1].trim(), text: `${name} (${nachher.slice(0, naechster).trim()})` });
        }
    }
    const rollen = [...(hinten.split('</section>').slice(0, 3).join('')).matchAll(/<div class="teaser-text b1">([\s\S]*?)<\/div>\s*<div class="[^"]*\bb3\b[^"]*">([\s\S]*?)<\/div>/g)].map(([, name, rolle]) => {
        const r = reinerText(rolle);
        return { aufgabe: r.replace(/\s*\([^)]*\d[^)]*\)\s*$/, ''), text: `${reinerText(name)} (${r.match(/\(([^)]*\d[^)]*)\)\s*$/)?.[1] ?? ''})` };
    });
    return { team, rollen };
}

/** "08. & 18.10.2026, 02.|08. & 22.11.2026" -> jeder Tag mit Monat und Jahr. */
function volleTermine(text) {
    let monat = '', jahr = '';
    return [...String(text).matchAll(/(\d{1,2})\.(?:\s?(\d{1,2})\.(\d{4})?)?/g)].reverse().map(([, t, m, j]) => {
        if (m) { monat = m; jahr = j || jahr; }
        return monat && `${t}.${monat}.${jahr}`;
    }).filter(Boolean).reverse().join(', ');
}

/**
 * Theater Koblenz: eine Liste, erst die Rollen, ab "Musikalische Leitung" das
 * Team. Weitere Namen stehen in Zeilen ohne Rolle, die Abende eines Namens in
 * der Zeile danach. Teilen sich zwei Stücke den Abend, hat jedes eine eigene
 * Überschrift ("Dido and Aeneas", "Waiting for you").
 */
export function koblenzProduktion(html, werk, verzeichnis = werkVerzeichnis()) {
    const liste = String(html ?? '').split(/class="s-cast\s/)[1]?.split('</section>')[0] ?? '';
    const [vorn, ...teile] = liste.split(/<h3[^>]*>/);
    const eigener = teile.find(t => werk && verzeichnis.get(titelSchluessel(reinerText(t.split('</h3>')[0])))?.id === werk);
    const zeilen = [];
    for (const stueck of (eigener ?? [vorn, ...teile].join('')).split(/<p class="s-cast__role-label">/).slice(1)) {
        const ende = stueck.indexOf('</p>');
        const aufgabe = reinerText(stueck.slice(0, ende));
        if (aufgabe) zeilen.push({ aufgabe, namen: [] });
        for (const [, , inhalt] of stueck.slice(ende).matchAll(/<(a|p) class="s-cast__role-person"[^>]*>([\s\S]*?)<\/\1>/g)) {
            const text = reinerText(inhalt);
            const namen = zeilen.at(-1)?.namen;
            if (!text || !namen || /^alle\b/i.test(text)) continue;
            if (/\p{L}{2}/u.test(text) || !namen.length) namen.push(text);
            else namen.push(`${namen.pop()} (${volleTermine(text)})`);
        }
    }
    const alle = zeilen.filter(z => !/^(und|mit|sowie)$/i.test(z.aufgabe)).map(z => ({ aufgabe: z.aufgabe, text: z.namen.join(' / ') }));
    const ab = alle.findIndex(z => /^musikalische leitung/i.test(z.aufgabe));
    return ab < 0 ? { team: [], rollen: alle } : { team: alle.slice(ab), rollen: alle.slice(0, ab) };
}

/** Theater Aachen: unter "Besetzung" erst das Team, nach einer leeren Zeile Chor und Rollen. */
export function aachenProduktion(html) {
    const block = (String(html ?? '').split(/<h2[^>]*>\s*<span[^>]*>\s*Besetzung\s*<\/span>/)[1] ?? '').split(/<h2\b/)[0];
    const [vorn, ...hinten] = block.split(/<div class="border-bottom py-1">\s*<br\s*\/?>\s*<\/div>/);
    const zeilen = (teil) => [...teil.matchAll(/<div class="border-bottom py-1">\s*<span class="fw-semibold">([\s\S]*?)<\/span>([\s\S]*?)<\/div>/g)]
        .map(([, aufgabe, namen]) => ({ aufgabe: reinerText(aufgabe), text: reinerText(namen) }));
    return { team: zeilen(vorn), rollen: zeilen(hinten.join('')) };
}

/** Theater Trier: "function"/"person" unter "Leitung" und "Besetzung"; Gäste tragen "a. G." am Namen. */
export function trierProduktion(html) {
    const [vorn, hinten = ''] = String(html ?? '').split(/<h2[^>]*>\s*Besetzung\b/);
    const zeilen = (teil) => teil.split(/<div class="function_person\b[^>]*>/).slice(1).map(stueck => {
        const [aufgabe, rest = ''] = stueck.split('</div>')[0].split(/<span class="person">/);
        return { aufgabe: reinerText(aufgabe), text: reinerText(rest).replace(/,?\s*a\.\s?G\.(?=\s*(\/|$))/g, '') };
    });
    return { team: zeilen(vorn), rollen: zeilen(hinten.split(/<h2\b/)[0]) };
}

/**
 * Luzerner Theater: "Rolle – Name (Termine) / Name (Termine)". Steht bei einem
 * Namen ein Termin, zählen nur Namen mit Terminen: Wer keinen trägt, ist noch
 * nicht eingeteilt.
 */
export function luzernProduktion(html) {
    const zeilen = (art) => [...(String(html ?? '').match(new RegExp(`<ul class="production-${art}-list">([\\s\\S]*?)</ul>`))?.[1] ?? '').matchAll(/<li class="cast-row">([\s\S]*?)<\/li>/g)]
        .map(([, zeile]) => {
            const [aufgabe, ...rest] = zeile.split(/<div class="role-persons\b[^>]*>/);
            const namen = rest.map(teil => {
                const daten = [...teil.matchAll(/class="person-activity-date[^>]*>([^<]*)</g)].map(m => m[1].trim());
                return `${reinerText(teil.match(/<a class="person"[^>]*>([\s\S]*?)<\/a>/)?.[1])}${daten.length ? ` (${daten.join(', ')})` : ''}`;
            });
            const datiert = namen.filter(n => /\d/.test(n));
            return { aufgabe: reinerText(aufgabe).replace(/\s*–$/, ''), text: (datiert.length ? datiert : namen).join(' / ') };
        });
    return { team: zeilen('crew'), rollen: zeilen('cast') };
}

/**
 * Theater St. Gallen: Zeilen "Rolle: Name/Name". Die Stückseite zeigt die
 * "Standardbesetzung" mit allen Namen im Wechsel und eine Auswahl der
 * kommenden Abende; die Seite eines Abends nennt nur, wer da singt.
 */
export function stGallenProduktion(html) {
    const [vorn, hinten = ''] = String(html ?? '').split(/<div class="productioncastandcrew__header">\s*Besetzung\s*<\/div>/);
    const zeilen = (teil) => [...teil.matchAll(/<div class="productioncastandcrew__item">([\s\S]*?)<\/div>/g)]
        .map(([, zeile]) => reinerText(zeile).match(/^([^:]+):\s*(.+)$/)).filter(Boolean)
        .map(([, aufgabe, text]) => ({ aufgabe, text }));
    return { team: zeilen(vorn), rollen: zeilen(hinten) };
}

const stGallenSeite = (url) => url.replace(/\/programm\/kalender\/([^/]+)\/\d+\/?$/, '/programm/a-z/$1/');

export function stGallenAbende(html) {
    const auswahl = String(html ?? '').split('js-marker-cast-selector')[1] ?? '';
    const stueck = auswahl.match(/data-baselink="\/programm\/(?:a-z|kalender)\/([^/"]+)\//)?.[1];
    return !stueck ? [] : [...auswahl.split('</select>')[0].matchAll(/<option value="(\d+)"[^>]*>\s*(\d{2})\.(\d{2})\.(\d{4})/g)]
        .map(([, id, t, m, j]) => ({ datum: `${j}-${m}-${t}`, id, url: `https://www.konzertundtheater.ch/programm/kalender/${stueck}/${id}/` }));
}

export const stGallenTag = (html, { id }) => (new RegExp(`js-marker-cast-selector"[^>]*data-performance="${id}"`).test(html) ? stGallenProduktion(html) : null);

/**
 * Staatstheater Meiningen: Zeilen "Rolle: Name". Ein Termin der Stückseite
 * führt zur "Tagesbesetzung" mit dem Dirigenten dieses Abends. Die Stückseite
 * selbst nennt als musikalische Leitung nur, wer als Nächstes dirigiert – für
 * andere Abende bleibt sie offen.
 */
export function meiningenProduktion(html) {
    const [vorn, hinten = ''] = String(html ?? '').split(/<div class="pageContainerWrapper besetzung\b[^>]*>/);
    const zeilen = (teil) => [...teil.matchAll(/<p>\s*<span class="function">([\s\S]*?)<span class="person">([\s\S]*?)<\/p>/g)]
        .map(([, aufgabe, namen]) => ({ aufgabe: reinerText(aufgabe).replace(/\s*:$/, ''), text: reinerText(namen) }));
    const besetzung = zeilen(hinten.split(/<h2>\s*Termine/)[0]).filter(z => !/^es spielt/i.test(z.aufgabe));
    const amAbend = besetzung.filter(z => /^musikalische leitung der vorstellung$/i.test(z.aufgabe));
    return {
        team: [...zeilen(vorn).filter(z => !SERIE_DIRIGAT.test(z.aufgabe)), ...amAbend.map(z => ({ ...z, aufgabe: 'Vorstellungsdirigat' }))],
        rollen: besetzung.filter(z => !amAbend.includes(z)),
    };
}

export const LESER = {
    'bayerische-staatsoper': { lesen: bayerischeLesen, quelle: `${BAYERISCHE}/spielplan/`, lokal: true },
    'oper-leipzig': { lesen: leipzigLesen, quelle: 'https://www.oper-leipzig.de/de/programm' },
    'semperoper': { lesen: semperLesen, quelle: 'https://www.semperoper.de/spielplan.html' },
    'komische-oper-berlin': { lesen: komischeLesen, quelle: 'https://www.komische-oper-berlin.de/spielplan/' },
    'staatsoper-berlin': { lesen: staatsoperLesen, quelle: 'https://www.staatsoper-berlin.de/de/spielplan/' },
    'deutsche-oper-berlin': { lesen: deutscheLesen, quelle: 'https://deutscheoperberlin.de/de_DE/calendar' },
    'oper-frankfurt': { lesen: frankfurtLesen, quelle: 'https://oper-frankfurt.de/de/spielplan/' },
    'staatstheater-mainz': { lesen: mainzLesen, quelle: 'https://www.staatstheater-mainz.com/premieren-26-27' },
    'hamburgische-staatsoper': { lesen: hamburgLesen, quelle: 'https://www.die-hamburgische-staatsoper.de/de/kalender/oper' },
    'wiener-staatsoper': { lesen: wienLesen, quelle: 'https://www.wiener-staatsoper.at/kalender/oper/' },
    'opernhaus-zuerich': { lesen: zuerichLesen, quelle: 'https://www.opernhaus.ch/spielplan/kalendarium/' },
    'oper-koeln': { lesen: koelnLesen, quelle: 'https://www.oper.koeln/spielplan' },
    'staatstheater-stuttgart': { lesen: stuttgartLesen, quelle: 'https://www.staatsoper-stuttgart.de/spielplan/kalender/' },
    'niedersaechsische-staatsoper': { lesen: hannoverLesen, quelle: 'https://staatstheater-hannover.de/de_DE/spielplan/staatsoper' },
    'wuerttembergische-staatstheater': { lesen: wiesbadenLesen, quelle: 'https://www.staatstheater-wiesbaden.de/spielplan/' },
    'nationaltheater-mannheim': { lesen: mannheimLesen, quelle: 'https://www.nationaltheater-mannheim.de/spielplan/' },
    'volksoper-wien': { lesen: volksoperLesen, quelle: 'https://www.volksoper.at/spielplan/' },
    'badisches-staatstheater': { lesen: karlsruheLesen, quelle: 'https://staatstheater-karlsruhe.de/programm/' },
    'dnt-weimar': { lesen: weimarLesen, quelle: 'https://www.dnt-weimar.de/de/programm/' },
    'oper-halle': { lesen: halleLesen, quelle: 'https://www.buehnen-halle.de/de/program' },
    'festspielhaus-baden-baden': { lesen: badenBadenLesen, quelle: 'https://www.festspielhaus.de/de/programm?genre=2' },
    'theater-bielefeld': { lesen: bielefeldLesen, quelle: 'https://www.buo-bielefeld.de/theater/aktuelle-spielzeit/gesang' },
    'oper-graz': { lesen: grazLesen, quelle: 'https://oper-graz.buehnen-graz.com/spielplan/' },
    'tiroler-landestheater': { lesen: innsbruckLesen, quelle: 'https://www.landestheater.at/spielplan' },
    'grand-theatre-geneve': { lesen: genfLesen, quelle: 'https://www.gtg.ch/saison-26-27/' },
    'theater-essen': { lesen: essenLesen, quelle: 'https://www.theater-essen.de/spielplan/' },
    'staatstheater-braunschweig': { lesen: braunschweigLesen, quelle: 'https://staatstheater-braunschweig.de/programm/spielplan' },
    'buehnen-bern': { lesen: bernLesen, quelle: 'https://www.buehnenbern.ch/buhnen-bern/oper/' },
    'theater-krefeld-mg': { lesen: krefeldLesen, quelle: 'https://theater-kr-mg.de/spielplan/' },
    'gaertnerplatztheater': { lesen: gaertnerplatzLesen, quelle: 'https://www.gaertnerplatztheater.de/de/spielplan/index.html' },
    'theater-bonn': { lesen: bonnLesen, quelle: 'https://theater-bonn.de/de_DE/kalender?category=oper' },
    'theater-luebeck': { lesen: luebeckLesen, quelle: 'https://www.theaterluebeck.de/spielplan.html' },
    'oper-chemnitz': { lesen: chemnitzLesen, quelle: 'https://www.theater-chemnitz.de/spielplan' },
    'deutsche-oper-am-rhein': { lesen: rheinLesen, quelle: 'https://www.operamrhein.de/spielplan/kalender/' },
    'oper-dortmund': { lesen: dortmundLesen, quelle: 'https://www.theaterdo.de/oper/' },
    'theater-wuppertal': { lesen: wuppertalLesen, quelle: 'https://www.oper-wuppertal.de/programm/alle-stuecke' },
    'musiktheater-linz': { lesen: linzLesen, quelle: 'https://www.landestheater-linz.at/stuecke' },
    'staatstheater-darmstadt': { lesen: darmstadtLesen, quelle: 'https://www.staatstheater-darmstadt.de/spielplan/' },
    'staatstheater-nuernberg': { lesen: nuernbergLesen, quelle: 'https://staatstheater-nuernberg.de/spielplan-26-27', nurGithub: true },
    'theater-ulm': { lesen: serienLeser('theater-ulm', ulmProduktion), quelle: 'https://www.theater-ulm.de/spielplan' },
    'theater-flensburg': { lesen: serienLeser('theater-flensburg', flensburgProduktion), quelle: 'https://www.sh-landestheater.de/spielplan/index.html' },
    'nordharzer-staedtebundtheater': { lesen: serienLeser('nordharzer-staedtebundtheater', harzProduktion), quelle: 'https://www.harztheater.de/spielplan' },
    'theater-hagen': { lesen: serienLeser('theater-hagen', hagenProduktion), quelle: 'https://www.theaterhagen.de/kalender/alle-termine/' },
    'theater-heidelberg': { lesen: serienLeser('theater-heidelberg', heidelbergProduktion), quelle: 'https://www.theaterheidelberg.de/spielplan/' },
    'landestheater-coburg': { lesen: serienLeser('landestheater-coburg', coburgProduktion), quelle: 'https://www.landestheater-coburg.de/spielplan' },
    'theater-koblenz': { lesen: serienLeser('theater-koblenz', koblenzProduktion), quelle: 'https://theater-koblenz.de/programm/' },
    'theater-aachen': { lesen: tagesLeser('theater-aachen', { links: vorstellungsLinks, tag: wennVom(aachenProduktion), lesen: aachenProduktion }), quelle: 'https://www.theateraachen.de/de/spielplan/kalender.html' },
    'theater-trier': { lesen: tagesLeser('theater-trier', { links: vorstellungsLinks, tag: wennVom(trierProduktion), lesen: trierProduktion }), quelle: 'https://www.theater-trier.de/spielplan/index.html' },
    'luzerner-theater': { lesen: serienLeser('luzerner-theater', luzernProduktion), quelle: 'https://www.luzernertheater.ch/spielplan/kalender' },
    'theater-st-gallen': { lesen: tagesLeser('theater-st-gallen', { stueck: stGallenSeite, links: stGallenAbende, tag: stGallenTag, lesen: stGallenProduktion }), quelle: 'https://www.konzertundtheater.ch/programm/kalender/' },
    'staatstheater-meiningen': { lesen: tagesLeser('staatstheater-meiningen', { links: vorstellungsLinks, tag: wennVom(meiningenProduktion), lesen: meiningenProduktion }), quelle: 'https://www.staatstheater-meiningen.de/spielplan/index-2.html' },
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const trocken = process.argv.includes('--trocken');
    // Nur angleichen, ohne zu lesen: nach einer Änderung am Gedächtnis.
    const nurAngleichen = process.argv.includes('--nur-schreibweisen');
    const gewaehlt = process.argv.slice(2).filter(a => !a.startsWith('--'));
    const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
    let fehler = 0;
    // Ein Tippfehler in der Haus-ID soll nicht wie ein leerer Lauf aussehen.
    for (const id of gewaehlt.filter(id => !LESER[id])) { melden(`${id}: kein Haus mit Besetzungsdaten`); fehler++; }
    const ordner = path.join(WURZEL, ORDNER);
    // Alle Häuser, auch die nicht neu gelesenen: das Angleichen gilt für alle.
    const dateien = Object.fromEntries(fs.existsSync(ordner)
        ? fs.readdirSync(ordner).filter(f => f.endsWith('.json')).map(f => [f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(path.join(ordner, f), 'utf8'))])
        : []);
    for (const [haus, { lesen, quelle, lokal = false, nurGithub = false }] of Object.entries(LESER)) {
        // Die Bayerische Staatsoper lässt nur Abrufe vom eigenen Rechner zu.
        // Ohne eine ausdrücklich genannte Haus-ID bleibt sie daher aus dem
        // automatischen GitHub-Lauf heraus.
        // Nürnberg umgekehrt: Ein Lauf auf dem eigenen Rechner lässt es aus.
        if (nurAngleichen || (gewaehlt.length ? !gewaehlt.includes(haus) : lokal || (nurGithub && !process.env.GITHUB_ACTIONS))) continue;
        const alt = dateien[haus]?.abende || {};
        try {
            const { abende, seiten } = await lesen({ alt, heute });
            const datei = { haus, stand: heute, quelle, abende: zusammenfuehren(alt, abende, heute) };
            console.log(`${haus}: ${seiten} Seiten, ${Object.keys(abende).length} Opernabende mit Mitwirkenden gelesen, ${Object.keys(datei.abende).length} in der Datei.`);
            if (Object.keys(datei.abende).length) dateien[haus] = datei;
        } catch (e) {
            // Ein Haus, das gerade nicht antwortet, behält seine alte Datei.
            melden(`${haus}: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}`);
            fehler++;
        }
    }

    // Platzhalter raus, in allen Häusern – auch in den nicht neu gelesenen.
    for (const datei of Object.values(dateien)) datei.abende = abendeOhnePlatzhalter(datei.abende);

    const gedaechtnisDatei = path.join(WURZEL, SCHREIBWEISEN);
    const gedaechtnis = fs.existsSync(gedaechtnisDatei) ? JSON.parse(fs.readFileSync(gedaechtnisDatei, 'utf8')) : {};
    const geaendert = schreibweisenAngleichen(dateien, gedaechtnis);
    if (geaendert.length) console.log(`Schreibweisen angeglichen: ${geaendert.join('; ')}`);

    if (!trocken) {
        fs.mkdirSync(ordner, { recursive: true });
        for (const [haus, datei] of Object.entries(dateien)) {
            fs.writeFileSync(path.join(ordner, `${haus}.json`), JSON.stringify(datei, null, 1) + '\n');
        }
        const sortiert = Object.fromEntries(Object.entries(gedaechtnis).sort(([a], [b]) => a.localeCompare(b)));
        fs.writeFileSync(gedaechtnisDatei, JSON.stringify(sortiert, null, 1) + '\n');
    }
    if (fehler) process.exitCode = 1;
}
