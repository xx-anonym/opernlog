// Liest die Spielpläne der Häuser im Katalog und schlägt Termine vor.
//
//   node tests/werkzeug/spielplaene-lesen.mjs [ausgabe.json] [haus-id …] [--werke id,id] [--straenge 4]
//
//   haus-id     nur diese Häuser lesen – etwa nach einer Änderung an ihren
//               Quellen. Übernehmen mit `spielplan-uebernehmen.mjs … --dazu`:
//               dann ändern sich nur die Einträge dieser Häuser.
//   --werke     nur nach diesen Werken suchen – für ein Werk, das neu in den
//               Katalog gekommen ist. Das Ergebnis mit
//               `spielplan-uebernehmen.mjs ausgabe.json --dazu` übernehmen:
//               dann ändern sich nur die Einträge dieser Werke.
//   --straenge  so viele Häuser gleichzeitig (Standard 4). Je Haus bleibt es
//               bei einer Seite nach der anderen.
//
// Die Werke kommen aus src/data/operas.js und aus der Datenbank
// (catalog_operas) – was der Admin in der App anlegt, wird mitgesucht.
//
// Gedacht für einen Lauf je Spielzeit, im September, dazu ein kleiner im
// Januar – viele Stadttheater stellen die Termine fürs Frühjahr erst im
// Winter online. Das Ergebnis ist ein VORSCHLAG: jede Zeile wird von Hand
// durchgesehen, bevor sie in src/data/spielplan.js landet. Wie alle
// Werkzeuge hier schlägt es vor und entscheidet nicht.
//
// Vorgehen je Haus:
//   1. Einstiegsseiten aus spielplan-quellen.json laden, wie ein Browser (viele
//      Spielpläne entstehen erst per JavaScript).
//   2. Dazu Übersichtsseiten der Spielzeit, die dort verlinkt sind
//      ("Spielzeit 2026/27", "Premieren", "Repertoire", "Oper" …).
//   3. Jeder Link, dessen Text ein Werk aus dem Katalog nennt, führt auf die
//      Seite der Produktion. Dort stehen die Termine.
//   4. Auf der Produktionsseite: Termine lesen, und nachsehen, ob der
//      Komponist genannt ist und ob es nach Ballett oder Schauspiel aussieht –
//      "Faust" ist in Deutschland meist Goethe, "Macbeth" meist Shakespeare.
//
// Höflich: je Haus eine Seite nach der anderen.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { operas } from '../../src/data/operas.js';
import { operaHouses } from '../../src/data/operaHouses.js';
import { heuteIso } from '../../src/data/spielplanAbfrage.js';
import { werkeAusDatenbank, haeuserAusDatenbank } from './datenbank-werke.mjs';
import { gesperrt, gesperrteSeiten, zweiterVersuchLohnt, besseresErgebnis } from './spielplan-lesequalitaet.mjs';
import { termineAusText, termineMitZeiten, termineLesen, beginnFinden, saisonAusAdresse, zeitenAusKalender, monatAusAdresse, zeitenAusLd } from './spielplan-termine.mjs';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const QUELLEN = JSON.parse(fs.readFileSync(path.join(WURZEL, 'tests/werkzeug/spielplan-quellen.json'), 'utf8'));


// Andere Titel, unter denen dieselben Werke auf Spielplänen stehen.
// Genf und Lausanne spielen unter französischem Titel: "Le Tour d'écrou"
// stand bis 16.11.2026 nicht hier, und Lausanne fehlte damit ganz.
export const ANDERE_TITEL = {
    'zauberflote': ['Zauberflöte', 'Zauberfloete', 'The Magic Flute', 'La Flûte enchantée'],
    'nozze-di-figaro': ['Die Hochzeit des Figaro', 'Figaros Hochzeit', 'Le nozze di Figaro', 'Les Noces de Figaro'],
    'cosi-fan-tutte': ['Cosi fan tutte'],
    'entfuehrung': ['Entführung aus dem Serail', "L'Enlèvement au sérail"],
    'clemenza-di-tito': ['La clemenza di Tito', 'Titus'],
    'il-trovatore': ['Der Troubadour', 'Le Trouvère'],
    'don-carlos': ['Don Carlo'],
    'forza-del-destino': ['Die Macht des Schicksals', 'La Force du destin'],
    'un-ballo-in-maschera': ['Ein Maskenball', 'Un bal masqué'],
    'meistersinger': ['Meistersinger von Nürnberg', 'Les Maîtres chanteurs de Nuremberg', 'Les Maîtres chanteurs'],
    'fliegender-hollaender': ['Fliegende Holländer', 'Der Fliegende Holländer', 'Le Vaisseau fantôme'],
    'la-boheme': ['La bohème', 'La Boheme'],
    'fanciulla-del-west': ['Das Mädchen aus dem goldenen Westen', 'La fanciulla del West', 'La Fille du Far West', 'La Fille du Far-West'],
    'gianni-schicchi': ['Il trittico', 'Das Triptychon'],
    'suor-angelica': ['Il trittico', 'Das Triptychon', 'Schwester Angelica'],
    'il-tabarro': ['Il trittico', 'Das Triptychon', 'Der Mantel'],
    // aus der Datenbank: der ganze Abend; die drei Teile oben bekommen ihn auch
    'il-trittico': ['Trittico', 'Das Triptychon'],
    'rosenkavalier': ['Rosenkavalier', 'Le Chevalier à la rose'],
    'frau-ohne-schatten': ['Frau ohne Schatten', 'La Femme sans ombre'],
    'freischuetz': ['Freischütz'],
    'haensel-gretel': ['Hänsel & Gretel', 'Hänsel et Gretel', 'Hansel et Gretel'],
    'giulio-cesare': ['Giulio Cesare', 'Julius Caesar', 'Jules César'],
    'barbiere': ['Der Barbier von Sevilla', 'Il barbiere di Siviglia', 'Barbier von Sevilla', 'Le Barbier de Séville'],
    'cenerentola': ['Aschenputtel', 'La Cenerentola'],
    'guglielmo-tell': ['Wilhelm Tell', 'Guglielmo Tell'],
    'ring-rheingold': ['Rheingold', "L'Or du Rhin"],
    'ring-walkuere': ['Walküre', 'La Walkyrie'],
    'tristan': ['Tristan & Isolde', 'Tristan et Isolde'],
    'madama-butterfly': ['Madame Butterfly'],
    'i-puritani': ['Die Puritaner', 'Les Puritains'],
    'la-sonnambula': ['Die Nachtwandlerin', 'La Somnambule'],
    // Gounods Faust hieß auf deutschen Bühnen lange "Margarethe".
    'faust': ['Margarethe'],
    'otello': ['Othello'],
    'wildschuetz': ['Wildschütz'],
    'dido-aeneas': ['Dido und Aeneas', 'Didon et Énée'],
    'akhnaten': ['Echnaton'],
    'doctor-atomic': ['Dr. Atomic'],
    // aus der Datenbank; deutsche Häuser spielen sie oft unter deutschem Titel
    'la-gazza-ladra': ['Die diebische Elster', 'Diebische Elster'],
    'l-italiana-in-algeri': ['Die Italienerin in Algier', 'Italienerin in Algier', "L'Italiana in Algeri"],
    'il-viaggio-a-reims': ['Die Reise nach Reims', 'Reise nach Reims', 'Le Voyage à Reims', 'Le voyage a Reims', 'The Journey to Reims'],
    'orpheus-in-der-unterwelt': ['Orphée aux enfers', 'Orphee aux enfers', 'Orpheus in the Underworld', 'Orfeo all\'inferno'],
    'the-greek-passion': ['Die griechische Passion', 'Griechische Passion', 'Řecké pašije', 'Recke pasije', 'La Passion grecque'],
    'elisir': ["L’elisir d’amore", 'Der Liebestrank', "L'elisir d'amore", "L'Élixir d'amour"],
    'jenufa': ['Jenufa', 'Její pastorkyňa'],
    'katja-kabanova': ['Katja Kabanowa', 'Káťa Kabanová'],
    'schlaue-fuechslein': ['Schlaue Füchslein', 'La Petite Renarde rusée'],
    'blaubart': ['Herzog Blaubarts Burg', 'Bluebeard', 'Le Château de Barbe-Bleue'],
    'eugen-onegin': ['Eugene Onegin', 'Jewgeni Onegin', 'Eugène Onéguine'],
    'pique-dame': ['Pikowaja dama', 'Queen of Spades', 'La Dame de pique'],
    'boris-godunow': ['Boris Godunov', 'Boris Godounov'],
    'hoffmanns-erzaehlungen': ["Les Contes d'Hoffmann", 'Les Contes d’Hoffmann', 'Hoffmanns Erzählungen'],
    'samson-dalila': ['Samson und Dalila', 'Samson et Dalila'],
    'verkaufte-braut': ['Verkaufte Braut', 'Prodaná nevěsta', 'La Fiancée vendue'],
    'lady-macbeth': ['Lady Macbeth von Mzensk', 'Lady Macbeth of Mtsensk', 'Lady Macbeth'],
    'pelleas': ['Pelléas et Mélisande', 'Pelleas und Melisande'],
    'tote-stadt': ['Tote Stadt', 'La Ville morte'],
    'lustige-witwe': ['Lustige Witwe', 'La Veuve joyeuse'],
    'land-des-laechelns': ['Land des Lächelns', 'Le Pays du sourire'],
    'fledermaus': ['Fledermaus', 'La Chauve-Souris'],
    'csardasfuerstin': ['Csárdásfürstin', 'Csardasfürstin'],
    'orfeo-euridice': ['Orpheus und Eurydike', 'Orphée et Eurydice', 'Orfeo ed Euridice'],
    'iphigenie-tauride': ['Iphigenie auf Tauris', 'Iphigénie en Tauride'],
    'orfeo': ["L'Orfeo", 'L’Orfeo'],
    'poppea': ["L'incoronazione di Poppea", 'L’incoronazione di Poppea', 'Die Krönung der Poppea', 'Le Couronnement de Poppée'],
    'les-troyens': ['Die Trojaner'],
    'perlenfischer': ['Die Perlenfischer', 'Les Pêcheurs de perles'],
    'fuerst-igor': ['Fürst Igor', 'Prince Igor', 'Le Prince Igor'],
    'cavalleria-rusticana': ['Cavalleria rusticana'],
    'pagliacci': ['Der Bajazzo', 'I Pagliacci'],
    'liebe-drei-orangen': ['Die Liebe zu den drei Orangen', 'L’amour des trois oranges', "L'amour des trois oranges"],
    'mahagonny': ['Mahagonny'],
    'porgy-bess': ['Porgy & Bess'],
    'rake-progress': ["The Rake’s Progress", "The Rake's Progress"],
    'dialogues-carmelites': ['Dialogues des Carmélites', 'Gespräche der Karmelitinnen'],
    'turn-of-screw': ['The Turn of the Screw', "Le Tour d'écrou"],
    'midsummer-nights-dream': ["A Midsummer Night’s Dream", 'Ein Sommernachtstraum', "Le Songe d'une nuit d'été"],
    'ariadne-naxos': ['Ariane à Naxos'],
    'soldaten': ['Les Soldats'],
    'ring-goetterdaemmerung': ['Götterdämmerung', 'Le Crépuscule des dieux'],
};

// Diese Titel sind auch Schauspiele, Ballette oder Namen. Dort braucht es den
// Komponisten auf der Seite, sonst wird der Treffer als unsicher markiert.
const MEHRDEUTIG = new Set(['faust', 'macbeth', 'otello', 'elektra', 'salome', 'carmen', 'siegfried', 'undine',
    'martha', 'oberon', 'daphne', 'intermezzo', 'capriccio', 'manon', 'lulu', 'norma', 'alcina', 'werther',
    'midsummer-nights-dream', 'haensel-gretel', 'orfeo', 'guglielmo-tell', 'cenerentola', 'marnie', 'rusalka',
    'arabella', 'falstaff', 'idomeneo', 'parsifal', 'lohengrin', 'tosca', 'aida', 'nabucco']);

// Weiche Trennstriche und Zeichen ohne Breite fallen weg: die Wiener
// Staatsoper schreibt "Fleder\u00admaus", damit das Wort umbrechen kann.
const norm = s => String(s || '').toLowerCase().normalize('NFC').replace(/[\u00ad\u200b-\u200d\u2060]/g, '').replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

// Kinderfassungen sind nicht das Werk – wer "Die Zauberflöte" sehen will,
// meint nicht die Stunde für Grundschüler.
// Dazu die bekannten Bearbeitungen: "Papageno spielt auf der Zauberflöte"
// (Halle), "Die kleine Zauberflöte" (Salzburg).
export const KINDERFASSUNG = /für kinder|kinderfassung|kinderoper|kinderkonzert|familienkonzert|für kids|gekürzte fassung|kurzfassung|papageno spielt|kleine zauberfl/i;
/**
 * Ein Ballett nach der Oper ist nicht die Oper. Die Oper Leipzig spielt
 * "Carmen (Ballett)" neben Bizets Carmen, und weil die Ballettseite Bizet
 * nennt, landeten ihre Termine bei der Oper. Erkennbar am Titel oder an dem
 * Teil der Adresse, der das Werk nennt ("carmen-ballett") – nicht an einer
 * Sparte "oper-ballett" weiter vorn.
 */
export function ballettFassung(kopf, href, slugs) {
    if (/\(\s*ballett?\s*\)/i.test(kopf)) return true;
    let teile = [];
    try { teile = new URL(href).pathname.split('/').map(t => slug(entschluesselt(t))); } catch { /* keine Adresse */ }
    return teile.some(t => /ballet/.test(t) && slugs.some(sl => t.includes(sl)));
}

const slug = s => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Wie Häuser dieselben Komponisten sonst schreiben (Schlüssel ohne Akzente).
// Ohne sie fiel etwa Pique Dame an der Deutschen Oper Berlin heraus, die
// "Tschaikowski" schreibt.
const KOMPONIST_SCHREIBWEISEN = {
    tschaikowsky: ['tschaikowski', 'tschajkowski', 'tschaikowskij', 'tschajkowskij', 'tchaikovsky', 'tschaikovsky', 'tchaikowsky'],
    mussorgsky: ['mussorgski', 'mussorgskij', 'moussorgsky', 'musorgski'],
    prokofjew: ['prokofiev', 'prokofieff', 'prokofjev', 'prokofjeff'],
    strawinsky: ['stravinsky', 'strawinski'],
    schostakowitsch: ['shostakovich', 'schostakowitch'],
    handel: ['haendel'],
};

/**
 * Der Nachname des Komponisten als Muster. ß und ss gelten gleich: der
 * Katalog schreibt "Strauss", die Volksoper und Karlsruhe "Strauß" – sonst
 * fiel dort die Fledermaus als "Komponist nicht genannt" heraus. Akzente
 * zählen nicht ("Dvorak", "Janacek", "Lehar"), und bekannte andere
 * Schreibweisen gelten mit.
 * @returns {{test: (text: string) => boolean}}
 */
export function komponistMuster(nachname) {
    const basis = ohneAkzente(nachname);
    const formen = [basis, ...(KOMPONIST_SCHREIBWEISEN[basis] || [])];
    const re = new RegExp(formen.map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ss|ß/g, '(?:ss|ß)')).join('|'), 'i');
    return { test: text => re.test(ohneAkzente(text)) };
}

// Adressen schreiben Umlaute oft aus und lassen Apostrophe weg: Zürich hat
// "die-walkuere" und "lelisir-damore". Beides zählt.
const adressFormen = t => [slug(t), slug(t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')), slug(t.replace(/'/g, ''))];

// Titel im Text ohne Akzente vergleichen: Häuser schreiben "Andrea Chenier",
// "Aïda", "Katja Kabanova", "Les Pecheurs de perles". Umlaute zählen dabei
// wie ihr Grundbuchstabe – "Hänsel" trifft "Hänsel" wie bisher.
const ohneAkzente = s => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const trifft = (w, text) => { const t = ohneAkzente(text); return w.muster.some(m => m.test(t)); };

// Dazu die anderen Titel, die der Admin im Formular zum Werk eingetragen hat
// (catalog_operas.andere_titel).
export function alsWerk(o) {
    const ausFormular = Array.isArray(o.andere_titel) ? o.andere_titel : [];
    const titel = [...new Set([o.title, ...(ANDERE_TITEL[o.id] || []), ...ausFormular].filter(Boolean).map(norm))];
    const nachname = o.composer.replace(/\s+(II|I|Sohn|der Jüngere)$/i, '').split(' ').pop();
    return {
        id: o.id,
        titel,
        slugs: [...new Set(titel.flatMap(adressFormen).filter(s => s.length >= 4))],
        komponist: komponistMuster(nachname),
        nachname,
        // Nur Titel, die für sich stehen: "Siegfried" soll nicht in
        // "Siegfried Jerusalem" treffen, "Aida" nicht in "Aidan".
        muster: titel.map(t => new RegExp(`(^|[^a-z0-9ß])${ohneAkzente(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9ß])`, 'i')),
    };
}

// Die Werke aus operas.js; main() nimmt die aus der Datenbank dazu.
const WERKE = [];

/** Nimmt Werke ({id, title, composer}) in die Suche auf, die dort noch fehlen. */
export function werkeErgaenzen(liste) {
    for (const o of liste) if (o?.id && o.title && o.composer && !WERKE.some(w => w.id === o.id)) WERKE.push(alsWerk(o));
}
werkeErgaenzen(operas);

function werkeImText(text) {
    const t = norm(text);
    return WERKE.filter(w => trifft(w, t));
}

function seitenPfad(href) {
    try { return slug(entschluesselt(new URL(href).pathname)); } catch { return ''; }
}

// Mit --werke: nur diese. Gesucht wird trotzdem im ganzen Katalog, sonst
// hielte man die Seite von "Lady Macbeth von Mzensk" für "Macbeth".
let SUCHE = null;

export function werkeImLink(text, href, suche = SUCHE) {
    const treffer = new Set(werkeImText(text).map(w => w.id));
    const pfad = seitenPfad(href);
    for (const w of WERKE) if (w.slugs.some(s => pfad.includes(s))) treffer.add(w.id);
    const ids = ohneEnthaltene([...treffer]);
    return suche ? ids.filter(id => suche.has(id)) : ids;
}

// "Lady Macbeth von Mzensk" enthält "Macbeth", "Götterdämmerung" nicht, aber
// "Don Carlo" steckt in "Don Carlos". Trifft ein längerer Titel, fällt der
// darin enthaltene kürzere weg.
function ohneEnthaltene(ids) {
    const titelVon = id => WERKE.find(w => w.id === id).titel;
    return ids.filter(id => !ids.some(anderes => anderes !== id
        && titelVon(id).every(t => titelVon(anderes).some(l => l.length > t.length && l.includes(t)))));
}

// Eine Vorstellung im Pfad: ".../2026-10-03/" oder ".../03-10-2026/1930" (Nürnberg).
const VORSTELLUNG_IM_PFAD = /\/(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4}(\/\d{3,4})?)\/?$/;

// Links auf Dateien statt Seiten: Kalendereinträge, Programmhefte, Bilder.
// Theater Kiel setzt neben jeden Titel im Kalender "ical.php?ID_Vorstellung=…";
// als Produktionsseite gezählt, belegten diese Downloads beide Plätze je
// Werk, und die echte Seite mit dem Komponisten kam nie dran.
const DATEI = /\.(ics|pdf|jpg|png|mp3|mp4)$|\/ical(\.php)?$/i;

/** Führt der Link auf eine Datei statt auf eine Seite? */
export function dateiLink(href) {
    try { return DATEI.test(new URL(href).pathname); } catch { return true; }
}

export function produktionsSeite(url) {
    try {
        const u = new URL(url);
        let geaendert = false;
        if (VORSTELLUNG_IM_PFAD.test(u.pathname)) { u.pathname = u.pathname.replace(VORSTELLUNG_IM_PFAD, '/'); geaendert = true; }
        if (/event|date|datum|termin|id_/i.test(u.search)) { u.search = ''; geaendert = true; }
        return geaendert ? u.href : null;
    } catch { return null; }
}

// Wie sehr eine Adresse nach einer einzelnen Vorstellung aussieht: 0 für die
// Seite einer Produktion, 2 für ein Datum in Pfad oder Abfrage.
function rang(url) {
    if (VORSTELLUNG_IM_PFAD.test(url.split(/[?#]/)[0]) || /[?&](event|date|datum|termin|id_)/i.test(url)) return 2;
    if (/\/\d{3,}\/?$/.test(url)) return 1;
    return 0;
}

// Nebenveranstaltungen zu einem Werk sind keine Vorstellungen.
// "Hör’n Sie mal!" ist in Hannover eine Einführung zum Hören.
// "Preview «Elektra»" (Zürich): eine Einführung um halb zwölf, kein Abend.
// "Vor der Premiere", "Drumherum", "Musiktheaterclub" (Graz): Begleitprogramm.
// "Premierenfieber" (Gärtnerplatz): eine Stunde Einblick vor der Premiere.
// "Oper extra" (Frankfurt): Matinee zur Neuproduktion; "Opera Next Level":
// Probenbesuch für Junge.
export const NEBENHER = /einführung|matinee|öffentliche probe|probe|opernlab|workshop|führung|gespräch|podcast|nachgespräch|werkstatt|begegnung|einblick|soir[ée]e|kostprobe|stream|lecture|hör.?n sie mal|preview|vor der premiere|premierenfieber|drumherum|musiktheaterclub|operaktiv|oper extra|opera next level/i;

// Artikel über ein Stück sind keine Seiten der Produktion: Bonn erzählt im
// Magazin von Galas vergangener Spielzeiten ("Am 11. Mai erlebte das
// Publikum …", ohne Jahr), und die Seite der Produktion kam dahinter nicht
// mehr dran. Cottbus nennt seine Produktionsseiten "artikel-…" – die zählen.
// Seiten von Sängerinnen und Sängern ebenso: Hannover führt Carmen Fuggiss
// unter ".../ensemble-staatsoper/carmen-fuggiss.169120"; der Name enthält
// "Carmen", und ihre Auftritte in anderen Stücken wurden zu Carmen-Terminen.
export const ARTIKEL = /\/magazin(\/|\.|$)|_magazin\b|\/blog\b|blind[_-]date|\/ensemble[^/]*\/[^/]+|\/(kuenstler|künstler|artists?|personen)\//i;

// Knöpfe, die weitere Termine nachladen. Die Deutsche Oper Berlin zeigt im
// Monatskalender erst die halbe Liste; der Rest kommt mit "weitere
// Spieltage anzeigen" – ohne den Klick fehlten dort die Uhrzeiten der
// zweiten Monatshälfte.
// Überschriften zugeklappter Terminlisten, die seite() aufklappt: "Termine"
// (Burg Gars), "Termine & Karten", und andersherum "Karten / Termine"
// (Theater Bremen – dort fehlten deshalb fast alle Daten).
export const TERMINE_TITEL = /^\s*(alle\s+)?(spiel)?termine(\s*(und|&)\s*(karten|tickets))?\s*$|^\s*(karten|tickets)\s*(\/|&|und)\s*termine\s*$|^\s*(vorstellungen|dates|performances)\s*$/i;

export const NACHLADEN = /^\s*(mehr (laden|anzeigen)|(mehr|weitere|alle) (termine|vorstellungen|spieltage)( laden| anzeigen)?|weitere laden|load more|show more)\s*$/i;
// Knöpfe, die das Werkzeug direkt auslöst, auch wenn Playwright sie für
// verdeckt hält: nur solche, die ausdrücklich Termine nachladen – ein
// allgemeines "Mehr anzeigen" klappt oft nur einen Text auf.
// "ALLE TERMINE ANZEIGEN" (Koblenz): die Seite zeigt sonst nur drei.
export const NACHLADEN_DIREKT = /^\s*(mehr|weitere|alle) (termine|vorstellungen|spieltage)( laden| anzeigen)?\s*$/i;

const UEBERSICHT = /spielzeit\s*(20)?2[67]|saison\s*(20)?2[67]|premieren|repertoire|musiktheater|^oper$|^opera$|produktionen|stücke|programm 20?2[67]|season 20?2[67]|alle vorstellungen|festspiele 2027|programm 2027/i;
const HINWEISE = [['ballett', /ballett|ballet|tanzstück|choreograf/i], ['schauspiel', /schauspiel(?!haus)|theaterstück|nach william shakespeare|von johann wolfgang|drama von/i],
    ['konzert', /sinfoniekonzert|konzert(?!ant)|liederabend|gala/i], ['kinder', /für kinder|kinderoper|familien|ab \d+ jahren/i], ['konzertant', /konzertant/i]];

// Im zugeklappten Menü zählt nur, was ganz eine Übersicht benennt: Graz hat
// dort "Musiktheaterclub 1", Hamburg "Premieren-Abo (PrA)".
const UEBERSICHT_MENUE = /^((spielzeit|saison|season|programm)\s*(20)?2[67]\S*|premieren|repertoire|musiktheater|oper|opera|(alle )?produktionen|(unsere )?stücke|alle vorstellungen)$/i;

/**
 * Links einer Seite auf Übersichten der Spielzeit, auf demselben Server.
 * Sichtbare zuerst: das zugeklappte Menü steht oben im Dokument, und seine
 * Links verdrängten sonst die aus dem Inhalt – es sind höchstens vier.
 */
export function uebersichtsSeiten(links, seitenUrl) {
    const server = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
    const ursprung = server(seitenUrl);
    // Nennt die Adresse schon ein Werk, ist es dessen Seite, keine Übersicht:
    // Burg Gars verlinkt unter "Oper" direkt die Bohème – als Übersicht
    // gelesen, fiel sie als Produktionsseite weg.
    const passend = links.filter(l => server(l.href) === ursprung && !werkeImLink('', l.href, null).length
        && (l.verborgen ? UEBERSICHT_MENUE.test(l.text || l.menueText || '') : UEBERSICHT.test(l.text)));
    return [...new Set([...passend.filter(l => !l.verborgen), ...passend.filter(l => l.verborgen)].map(l => l.href))];
}

/**
 * Die Termine einer Produktionsseite. Termine mit Uhrzeit im Text gehen vor;
 * nur ohne sie zählen auch Daten aus Attributen (d.zusatz). Ausnahme: nennt
 * der Text nur einen Termin, und das in einem Satz ("Mit Audiodeskription am
 * 11.12.2026, 17.00 Uhr"), während die Attribute ihn und weitere tragen, dann
 * ist die Terminliste in den Attributen – Gelsenkirchen verlor so bei Tosca
 * zehn von elf Vorstellungen.
 *
 * Fehlt im Text die Uhrzeit, kommt sie aus schema.org-Events oder
 * <time datetime>-Angaben der Seite (d.ereignisse), soweit eindeutig.
 *
 * @param {{text: string, zusatz: string, ereignisse?: {start: string, ende?: string}[]}} d  gelesene Seite
 * @param {{ortJeTermin?: string}} q  Quelle des Hauses
 * @returns {{termine: string[], zeiten: Object<string, string>, ohneUhrzeit: boolean}}
 */
export function seitenTermine(d, fenster, q = {}) {
    const erg = termineDerSeite(d, fenster, q);
    // Die Uhrzeit aus den strukturierten Daten, wo der Text keine nennt –
    // nur für Termine, die die Seite ohnehin hat.
    const ausLd = zeitenAusLd(d.ereignisse, fenster);
    for (const t of erg.termine) if (!erg.zeiten[t] && ausLd[t]) erg.zeiten[t] = ausLd[t];
    // Nennt die Seite ihre Vorstellungen strukturiert, ist ein Datum ohne
    // Uhrzeit, das dort fehlt, falsch gelesen: Zürich führt Besetzungen mit
    // Daten ohne Jahr ("20, 25 Sept. / 06, 18 … Okt."), und nach "23 Apr."
    // landete der September im Jahr 2027.
    const strukturiert = new Set((d.ereignisse || []).map(e => /^20\d\d-\d\d-\d\d/.exec(e.start || '')?.[0])
        .filter(t => t && t >= fenster.von && t <= fenster.bis));
    if (strukturiert.size >= 3) erg.termine = erg.termine.filter(t => erg.zeiten[t] || strukturiert.has(t));
    // Umgekehrt: Steht ein Tag im Text nur in einer Datumsleiste ohne
    // Uhrzeit, die Seite führt ihn aber als Event mit Beginn, zählt er mit.
    // Das Mainfranken Theater Würzburg nennt oben alle Vorstellungen ("Di
    // 15.12. Mi 23.12. …"), den Beginn im Text nur für die gewählte – und die
    // Termine mit Uhrzeit verdrängten die Leiste: Nabucco hatte zwei statt
    // sechs Termine (17.11.2026). Beides muss stimmen, Text und Event.
    if (!erg.ohneUhrzeit && strukturiert.size >= 3) {
        const imText = new Set(termineAusText(d.text || '', fenster));
        const abgesagt = new Set(erg.abgesagt || []);
        for (const t of strukturiert) {
            if (erg.termine.includes(t) || !imText.has(t) || !ausLd[t] || abgesagt.has(t)) continue;
            erg.termine.push(t);
            erg.zeiten[t] = ausLd[t];
        }
        erg.termine.sort();
    }
    delete erg.abgesagt;
    // Ein Tag ohne Jahr und ohne Uhrzeit, den die Seite anderswo mit einem
    // vergangenen Jahr nennt, ist jener Tag: Bonn titelt "PREMIERE AM
    // 3. OKTOBER IM OPERNHAUS" über "Premiere 3. Oktober 2024".
    const tagDavor = new Date(Date.parse(`${fenster.von}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
    const vorbei = new Set(termineLesen(d.text || '', { von: '1900-01-01', bis: tagDavor }, null, { nurMitJahr: true }).termine.map(t => t.slice(5)));
    const genannt = new Set(termineLesen(d.text || '', fenster, null, { nurMitJahr: true }).termine);
    erg.termine = erg.termine.filter(t => erg.zeiten[t] || genannt.has(t) || !vorbei.has(t.slice(5)));
    return erg;
}

function termineDerSeite(d, fenster, q) {
    // Die Quelle sagt, wo die Terminliste steht: nur die zählt. Erfurt hebt
    // im Text Premiere, Matinee und "Rang frei!" hervor; die Vorstellungen
    // stehen nur im Reiter "Termine".
    if (d.eintraege?.length) {
        const termine = new Set();
        const zeiten = {};
        for (const { datum, text } of d.eintraege) {
            const tag = /^20\d\d-\d\d-\d\d/.exec(datum)?.[0];
            if (!tag || tag < fenster.von || tag > fenster.bis) continue;
            termine.add(tag);
            const zeit = beginnFinden([text]);
            if (zeit && !zeiten[tag]) zeiten[tag] = zeit;
        }
        return { termine: [...termine].sort(), zeiten, ohneUhrzeit: !Object.keys(zeiten).length };
    }
    const ort = q.ortJeTermin || undefined;
    // Nur die laufende oder eine spätere Spielzeit: Oldenburg führt die
    // Wiederaufnahme des Barbiers unter ".../spielzeit-25/26/...".
    const ausAdresse = saisonAusAdresse(d.endUrl);
    const laufend = Number(fenster.von.slice(0, 4)) - (Number(fenster.von.slice(5, 7)) >= 8 ? 0 : 1);
    const saison = ausAdresse && ausAdresse >= laufend ? ausAdresse : undefined;
    const { termine: mitUhrzeit, zeiten, abgesagt } = termineMitZeiten(d.text, fenster, { ort, saison });
    // Nennt der Text Vorstellungen, aber alle abgesagt, gibt es keine – in
    // den Attributen stehen dieselben Daten noch einmal (Krefeld verschob
    // Blaubart in die nächste Spielzeit und ließ jeden Termin mit "Entfällt"
    // stehen).
    if (!mitUhrzeit.length && abgesagt.length) return { termine: [], zeiten: {}, ohneUhrzeit: true };
    const ohneAbgesagte = termine => termine.filter(t => !abgesagt.includes(t));
    // Daten aus Attributen haben keinen Eintrag, in dem ein Ort stehen könnte.
    if (ort) return mitUhrzeit.length ? { termine: mitUhrzeit, zeiten, ohneUhrzeit: false }
        : { termine: ohneAbgesagte(termineAusText(d.text, fenster, { ort, saison })), zeiten: {}, ohneUhrzeit: true };
    if (mitUhrzeit.length === 1) {
        const [einer] = mitUhrzeit;
        const ausAttributen = termineAusText(d.zusatz || '', fenster);
        const imSatz = d.text.split('\n').some(z => /\bam\s+\d/i.test(z) && termineAusText(z, fenster).includes(einer));
        if (imSatz && ausAttributen.length > 1 && ausAttributen.includes(einer)) {
            return { termine: ohneAbgesagte(termineAusText(`${d.text}\n${d.zusatz}`, fenster, { saison })), zeiten: {}, ohneUhrzeit: true };
        }
    }
    if (mitUhrzeit.length) return { termine: mitUhrzeit, zeiten, ohneUhrzeit: false, abgesagt };
    return { termine: termineAusText(`${d.text}\n${d.zusatz}`, fenster, { saison }), zeiten, ohneUhrzeit: true };
}

/**
 * Die Ansichten der einzelnen Termine einer Produktionsseite. Die Oper
 * Frankfurt nennt auf der Seite alle Daten, den Beginn aber nur für den
 * gewählten; jeder Termin hat einen eigenen Link ("?id_datum=4972#date").
 * Nur Links auf dieselbe Seite, jeder einmal.
 *
 * @param {{href: string}[]} links
 * @param {string} seitenUrl
 * @param {string} muster  Stück der Adresse, etwa "id_datum="
 * @returns {string[]}
 */
export function terminAnsichten(links, seitenUrl, muster) {
    const pfad = u => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return null; } };
    const hier = pfad(seitenUrl);
    return [...new Set(links.map(l => l.href.split('#')[0])
        .filter(h => h.includes(muster) && pfad(h) === hier && h !== seitenUrl.split('#')[0]))];
}

/**
 * Das Verzeichnis der Produktionsseiten: das mit den meisten Werken (ab
 * fünf), in dem ein Werk kaum mehr als eine Seite hat. Die Staatsoper Berlin
 * verlinkt je Vorstellung eine Ticketseite ("spielplan/ticket/tosca.153990")
 * – das sind die meisten Adressen, aber nicht die Seiten der Produktionen.
 *
 * @param {Map<string, Set<string>>} kandidaten  Adresse -> Werke
 * @returns {string|null}
 */
export function hauptVerzeichnis(kandidaten) {
    const je = new Map(); // Verzeichnis -> {seiten, werke}
    for (const [u, ids] of kandidaten) {
        const v = verzeichnis(u);
        if (!je.has(v)) je.set(v, { seiten: 0, werke: new Set() });
        je.get(v).seiten++;
        ids.forEach(id => je.get(v).werke.add(id));
    }
    const [haupt] = [...je].filter(([, x]) => x.werke.size >= 5 && x.seiten <= 1.5 * x.werke.size)
        .sort((a, b) => b[1].werke.size - a[1].werke.size)[0] || [];
    return haupt ?? null;
}

/** Das Verzeichnis einer Adresse ohne den letzten Teil und ohne Nummer: "/de/programm/aida/234684" -> "de/programm". */
export function verzeichnis(url) {
    try {
        const teile = new URL(url).pathname.split('/').filter(Boolean);
        if (teile.length && /^\d+$/.test(teile.at(-1))) teile.pop();
        return teile.slice(0, -1).join('/');
    } catch { return ''; }
}

/**
 * Welche Kandidaten gelesen werden: je Werk höchstens zwei Seiten, je Haus
 * höchstens `grenze`. Kalender, die jede Vorstellung einzeln verlinken,
 * erschöpften sonst das Kontingent mit dem ersten Werk. Seiten ohne Nummer im
 * Pfad zuerst – das sind meist die Seiten der Produktion mit allen Terminen –,
 * unter ihnen die, deren Adresse das Werk nennt.
 * Erst bekommt jedes Werk seine beste Seite, dann die zweite: in Wien und
 * München reichte die Grenze sonst nur für 30 Werke, und der Rest fiel weg.
 * Wien hat über 50 Werke im Repertoire, oft mit zwei Seiten ("don-carlo"
 * ohne Termine, "don-carlos" mit) – daher 100.
 *
 * @param {Map<string, Set<string>>} kandidaten  Adresse -> Werke
 * @param {Set<string>} gesehen  schon gelesene Übersichtsseiten
 * @returns {Map<string, Set<string>>} Adresse -> Werke, in Lesereihenfolge
 */
export function seitenAuswahl(kandidaten, gesehen = new Set(), grenze = 100) {
    const jeWerk = new Map();
    for (const [url, ids] of kandidaten) for (const id of ids) {
        if (gesehen.has(url)) continue;
        if (!jeWerk.has(id)) jeWerk.set(id, []);
        jeWerk.get(id).push(url);
    }
    // Nennt die Adresse das Werk, ist es eher die Produktion als eine
    // Nebenveranstaltung dazu: in Frankfurt verdrängten "kinderbetreuung/"
    // und "opera-next-level/" die Seite von Hänsel und Gretel.
    const nennt = (url, id) => (WERKE.find(w => w.id === id)?.slugs || []).some(sl => seitenPfad(url).includes(sl)) ? 0 : 1;
    // Die Seiten der Produktionen liegen meist in einem Verzeichnis
    // ("/de/programm/"), Sonderseiten daneben: in Bonn verdrängten
    // "barbier-party" und "zusatzvorstellung/…" die Seite des Barbiers.
    const haupt = hauptVerzeichnis(kandidaten);
    const abseits = url => haupt !== null && verzeichnis(url) !== haupt ? 1 : 0;
    for (const [id, urls] of jeWerk) urls.sort((a, b) => abseits(a) - abseits(b) || rang(a) - rang(b) || nennt(a, id) - nennt(b, id) || a.length - b.length);
    const auswahl = new Map();
    for (const stufe of [0, 1]) for (const [id, urls] of jeWerk) {
        const u = urls[stufe];
        if (!u || (!auswahl.has(u) && auswahl.size >= grenze)) continue;
        if (!auswahl.has(u)) auswahl.set(u, new Set());
        auswahl.get(u).add(id);
    }
    // Seiten einer Zusatzvorstellung dazu – ihre Termine stehen nirgends sonst.
    for (const [id, urls] of jeWerk) for (const u of urls.filter(x => /zusatzvorstellung/i.test(x))) {
        if (!auswahl.has(u) && auswahl.size >= grenze) continue;
        if (!auswahl.has(u)) auswahl.set(u, new Set());
        auswahl.get(u).add(id);
    }
    return auswahl;
}

/**
 * Die Seite einer Produktion, deren Termine gelten: Seiten der Produktion
 * vor Seiten einer einzelnen Vorstellung (Wien: dort stehen andere Daten,
 * "Vorverkauf ab"), und unter den Seiten der Produktion eine mit Terminen
 * vor einer ohne, und eine im Verzeichnis der Produktionen (haupt) vor
 * einer daneben. In Bonn verdrängte sonst "/de/TOSCA", ein Artikel ohne
 * Termine, die Seite "/programm/tosca/237695" mit allen fünf.
 *
 * @param {{url: string, termine: string[]}[]} seiten
 * @returns {object|undefined}
 */
export function besteSeite(seiten, haupt = null) {
    const stufe = t => rang(t.url) === 2 ? 2 : t.termine.length ? 0 : 1;
    const abseits = t => haupt !== null && verzeichnis(t.url) !== haupt ? 1 : 0;
    return [...seiten].sort((a, b) => stufe(a) - stufe(b) || abseits(a) - abseits(b) || rang(a.url) - rang(b.url) || b.termine.length - a.termine.length)[0];
}

/** Hat das Haus keine einzige Einstiegsseite herausgegeben? */
export function ganzGesperrt(erg) {
    const versucht = (erg.besucht || []).length + (erg.fehler || []).length;
    return versucht > 0 && (erg.besucht || []).every(b => gesperrt(b.status ?? 0));
}

/**
 * Die Seiten, auf die die App für ein Haus schon verlinkt, soweit dort noch
 * etwas kommt. Der Lauf liest sie immer mit: findet er eine Produktion über
 * den Kalender nicht mehr – weil der nur halb lud oder eine Monatsseite
 * gesperrt war –, steht auf ihrer eigenen Seite, ob sie noch läuft. Erst
 * wenn auch dort nichts mehr steht, ist sie "nicht mehr gefunden".
 *
 * @param {{werk: string, haus: string, url: string, termine: string[]}[]} zeilen  src/data/spielplan.js
 * @param {string} hausId
 * @param {string} heute
 * @returns {{werk: string, url: string}[]}
 */
export function bekannteSeiten(zeilen, hausId, heute) {
    return zeilen.filter(z => z.haus === hausId && /^https?:/.test(z.url || '') && z.termine.some(t => t >= heute))
        .map(z => ({ werk: z.werk, url: z.url.split('#')[0] }));
}

/**
 * Nimmt die bekannten Seiten in die Auswahl auf, soweit sie fehlen und nicht
 * schon als Übersicht gelesen sind. Nur für Werke, nach denen gesucht wird.
 * @param {Map<string, Set<string>>} auswahl
 * @param {{werk: string, url: string}[]} bekannt
 * @param {Set<string>} gesehen
 */
export function mitBekannten(auswahl, bekannt, gesehen = new Set(), suche = SUCHE) {
    for (const { werk, url } of bekannt) {
        if (gesehen.has(url) || !WERKE.some(w => w.id === werk) || (suche && !suche.has(werk))) continue;
        if (!auswahl.has(url)) auswahl.set(url, new Set());
        auswahl.get(url).add(werk);
    }
    return auswahl;
}

async function ladePlaywright() {
    const weg = pathToFileURL(path.join(WURZEL, 'tests/browser/node_modules/playwright/index.js')).href;
    const m = await import(weg);
    return m.chromium ? m : m.default;
}

// Was eine Seite nachlädt, ohne dass es für die Termine zählt: Bilder,
// Videos, Schriften und Zähldienste. Ohne sie wird eine Seite schneller
// "still" (networkidle), und genau darauf wartet seite() bis zu 12 Sekunden.
// Gemessen am 27.09.2026 an 36 Produktionsseiten, je Haus eine: dieselben
// Termine und Uhrzeiten auf jeder, zusammen 197 s statt 149 s; Freiburg
// 34 s statt 7 s je Seite, die Deutsche Oper 15 s statt 4 s.
//
// Skripte bleiben erlaubt, auch fremde – Termine kommen oft aus einem
// Kartendienst eines anderen Anbieters. Cookieleisten ebenso: Erfurt belebt
// "Weitere Termine laden" erst nach der Entscheidung darüber.
const UNNOETIGE_ARTEN = new Set(['image', 'media', 'font']);
const ZAEHLDIENSTE = /(^|\.)(google-analytics\.com|googletagmanager\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|facebook\.net|facebook\.com|hotjar\.com|clarity\.ms|etracker\.(com|de)|youtube\.com|youtube-nocookie\.com|ytimg\.com|vimeo\.com|vimeocdn\.com|linkedin\.com|tiktok\.com|pinterest\.com|twitter\.com|criteo\.(com|net))$/i;

/** Braucht der Lauf diese Anfrage nicht? */
export function unnoetig(art, adresse) {
    if (UNNOETIGE_ARTEN.has(art)) return true;
    try { return ZAEHLDIENSTE.test(new URL(adresse).hostname); } catch { return false; }
}

/** Lässt im Kontext alles weg, was unnoetig() nennt. */
export async function sparsam(kontext) {
    await kontext.route('**/*', (r) => {
        const anfrage = r.request();
        return unnoetig(anfrage.resourceType(), anfrage.url()) ? r.abort() : r.continue();
    });
    return kontext;
}

export const FEHLERSEITE = /^\s*(network error|too many requests|service unavailable|429\b|503\b)/i;

/**
 * Ob eine geladene Seite als Link für eine Produktion taugt. Eine Fehlerseite
 * nicht: Nürnberg hat die Seiten seiner Produktionen abgeschafft, die alten
 * Adressen geben 404 – und weil dort der Titel oben stand, wurde die tote
 * Seite der Link in der App.
 */
export function produktionsseiteTaugt(d) {
    return !(d.status >= 400);
}

/**
 * Der Link eines Werks in der App. Die beste Seite, wenn sie lebt. Sonst die
 * Seite der ersten Vorstellung aus der Terminliste – nicht irgendeine
 * gelesene Seite: in Nürnberg wäre das die der Öffentlichen Probe, die in
 * der Liste vor der Premiere steht.
 * @param {{url: string, status?: number}|undefined} beste
 * @param {string[]} termine  sortiert
 * @param {Map<string, string>} [listenLinks]  Datum -> Link aus der Terminliste
 * @param {{url: string, status?: number}[]} [weitere]  andere gelesene Seiten des Werks
 */
export function werkAdresse(beste, termine, listenLinks = new Map(), weitere = []) {
    if (beste && produktionsseiteTaugt(beste)) return beste.url;
    const ausListe = termine.map(t => listenLinks.get(t)).find(Boolean);
    return ausListe || weitere.find(produktionsseiteTaugt)?.url || beste?.url || weitere[0]?.url || null;
}

// Wartezeiten vor dem zweiten und dritten Versuch einer gesperrten Seite.
const WARTEN_VOR_VERSUCH = [6000, 15000];

/**
 * Wartet, bis die Seite nichts mehr nachlädt. waitForLoadState('networkidle')
 * taugt dafür nur einmal je Seite: ist der Zustand erreicht, kehrt jeder
 * weitere Aufruf sofort zurück. Der Kalender der Staatsoper Berlin lädt beim
 * Rollen Woche um Woche nach; auf GitHub dauerte eine Antwort länger als die
 * feste Pause, die Schleife hielt die Liste für fertig, und Salome, Ariadne
 * und Tannhäuser galten am 13.11.2026 als "nicht mehr gefunden".
 * @returns {(hoechstens?: number, stille?: number) => Promise<void>}
 */
function netzwaechter(p) {
    const zaehlt = r => ['xhr', 'fetch', 'document'].includes(r.resourceType());
    let offen = 0;
    let zuletzt = Date.now();
    p.on('request', (r) => { if (zaehlt(r)) { offen++; zuletzt = Date.now(); } });
    const fertig = (r) => { if (zaehlt(r)) { offen = Math.max(0, offen - 1); zuletzt = Date.now(); } };
    p.on('requestfinished', fertig);
    p.on('requestfailed', fertig);
    return async (hoechstens = 6000, stille = 400) => {
        const ende = Date.now() + hoechstens;
        while (Date.now() < ende) {
            if (!offen && Date.now() - zuletzt >= stille) return;
            await p.waitForTimeout(100);
        }
    };
}

/**
 * @param {object} [o]
 * @param {{wiederholungen: number}} [o.geduld]  wie oft das Haus insgesamt noch
 *   einen zweiten Versuch bekommt – sperrt es alles, soll der Lauf dort nicht
 *   für jede Seite warten
 */
export { seiteLaden as seite };
async function seiteLaden(kontext, url, { terminSelektor, hauptteil, besetzungslisten = false, geduld = { wiederholungen: 2 } } = {}) {
    const p = await kontext.newPage();
    try {
        const ruhe = netzwaechter(p);
        let antwort;
        try {
            antwort = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        } catch (e) {
            // Keine Antwort in 30 Sekunden (Gärtnerplatztheater auf GitHub,
            // 13.11.2026): einmal mit mehr Zeit, dann aufgeben.
            if (geduld.wiederholungen <= 0) throw e;
            geduld.wiederholungen--;
            await p.waitForTimeout(WARTEN_VOR_VERSUCH[0]);
            antwort = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        }
        await p.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
        // 403, 429 oder 503 heißt oft nur "zu schnell": die Bayerische
        // Staatsoper gab auf GitHub jede zweite Monatsseite mit 403 zurück,
        // und 23 Produktionen fehlten im Lauf. Warten, noch einmal fragen.
        for (let i = 0; i < WARTEN_VOR_VERSUCH.length && gesperrt(antwort?.status() ?? 0) && geduld.wiederholungen > 0; i++) {
            geduld.wiederholungen--;
            await p.waitForTimeout(WARTEN_VOR_VERSUCH[i]);
            antwort = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => antwort);
            await p.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
        }
        // Seiten, die ihren Inhalt nachladen, melden unter Last "Network
        // Error" (Kassel nach einigen Abrufen in Folge): kurz warten, noch einmal.
        for (let i = 0; i < 2 && FEHLERSEITE.test(await p.title().catch(() => '')); i++) {
            await p.waitForTimeout(5000 * (i + 1));
            antwort = await p.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
            await p.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
        }
        // Eine Cookieleiste ablehnen, wie ein sparsamer Besucher: manche
        // Seiten beleben ihre Knöpfe erst nach der Entscheidung (Erfurt:
        // "Weitere Termine laden").
        const abgelehnt = await p.evaluate(() => {
            const k = [...document.querySelectorAll('button, a[role="button"]')].find(b => b.offsetParent !== null
                && /^\s*(alle ablehnen|ablehnen|nur notwendige( cookies)?|reject all)\s*$/i.test(b.textContent || ''));
            if (!k) return false;
            k.click();
            return true;
        }).catch(() => false);
        if (abgelehnt) await p.waitForTimeout(500);
        // Zugeklappte Abschnitte "Termine" öffnen: zugeklappter Text fehlt in
        // innerText, und Oper Burg Gars führt die Vorstellungen nur dort.
        const aufgeklappt = await p.evaluate(([quelle, flags]) => {
            const titel = new RegExp(quelle, flags);
            let n = 0;
            for (const d of document.querySelectorAll('details:not([open])')) {
                if (titel.test(d.querySelector('summary')?.textContent || '')) { d.open = true; n++; }
            }
            for (const k of document.querySelectorAll('button, [role="button"], [role="tab"], [aria-controls], .toggler')) {
                if (k.getAttribute('aria-expanded') === 'true' || !titel.test(k.textContent || '')) continue;
                k.click();
                n++;
            }
            return n;
        }, [TERMINE_TITEL.source, TERMINE_TITEL.flags]).catch(() => 0);
        if (aufgeklappt) await p.waitForTimeout(600);
        // Nachgeladene Listen: ans Ende rollen und "Mehr laden" drücken, bis
        // nichts mehr dazukommt – höchstens achtmal.
        // Fertig ist die Seite erst, wenn sie nach dem Rollen nicht mehr
        // wächst, obwohl alle Anfragen beantwortet sind (ruhe).
        let nachgeladen = false;
        for (let i = 0; i < 10; i++) {
            const vorher = await p.evaluate(() => document.body.scrollHeight).catch(() => 0);
            await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
            // Der erste sichtbare: Bielefeld hat denselben Knopf für schmale
            // Bildschirme versteckt davor, und unter ihm blieb es bei fünf Terminen.
            const knopf = p.locator('button, a[role="button"]').filter({ hasText: NACHLADEN, visible: true }).first();
            if (await knopf.isVisible().catch(() => false)) {
                await knopf.click({ timeout: 3000 }).catch(() => {});
                nachgeladen = true;
            }
            await p.waitForTimeout(900);
            await ruhe();
            const nachher = await p.evaluate(() => document.body.scrollHeight).catch(() => 0);
            if (nachher <= vorher) break;
        }
        // Knöpfe, die Playwright für unsichtbar hält, weil der Browser den
        // Bereich außerhalb des Bildes nicht zeichnet oder eine Leiste darüber
        // liegt (Erfurt: "Weitere Termine laden" unter der Cookieleiste):
        // direkt auslösen. Nur Knöpfe in angezeigten Bereichen – der Reiter
        // mit den Begleitterminen bleibt zu.
        for (let i = 0; i < 8; i++) {
            const geklickt = await p.evaluate(({ quelle, flags }) => {
                const muster = new RegExp(quelle, flags);
                // Nicht nur <button>: Hagen nimmt ein Listenelement,
                // <li class="show-more-event-items"><b>weitere Termine anzeigen</b></li>.
                // Das innerste passende Element: in Leipzig steckt der Knopf in
                // einem <div> mit demselben Text, und ein Klick auf das <div>
                // erreicht ihn nicht. Umgekehrt steigt der Klick nach oben.
                // Kein Link mit Ziel: die Staatsoper Berlin führt mit "Alle
                // Termine anzeigen" auf eine andere Seite (?showAll=1).
                // Kein Schalter, der schon offen ist: in Karlsruhe klappt
                // "Weitere Termine" eine Liste auf und beim nächsten Klick
                // wieder zu – nach acht Klicks wäre sie zu.
                const wegLink = b => b.closest('a[href]') && !/^(#|javascript:)/i.test(b.closest('a[href]').getAttribute('href') || '#');
                const offen = b => b.getAttribute('aria-expanded') === 'true' || !!b.querySelector('[aria-expanded="true"]');
                const passt = b => b.offsetParent !== null && !b.disabled && !wegLink(b) && !offen(b) && muster.test((b.textContent || '').trim());
                const k = [...document.querySelectorAll('button, [role="button"], a, li, span, b, div')]
                    .find(b => passt(b) && ![...b.querySelectorAll('*')].some(passt));
                if (!k) return false;
                k.click();
                return true;
            }, { quelle: NACHLADEN_DIREKT.source, flags: NACHLADEN_DIREKT.flags }).catch(() => false);
            if (!geklickt) break;
            nachgeladen = true;
            await p.waitForTimeout(600);
            await ruhe(8000);
        }
        // Nach dem Klick laden manche Listen beim Rollen weiter. Der Kalender
        // der Deutschen Oper Berlin endet nach "weitere Spieltage anzeigen"
        // mitten im letzten Tag; der Rest kommt erst, wenn man ans Ende
        // rollt (dort fehlte der Holländer am 31.10.). Die Schleife oben
        // gibt auf, wenn die Antwort auf den Klick länger braucht.
        if (nachgeladen) {
            for (let i = 0; i < 3; i++) {
                const vorher = await p.evaluate(() => document.body.scrollHeight).catch(() => 0);
                await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
                await p.mouse.wheel(0, 2000).catch(() => {});
                await p.waitForTimeout(900);
                await ruhe(8000);
                const nachher = await p.evaluate(() => document.body.scrollHeight).catch(() => 0);
                if (nachher <= vorher) break;
            }
        }
        const daten = await p.evaluate(({ terminSelektor, hauptteil, besetzungslisten }) => {
            // hauptteil (spielplan-quellen.json): wo der Inhalt steht, wenn
            // <main> etwas anderes ist – bei Burg Gars der Kontaktkasten.
            // Ein fast leeres <main> ist nicht der Inhalt: bei Neubrandenburg
            // (tog.de) hat es 136 Zeichen, die Termine stehen daneben, und
            // die Premiere von Dido und Aeneas fehlte (16.11.2026).
            const main = document.querySelector('main');
            const haupt = (hauptteil && document.querySelector(hauptteil))
                || (main && main.innerText.trim().length >= 400 ? main : null)
                || document.body;
            const attribute = [...document.querySelectorAll('[datetime],[content],[data-date],[data-datetime],[data-start]')]
                .map(e => e.getAttribute('datetime') || e.getAttribute('data-date') || e.getAttribute('data-datetime') || e.getAttribute('data-start') || e.getAttribute('content'))
                .filter(v => /20\d\d-\d\d-\d\d/.test(v || '')).join(' ');
            // Daten aus ld+json, ohne die Öffnungszeiten der Kasse und ohne das
            // Datum der Seite selbst: die Volksoper führt die Feiertage mit
            // besonderen Kassenzeiten als specialOpeningHoursSpecification,
            // und La Bohème bekam zehn Feiertage als Termine.
            const ldDaten = [];
            const keinTermin = /^(validFrom|validThrough|datePublished|dateModified|dateCreated|uploadDate|(special)?openingHoursSpecification)$/i;
            const sammleDaten = (o) => {
                if (!o || typeof o !== 'object') return;
                if (Array.isArray(o)) { o.forEach(sammleDaten); return; }
                if (/OpeningHoursSpecification/.test([].concat(o['@type'] || []).join(' '))) return;
                for (const [k, v] of Object.entries(o)) {
                    if (keinTermin.test(k)) continue;
                    if (typeof v === 'string') ldDaten.push(...(v.match(/20\d\d-\d\d-\d\dT?/g) || []));
                    else sammleDaten(v);
                }
            };
            // Vorstellungen als schema.org Event, mit Uhrzeit (Zürich, Wiesbaden, Gelsenkirchen)
            const ereignisse = [];
            const sammleLd = (o) => {
                if (!o || typeof o !== 'object') return;
                if (Array.isArray(o)) { o.forEach(sammleLd); return; }
                if (/Event$/.test([].concat(o['@type'] || []).join(' ')) && typeof o.startDate === 'string') {
                    ereignisse.push({ start: o.startDate, ende: typeof o.endDate === 'string' ? o.endDate : '' });
                }
                Object.values(o).forEach(sammleLd);
            };
            for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
                let json;
                // Kaputtes JSON: keine Ereignisse, aber die Daten darin wie bisher.
                try { json = JSON.parse(s.textContent); } catch { ldDaten.push(...(s.textContent.match(/20\d\d-\d\d-\d\dT?/g) || [])); continue; }
                sammleLd(json);
                sammleDaten(json);
            }
            // Dasselbe als Mikrodaten: <meta itemprop="startDate" content="2026-11-01T18:00:00"> (Wiesbaden)
            const wert = e => (e && (e.getAttribute('content') || e.getAttribute('datetime'))) || '';
            for (const e of document.querySelectorAll('[itemprop="startDate"]')) {
                ereignisse.push({ start: wert(e), ende: wert(e.closest('[itemscope]')?.querySelector('[itemprop="endDate"]')) });
            }
            // ... und als <time datetime="2026-09-27 18:00"> (Gelsenkirchen): nur mit Uhrzeit
            for (const e of document.querySelectorAll('time[datetime]')) {
                const v = e.getAttribute('datetime').trim();
                if (/^20\d\d-\d\d-\d\d[T ]\d/.test(v)) ereignisse.push({ start: v.replace(' ', 'T'), ende: '' });
            }
            // Die Bayerische Staatsoper gliedert den Besetzungsblock in
            // Listen: zuerst Leitungsteam, dann Rollen, zum Schluss Chor und
            // Orchester. Der Besetzungsleser nutzt das nur bei diesem Haus;
            // für den allgemeinen Spielplan bleibt es ausgeschaltet.
            const listen = () => {
                if (!besetzungslisten) return null;
                const kopf = [...document.querySelectorAll('h1, h2, h3, h4')]
                    .find(e => e.textContent.trim().toLocaleLowerCase('de') === 'besetzung');
                const bereich = kopf?.closest('.content-container') || kopf?.parentElement?.parentElement;
                if (!bereich) return [];
                const sauber = t => (t || '').replace(/\s+/g, ' ').trim();
                return [...bereich.querySelectorAll(':scope > ul.cast-list')].map(ul => [...ul.querySelectorAll(':scope > li')]
                    .map(li => {
                        const rolle = sauber(li.querySelector('strong')?.textContent);
                        const namenTeil = li.querySelector('strong')?.nextElementSibling;
                        const links = [...(namenTeil?.querySelectorAll('a') || [])].map(a => sauber(a.textContent)).filter(Boolean);
                        const namen = links.length ? links : [sauber(namenTeil?.textContent)].filter(Boolean);
                        return { rolle, namen };
                    }).filter(e => e.rolle && e.namen.length));
            };
            return {
                titel: document.title,
                h1: [...document.querySelectorAll('h1, h2')].slice(0, 3).map(h => h.innerText).join(' | '),
                text: haupt.innerText,
                ganzerText: document.body.innerText,
                zusatz: attribute + ' ' + ldDaten.join(' '),
                ereignisse,
                besetzungslisten: listen(),
                // Links im zugeklappten Menü haben keinen sichtbaren Text. Für
                // Übersichtsseiten zählt ihr Text trotzdem (menueText): in
                // Zürich führt nur das Menü zur Spielzeit. Für Werke nicht –
                // in Graz nennt ein unsichtbarer "Nachklang"-Link die Bohème.
                links: [...document.querySelectorAll('a[href]')].map(a => {
                    const sichtbar = (a.innerText || '').trim();
                    const link = { href: a.href, text: (sichtbar || a.getAttribute('aria-label') || a.title || '').trim().slice(0, 200), verborgen: !sichtbar };
                    if (!sichtbar) link.menueText = (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 200);
                    return link;
                }),
                // Kalender listen Vorstellungen als Einträge: Datum, Uhrzeit,
                // Titel, Link. Zu jedem Link der kleinste umgebende Eintrag,
                // in dem ein Datum steht – so gehört das Datum sicher zu
                // diesem Titel und nicht zum Nachbarn.
                bloecke: [...document.querySelectorAll('a[href]')].map(a => {
                    let el = a;
                    for (let i = 0; i < 6 && el; i++, el = el.parentElement) {
                        const t = el.innerText || '';
                        if (t.length > 600) return null;
                        if (/\d{1,2}\.\s?\d{1,2}\.|\d{1,2}\.?\s+[A-Za-zäÄöÖüÜé]{3,}|20\d\d-\d\d-\d\d/.test(t)) {
                            return { href: a.href, text: (a.innerText || '').trim().slice(0, 200), block: t };
                        }
                    }
                    return null;
                }).filter(Boolean),
                // Mit terminSelektor (spielplan-quellen.json): die Einträge der
                // Terminliste, je mit dem Text ihres Eintrags für die Uhrzeit.
                eintraege: terminSelektor ? [...document.querySelectorAll(terminSelektor)].map(e => ({
                    datum: e.getAttribute('datetime') || e.getAttribute('data-date') || '',
                    text: (e.closest('li, tr, article, [class*="item"]') || e.parentElement)?.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) || '',
                })) : null,
            };
        }, { terminSelektor: terminSelektor || null, hauptteil: hauptteil || null, besetzungslisten });
        return { status: antwort?.status() ?? 0, endUrl: p.url(), ...daten };
    } finally {
        await p.close();
    }
}

// Für {MONAT}: der Monat ausgeschrieben, klein und ohne Umlaut, wie ihn die
// Wiener Staatsoper in ihre Adressen schreibt (/kalender/oper/2027/maerz/).
const MONAT_IN_WORTEN = ['januar', 'februar', 'maerz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];

/**
 * Monatskalender: steht {JJJJ} und {MM} (oder {MONAT}, ausgeschrieben) in
 * einer Einstiegsadresse, wird sie für jeden Monat von jetzt bis zum Ende des
 * Fensters eingesetzt. So kommt man bei Häusern, deren Spielplan nur einen
 * Monat zeigt, an die ganze Spielzeit.
 */
export function monatsAdressen(vorlage, fenster) {
    return monatsSeiten(vorlage, fenster).map(s => s.url);
}

/**
 * Wie monatsAdressen(), dazu der Monat, für den jede Adresse steht (null bei
 * einer Adresse ohne Platzhalter). Fehlt später eine dieser Seiten, sind nur
 * die Termine dieses Monats unsicher – siehe luecken().
 * @returns {{url: string, monat: string|null}[]}
 */
export function monatsSeiten(vorlage, fenster) {
    if (!/\{JJJJ\}|\{MM\}|\{MONAT\}/.test(vorlage)) return [{ url: vorlage, monat: null }];
    const seiten = [];
    let [j, m] = fenster.von.split('-').map(Number);
    const [bj, bm] = fenster.bis.split('-').map(Number);
    while (j < bj || (j === bj && m <= bm)) {
        const mm = String(m).padStart(2, '0');
        const url = vorlage.replaceAll('{JJJJ}', String(j)).replaceAll('{MM}', mm).replaceAll('{MONAT}', MONAT_IN_WORTEN[m - 1]);
        seiten.push({ url, monat: `${j}-${mm}` });
        m += 1;
        if (m > 12) { m = 1; j += 1; }
    }
    return seiten;
}

/**
 * Findet in den Links einer Spielplanseite die Monatsnavigation und macht
 * daraus eine Vorlage für monatsAdressen(). Erkannt werden Adressen, in denen
 * ein Monat oder ein Tag am Ende des Pfads oder als Wert einer Abfrage steht:
 *
 *   /spielplan/kalender/2026-10/        → /spielplan/kalender/{JJJJ}-{MM}/
 *   /de/spielplan/01-10-2026/           → /de/spielplan/01-{MM}-{JJJJ}/
 *   /calendar?date_from=2026-10-01&x=1  → /calendar?date_from={JJJJ}-{MM}-01&x=1
 *
 * Nicht erkannt werden Seiten einzelner Vorstellungen – dort geht es nach
 * dem Datum weiter ("/stuecke/semele/2026-09-25-1800-16095").
 *
 * @returns {string|null} die häufigste Vorlage, oder null
 */
export function monatsVorlage(hrefs, fenster) {
    const zaehler = new Map();
    const ab = fenster.von.slice(0, 7);
    for (const href of hrefs) {
        let u;
        try { u = new URL(href); } catch { continue; }
        const kandidaten = [];
        // Im Pfad, als letzter Abschnitt
        const pfad = u.pathname.match(/^(.*\/)(?:(20\d\d)-(\d\d)(?:-(\d\d))?|(\d\d)-(\d\d)-(20\d\d))\/?$/);
        // Davor muss ein Kalender stehen, kein Stück: "/kalender/detail/
        // die-fledermaus/2026-12-31/" ist die Seite einer Vorstellung.
        if (pfad && /\/(kalender|spielplan|calendar|programm|termine|schedule|monat|agenda|saison|spielzeit)\/$/i.test(pfad[1])) {
            const [, vor, j1, m1, t1, t2, m2, j2] = pfad;
            const j = j1 || j2, m = m1 || m2;
            const neu = j1 ? `${vor}{JJJJ}-{MM}${t1 ? '-01' : ''}${u.pathname.endsWith('/') ? '/' : ''}` : `${vor}01-{MM}-{JJJJ}${u.pathname.endsWith('/') ? '/' : ''}`;
            kandidaten.push({ monat: `${j}-${m}`, vorlage: `${u.origin}${neu}${u.search}` });
        }
        // Als Wert einer Abfrage
        for (const [k, v] of u.searchParams) {
            const d = v.match(/^(20\d\d)-(\d\d)(?:-(\d\d))?$/);
            if (!d) continue;
            const q = new URLSearchParams(u.search);
            q.set(k, d[3] ? '{JJJJ}-{MM}-01' : '{JJJJ}-{MM}');
            kandidaten.push({ monat: `${d[1]}-${d[2]}`, vorlage: `${u.origin}${u.pathname}?${q.toString().replace(/%7B/g, '{').replace(/%7D/g, '}')}` });
        }
        for (const { monat, vorlage } of kandidaten) {
            if (monat < ab) continue;
            if (!zaehler.has(vorlage)) zaehler.set(vorlage, new Set());
            zaehler.get(vorlage).add(monat);
        }
    }
    const beste = [...zaehler].sort((a, b) => b[1].size - a[1].size)[0];
    return beste ? beste[0] : null;
}

/**
 * Eine Quelle ist entweder eine Liste von Einstiegsadressen oder
 * {start: [...], ort: "Haus für Mozart"}. Mit ort zählen nur Stücke, auf deren
 * Seite diese Spielstätte steht – für Festspiele mit mehreren Bühnen und
 * einem gemeinsamen Programm (Salzburg, Bregenz, Erl, Theater an der Wien).
 * Mit ortJeTermin zählt jeder einzelne Termin nur, wenn der Ort in seinem
 * Eintrag steht – für Häuser, die viel auf Gastspiel gehen (Detmold).
 * Unter stuecke stehen Seiten einzelner Produktionen, die das Haus nirgends
 * verlinkt, wo das Werkzeug hinkommt (Pfalztheater); welche es gibt, sagt
 * das Spielzeitheft.
 * Mit kalenderZeiten kommen die Uhrzeiten aus den Kalenderseiten unter start
 * (siehe zeitenAusKalender) – nur für Häuser, deren Kalender dafür geprüft ist.
 * terminLinks ist ein Stück der Adresse, an dem die Links einer Produktionsseite
 * auf ihre einzelnen Termine zu erkennen sind (siehe terminAnsichten).
 * Mit ausgesperrt liest der Lauf das Haus gar nicht: es sperrt Programme aus
 * (Basel antwortet auf jede Seite mit 403), und das zu achten heißt, nicht
 * jeden Monat wieder anzuklopfen. Seine Termine kommen aus dem Spielzeitheft
 * (ergaenzen in den Korrekturen).
 */
function quelle(hausId) {
    const q = QUELLEN[hausId] || [];
    return Array.isArray(q) ? { start: q, ort: null, ortJeTermin: null, stuecke: [], terminSelektor: null, hauptteil: null, kalenderZeiten: false, terminLinks: null, ausgesperrt: false }
        : { ausgesperrt: q.ausgesperrt === true, start: q.start || [], ort: q.ort || null, ortJeTermin: q.ortJeTermin || null, stuecke: q.stuecke || [],
            terminSelektor: q.terminSelektor || null, hauptteil: q.hauptteil || null, kalenderZeiten: q.kalenderZeiten === true,
            terminLinks: q.terminLinks || null };
}

/**
 * Häuser aus der Datenbank mit Spielplan-Seite (aus dem Formular des Admins)
 * bekommen sie als Einstiegsseite – nur, wenn spielplan-quellen.json für sie
 * nichts hat. Die Datei gewinnt: dort können Feinheiten stehen (Spielstätte,
 * Selektoren), die ein einzelnes Feld nicht kennt.
 *
 * @param {Array<{id: string, spielplan_seite?: string}>} haeuserDb
 * @param {object} [quellen]  Standard: spielplan-quellen.json
 * @returns {string[]} die Häuser, die so dazukamen
 */
export function quellenAusDatenbank(haeuserDb, quellen = QUELLEN) {
    const dazu = [];
    for (const h of haeuserDb || []) {
        const seite = String(h.spielplan_seite || '').trim();
        if (!seite || quellen[h.id]) continue;
        quellen[h.id] = [seite];
        dazu.push(h.id);
    }
    return dazu;
}

/** Liest der Lauf dieses Haus gar nicht, weil es Programme aussperrt? */
export function hausAusgesperrt(hausId) {
    return quelle(hausId).ausgesperrt;
}

/**
 * Nennt ein Eintrag einen anderen Komponisten als den des Werks, ist es ein
 * anderes Werk gleichen Titels: Graz spielt Leoncavallos "La Bohème", und
 * die Termine landeten bei Puccinis.
 */
export function fremderKomponist(text, id) {
    const w = WERKE.find(x => x.id === id);
    if (!w || w.komponist.test(text)) return false;
    return WERKE.some(x => x.nachname !== w.nachname && x.komponist.test(text));
}

// Eine Einführung mit eigener Uhrzeit ist ein Hinweis zur Vorstellung, keine
// eigene Veranstaltung: Nürnberg schreibt "17.30 Uhr Einführung" in jeden
// Eintrag des Tannhäuser, und alle vier Abende fielen als Nebenher weg.
const EINFUEHRUNG_ZUR_VORSTELLUNG = /^\s*(\d{1,2}[.:]\d{2}\s*(uhr\s*)?(werk)?einführung|(werk)?einführung\s*(um|ab|:)?\s*\d{1,2}[.:]\d{2}(\s*uhr)?)\s*$/gim;

/**
 * Die Werke eines Eintrags in einer Terminliste. Keine, wenn der Eintrag eine
 * Nebenveranstaltung ist oder an einem anderen Ort spielt. Ohne die
 * gleichnamigen anderer Komponisten und ohne Ballette: Leipzigs Programm
 * führt das Ballett schlicht als "Carmen", nur die Adresse sagt
 * "carmen-ballett".
 * @param {{text: string, href: string, block: string}} b
 * @param {{ort?: string|null}} [q]
 * @returns {string[]}
 */
/**
 * Spielstätten, die wie ein Werk heißen. Im Kalender der Bayerischen
 * Staatsoper steht über jedem Eintrag der Ort, und der Link umfasst die ganze
 * Karte: "09.30 Uhr | Rheingold bar-bistro / APOLLON TAGESBAR POP-UP" wurde
 * im Dezember 2026 zu fünfzehn Rheingold-Vorstellungen.
 */
export const SPIELSTAETTEN = /rheingold[\s-]+bar(?:[\s-]+bistro)?/gi;

export function werkeImEintrag(b, q = {}) {
    if (NEBENHER.test(b.block.replace(EINFUEHRUNG_ZUR_VORSTELLUNG, '')) || !enthaeltOrt(b.block, q.ort)) return [];
    return werkeImLink(b.text.replace(SPIELSTAETTEN, ' '), b.href).filter(id => !fremderKomponist(b.block, id)
        && !ballettFassung(norm(b.text), b.href, WERKE.find(w => w.id === id)?.slugs || []));
}

/**
 * Werke, deren Komponist schon im Link steht: Kassel verlinkt im Spielplan
 * "L’elisir d’amore Oper von Gaetano Donizetti", die Seite des Stücks nennt
 * Donizetti nicht.
 * @param {{href: string, text: string}[]} links
 * @returns {Set<string>}
 */
export function komponistImLink(links) {
    const aus = new Set();
    for (const l of links) for (const id of werkeImLink(l.text, l.href)) {
        if (WERKE.find(w => w.id === id)?.komponist.test(l.text)) aus.add(id);
    }
    return aus;
}

// Adressen mit kaputtem Prozentzeichen ("50%-Rabatt") ließen decodeURIComponent
// werfen – und damit die ganze Seite ausfallen.
const entschluesselt = s => { try { return decodeURIComponent(s); } catch { return s; } };

const enthaeltOrt = (text, ort) => !ort || norm(text).includes(norm(ort));

/**
 * @param {{werk: string, url: string}[]} [bekannt]  Seiten, auf die die App
 *   für dieses Haus schon verlinkt (siehe bekannteSeiten)
 * @param {{wiederholungen?: number}} [o]
 */
async function lesen(kontext, hausId, fenster, bekannt = [], { wiederholungen = 8 } = {}) {
    const q = quelle(hausId);
    const erg = { haus: hausId, start: q.start.flatMap(u => monatsAdressen(u, fenster)), ort: q.ort, besucht: [], fehler: [], treffer: [] };
    // Je Haus höchstens so viele zweite Versuche; nach der ersten Sperre
    // geht es langsamer weiter – wer "zu schnell" sagt, bekommt Pausen.
    const geduld = { wiederholungen };
    let bremse = 0;
    const seite = async (k, url, o = {}) => {
        if (bremse) await new Promise(r => setTimeout(r, bremse));
        const d = await seiteLaden(k, url, { ...o, geduld });
        // Nur bei "zu schnell" – ein 500 für einen Monat ohne Kalender
        // (Detmold, Luzern) wird durch Warten nicht besser.
        if (d.status === 403 || d.status === 429) bremse = 3000;
        return d;
    };
    // Der Monat, für den eine Einstiegsadresse steht.
    const monatVon = new Map(q.start.flatMap(u => monatsSeiten(u, fenster)).map(s => [s.url, s.monat]));
    // Eine Einstiegsseite, die nicht kam: bei den besuchten festhalten, mit
    // Status 0 – luecken() weiß dann, ob das Haus oder nur ein Monat fehlt.
    const nichtGekommen = (url, e) => {
        erg.fehler.push(`${url}: ${e.message.split('\n')[0]}`);
        erg.besucht.push({ url, status: 0, ...(monatVon.get(url) ? { monat: monatVon.get(url) } : {}) });
    };
    const gesehen = new Set();
    const kandidaten = new Map(); // url -> Set(operaId)
    const uebersichten = [];

    const ausListen = new Map(); // operaId -> Set(Datum)
    const listenZeiten = new Map(); // operaId -> {Datum: Zeit}
    const listenLinks = new Map(); // operaId -> Map(Datum -> Link)
    const sammleBloecke = (daten) => {
        for (const b of daten.bloecke || []) {
            const ids = werkeImEintrag(b, q);
            if (!ids.length) continue;
            const { termine: mit, zeiten } = termineMitZeiten(b.block, fenster, { ort: q.ortJeTermin });
            // Mehr als drei Termine in einem Eintrag: das ist kein Eintrag,
            // sondern ein Behälter mit mehreren – lieber nichts nehmen.
            if (!mit.length || mit.length > 3) continue;
            for (const id of ids) {
                if (!ausListen.has(id)) ausListen.set(id, new Set());
                mit.forEach(t => ausListen.get(id).add(t));
                listenZeiten.set(id, { ...zeiten, ...(listenZeiten.get(id) || {}) });
                if (!listenLinks.has(id)) listenLinks.set(id, new Map());
                mit.forEach(t => { if (!listenLinks.get(id).has(t)) listenLinks.get(id).set(t, b.href); });
            }
        }
    };
    // Uhrzeiten aus Kalenderseiten: die Seiten der Produktionen nennen oft nur
    // Daten (Mainz, Deutsche Oper Berlin), der Kalender die Uhrzeit dazu. Nur
    // wo eingeschaltet: im Kalender des Musiktheaters im Revier erkennt das
    // Werkzeug die Tage ("So.27.09.") nicht, und ein altes Datum bliebe an
    // allen folgenden Titeln hängen.
    const sammleZeiten = (daten, adresse) => {
        if (!q.kalenderZeiten) return;
        const kopf = monatAusAdresse(adresse, fenster);
        for (const [id, z] of zeitenAusKalender(daten.text, fenster, t => werkeImLink(t, ''), { monatskopf: kopf })) {
            listenZeiten.set(id, { ...z, ...(listenZeiten.get(id) || {}) });
        }
    };
    const komponistAusLinks = new Set();
    const sammle = (daten) => {
        sammleBloecke(daten);
        komponistImLink(daten.links).forEach(id => komponistAusLinks.add(id));
        for (const l of daten.links) {
            if (!/^https?:/.test(l.href) || dateiLink(l.href)) continue;
            if (NEBENHER.test(l.text) || NEBENHER.test(entschluesselt(l.href)) || ARTIKEL.test(l.href)) continue;
            const ids = werkeImLink(l.text, l.href);
            if (!ids.length) continue;
            const url = l.href.split('#')[0];
            // Zu einer Seite für eine einzelne Vorstellung (Datum im Pfad
            // oder in der Abfrage) auch die Seite der Produktion vormerken –
            // dort stehen alle Termine.
            for (const u of [url, produktionsSeite(url)].filter(Boolean)) {
                if (!kandidaten.has(u)) kandidaten.set(u, new Set());
                ids.forEach(id => kandidaten.get(u).add(id));
            }
        }
    };

    const monatsseiten = [];
    for (const start of erg.start) {
        try {
            const d = await seite(kontext, start);
            gesehen.add(start);
            erg.besucht.push({ url: start, status: d.status, endUrl: d.endUrl, links: d.links.length, ...(monatVon.get(start) ? { monat: monatVon.get(start) } : {}) });
            sammle(d);
            sammleZeiten(d, start);
            // Eine erkannte Monatsnavigation einmal je Haus durchgehen.
            if (!erg.monatsVorlage && !/\{JJJJ\}/.test(q.start.join(' '))) {
                const vorlage = monatsVorlage(d.links.map(l => l.href), fenster);
                if (vorlage) {
                    erg.monatsVorlage = vorlage;
                    for (const s of monatsSeiten(vorlage, fenster)) {
                        if (!monatVon.has(s.url)) monatVon.set(s.url, s.monat);
                        if (!gesehen.has(s.url)) monatsseiten.push(s.url);
                    }
                }
            }
            for (const u of uebersichtsSeiten(d.links, d.endUrl)) {
                if (uebersichten.length >= 4) break;
                if (!gesehen.has(u) && !uebersichten.includes(u)) uebersichten.push(u);
            }
        } catch (e) {
            nichtGekommen(start, e);
        }
    }
    // Sperrt das Haus schon alle Einstiegsseiten, ist hier nichts zu holen:
    // nicht noch jede Produktionsseite einzeln anfragen (Bayerische
    // Staatsoper aus manchen Netzen: 40 Seiten, jede 403, sieben Minuten).
    if (ganzGesperrt(erg)) {
        erg.werke = {};
        return erg;
    }
    for (const u of monatsseiten) {
        try {
            const d = await seite(kontext, u);
            gesehen.add(u);
            erg.besucht.push({ url: u, status: d.status, links: d.links.length, ...(monatVon.get(u) ? { monat: monatVon.get(u) } : {}) });
            sammle(d);
            sammleZeiten(d, u);
        } catch (e) {
            nichtGekommen(u, e);
        }
    }
    for (const u of uebersichten) {
        try {
            const d = await seite(kontext, u);
            gesehen.add(u);
            erg.besucht.push({ url: u, status: d.status, links: d.links.length, ...(monatVon.get(u) ? { monat: monatVon.get(u) } : {}) });
            sammle(d);
            sammleZeiten(d, u);
        } catch (e) {
            nichtGekommen(u, e);
        }
    }

    // Ein Eintrag {url, werk}: die Seite eines Werks, das weder Adresse noch
    // Titel nennen (St. Margarethen: "Termine" mit allen Vorstellungen des
    // Sommers). Sie zählt nur, solange der Werktitel auf ihr steht – im
    // nächsten Jahr spielt der Steinbruch ein anderes Stück.
    const zugeordnet = new Map(); // url -> werk
    for (const u of q.stuecke) {
        const url = typeof u === 'string' ? u : u.url;
        const ids = typeof u === 'string' ? werkeImLink('', u) : [u.werk].filter(id => WERKE.some(w => w.id === id));
        if (!ids.length) { erg.fehler.push(`${url}: kein Werk aus dem Katalog in der Adresse`); continue; }
        if (typeof u !== 'string') zugeordnet.set(url, u.werk);
        if (!kandidaten.has(url)) kandidaten.set(url, new Set());
        ids.forEach(id => kandidaten.get(url).add(id));
    }

    // Übersichts- und Monatsseiten sind keine Seiten einer Produktion:
    // dort stehen die Termine aller Stücke.
    const auswahl = mitBekannten(seitenAuswahl(kandidaten, gesehen), bekannt, gesehen);
    // Was die Quellen ausdrücklich nennen, wird gelesen – auch wenn schon
    // zwei andere Seiten des Werks gewählt sind (Bregenz: die Seite des
    // Stücks und eine Ankündigung verdrängten die Suche mit allen Terminen).
    for (const u of q.stuecke) {
        const url = typeof u === 'string' ? u : u.url;
        if (kandidaten.has(url) && !auswahl.has(url) && !gesehen.has(url)) auswahl.set(url, new Set(kandidaten.get(url)));
    }
    const haupt = hauptVerzeichnis(kandidaten);
    for (const [url, ids] of auswahl) {
        try {
            const d = await seite(kontext, url, { terminSelektor: q.terminSelektor, hauptteil: q.hauptteil });
            const { termine, zeiten, ohneUhrzeit } = seitenTermine(d, fenster, q);
            // Der Beginn steht nur in der Ansicht des einzelnen Termins (Frankfurt).
            if (q.terminLinks) {
                for (const u of terminAnsichten(d.links, d.endUrl, q.terminLinks).slice(0, 40)) {
                    if (termine.every(t => zeiten[t])) break;
                    try {
                        const e = await seite(kontext, u, { terminSelektor: q.terminSelektor, hauptteil: q.hauptteil });
                        for (const [t, z] of Object.entries(seitenTermine(e, fenster, q).zeiten)) {
                            if (termine.includes(t) && !zeiten[t]) zeiten[t] = z;
                        }
                    } catch (e) {
                        erg.fehler.push(`${u}: ${e.message.split('\n')[0]}`);
                    }
                }
            }
            const ganz = d.ganzerText;
            for (const id of ids) {
                const w = WERKE.find(x => x.id === id);
                // Die Seite einer Produktion trägt deren Titel oben oder in
                // der Adresse. Steht er dort nicht, ist es eine Sammelseite –
                // deren Termine gehören zu anderen Stücken (Klagenfurt: Aida
                // bekam alle Termine des Hauses). Die Adresse zählt mit, weil
                // manche Häuser oben nur "Programm" oder "Produktion" schreiben
                // (Schwerin, Braunschweig).
                const kopf = norm(`${d.titel} ${d.h1}`);
                const pfad = seitenPfad(d.endUrl);
                const titelOben = ((trifft(w, kopf) || w.slugs.some(sl => slug(kopf).includes(sl) || pfad.includes(sl)))
                    || (zugeordnet.get(url) === id && trifft(w, d.text)))
                    && !KINDERFASSUNG.test(kopf) && !KINDERFASSUNG.test(pfad.replace(/-/g, ' '))
                    && !ballettFassung(kopf, d.endUrl, w.slugs);
                erg.treffer.push({
                    status: d.status,
                    titelOben,
                    // Im Hauptteil, nicht im Kopf der Seite: dort steht bei einem
                    // gemeinsamen Auftritt oft jede Bühne.
                    ortGenannt: enthaeltOrt(d.text, q.ort),
                    werk: id,
                    url: d.endUrl,
                    seitenTitel: d.titel.slice(0, 120),
                    komponistGenannt: w.komponist.test(ganz),
                    mehrdeutig: MEHRDEUTIG.has(id),
                    hinweise: HINWEISE.filter(([, m]) => m.test(d.text.slice(0, 4000))).map(([n]) => n),
                    termine,
                    zeiten,
                    ohneUhrzeit,
                });
            }
        } catch (e) {
            erg.fehler.push(`${url}: ${e.message.split('\n')[0]}`);
            // Als Treffer ohne Antwort festhalten: so weiß luecken(), welche
            // Werke an dieser Seite hingen.
            for (const id of ids) erg.treffer.push({ status: 0, titelOben: false, ortGenannt: false, werk: id, url, komponistGenannt: false, termine: [], zeiten: {}, ohneUhrzeit: true });
        }
    }
    // Je Werk die eine Produktionsseite mit den meisten Terminen – nicht die
    // Summe aller Seiten. Die Wiener Staatsoper etwa hat zu jeder Vorstellung
    // eine eigene Seite, auf der ganz andere Daten stehen ("Vorverkauf ab").
    // Dazu die Termine aus den Kalenderlisten, die dort direkt am Titel stehen.
    erg.werke = {};
    const alleIds = new Set([...erg.treffer.map(t => t.werk), ...ausListen.keys()]);
    for (const id of alleIds) {
        const gueltig = erg.treffer.filter(t => t.werk === id && t.titelOben && t.ortGenannt);
        const beste = besteSeite(gueltig, haupt);
        // Eine Zusatzvorstellung hat oft eine eigene Seite (Bonn: der Barbier
        // am 23. Mai) – ihre Termine kommen dazu.
        const zusatz = gueltig.filter(t => t !== beste && /zusatzvorstellung/i.test(t.url));
        const liste = [...(ausListen.get(id) || [])];
        erg.werke[id] = {
            url: werkAdresse(beste, [...new Set([...(beste?.termine || []), ...zusatz.flatMap(t => t.termine), ...liste])].sort(),
                listenLinks.get(id), erg.treffer.filter(t => t.werk === id)),
            komponistGenannt: erg.treffer.some(t => t.werk === id && t.komponistGenannt) || komponistAusLinks.has(id),
            ausSeite: [...new Set([...(beste?.termine || []), ...zusatz.flatMap(t => t.termine)])].sort(),
            ohneUhrzeit: beste ? beste.ohneUhrzeit : false,
            ausListe: liste.sort(),
            termine: [...new Set([...(beste?.termine || []), ...zusatz.flatMap(t => t.termine), ...liste])].sort(),
            // Beginn (und Ende) je Termin, soweit eindeutig gelesen
            zeiten: Object.assign({}, listenZeiten.get(id) || {}, ...zusatz.map(t => t.zeiten), beste?.zeiten || {}),
        };
    }
    return erg;
}

async function main() {
    const args = process.argv.slice(2);
    const option = name => { const i = args.indexOf(name); if (i < 0) return null; const [, wert] = args.splice(i, 2); return wert; };
    const werkeOption = option('--werke');
    const straenge = Math.max(1, Number(option('--straenge')) || 4);
    const [ausgabe = 'spielplan-vorschlag.json', ...nur] = args;

    let ausDatenbank = [];
    try {
        ausDatenbank = await werkeAusDatenbank();
        werkeErgaenzen(ausDatenbank);
    } catch (e) {
        console.warn(`Werke aus der Datenbank nicht geladen (${e.message}) – nur die aus operas.js.`);
    }
    // Häuser aus der Datenbank: gelesen werden sie, sobald
    // spielplan-quellen.json Einstiegsseiten für sie hat – oder der Admin im
    // Formular eine Spielplan-Seite angegeben hat (quellenAusDatenbank()).
    let haeuserDb = [];
    try {
        haeuserDb = (await haeuserAusDatenbank()).filter(h => !operaHouses.some(o => o.id === h.id));
        const dazu = quellenAusDatenbank(haeuserDb);
        if (dazu.length) console.log(`Spielplan-Seite aus dem Formular: ${dazu.join(', ')}`);
    } catch (e) {
        console.warn(`Häuser aus der Datenbank nicht geladen (${e.message}) – nur die aus operaHouses.js.`);
    }
    if (werkeOption) {
        SUCHE = new Set(werkeOption.split(',').map(w => w.trim()).filter(Boolean));
        const unbekannt = [...SUCHE].filter(id => !WERKE.some(w => w.id === id));
        if (unbekannt.length) { console.error(`Nicht im Katalog: ${unbekannt.join(', ')}`); process.exit(1); }
    }

    // Ortszeit, nicht UTC: kurz nach Mitternacht wäre es sonst noch gestern.
    const heute = heuteIso();
    const jahr = Number(heute.slice(0, 4));
    // Bis Ende September im Jahr nach dem Saisonstart – die Sommerfestspiele gehören dazu.
    const fenster = { von: heute, bis: `${Number(heute.slice(5, 7)) >= 8 ? jahr + 1 : jahr}-09-30` };
    const haeuser = [...operaHouses, ...haeuserDb].map(h => h.id).filter(id => !nur.length || nur.includes(id));

    const bisher = fs.existsSync(ausgabe) ? JSON.parse(fs.readFileSync(ausgabe, 'utf8')) : {};
    // Für die Übernahme: welche Werke aus der Datenbank kamen, und wonach gesucht wurde.
    bisher._werke = ausDatenbank.map(({ id, title, composer }) => ({ id, title, composer }));
    bisher._haeuserKatalog = haeuserDb.map(({ id, name, city }) => ({ id, name, city }));
    if (SUCHE) bisher._suche = [...SUCHE];
    // Nur einzelne Häuser gelesen: die Übernahme mit --dazu ersetzt nur deren Einträge.
    if (nur.length) bisher._haeuser = [...new Set([...(bisher._haeuser || []), ...nur])];
    // Was die App schon zeigt – für bekannteSeiten() und den zweiten Versuch.
    const { spielplan: inDerApp } = await import(pathToFileURL(path.join(WURZEL, 'src/data/spielplan.js')).href);
    const pw = await ladePlaywright();
    const browser = await pw.chromium.launch();
    const kontext = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15 OpernLog-Spielplanlauf',
        locale: 'de-DE',
        // Manche Seiten schreiben die Uhrzeit per Skript in der Zeitzone des
        // Browsers (Theater Ulm). Auf GitHub ist das UTC, und aus 19:00 wurde
        // 20:00. Alle Häuser liegen in derselben Zone.
        timezoneId: 'Europe/Berlin',
        viewport: { width: 1280, height: 1600 },
    });
    await sparsam(kontext);
    // Mehrere Häuser gleichzeitig, je Haus eine Seite nach der anderen.
    const warteschlange = [...haeuser];
    const nochmal = [];
    const melden = (id, erg, t0, zusatz = '') => {
        const werke = Object.values(erg.werke);
        const zu = gesperrteSeiten(erg).length;
        console.log(`${id.padEnd(36)} ${String(werke.length).padStart(3)} Werke, ${String(werke.filter(w => w.termine.length).length).padStart(3)} mit Terminen, ${erg.fehler.length} Fehler${zu ? `, ${zu} Seiten gesperrt` : ''}, ${Math.round((Date.now() - t0) / 1000)}s${zusatz}`);
    };
    const strang = async () => {
        while (warteschlange.length) {
            const id = warteschlange.shift();
            const t0 = Date.now();
            if (hausAusgesperrt(id)) {
                bisher[id] = { haus: id, ausgesperrt: true, start: [], besucht: [], fehler: [], treffer: [], werke: {}, fenster, stand: heute };
                fs.writeFileSync(ausgabe, JSON.stringify(bisher, null, 1));
                console.log(`${id.padEnd(36)} nicht versucht – sperrt Programme aus (spielplan-quellen.json)`);
                continue;
            }
            const erg = await lesen(kontext, id, fenster, bekannteSeiten(inDerApp, id, heute));
            bisher[id] = { ...erg, fenster, stand: heute };
            fs.writeFileSync(ausgabe, JSON.stringify(bisher, null, 1));
            melden(id, erg, t0);
            if (zweiterVersuchLohnt(erg, inDerApp.filter(z => z.haus === id), heute)) nochmal.push(id);
        }
    };
    await Promise.all(Array.from({ length: Math.min(straenge, haeuser.length) }, strang));
    // Häuser, die sperrten oder nichts hergaben, am Ende noch einmal – eines
    // nach dem anderen und mit Abstand zum ersten Versuch. Das bessere
    // Ergebnis bleibt.
    for (const id of nochmal) {
        const t0 = Date.now();
        try {
            const erg = await lesen(kontext, id, fenster, bekannteSeiten(inDerApp, id, heute), { wiederholungen: 3 });
            const besser = besseresErgebnis(bisher[id], erg) === erg;
            if (besser) {
                bisher[id] = { ...erg, fenster, stand: heute, zweiterVersuch: true };
                fs.writeFileSync(ausgabe, JSON.stringify(bisher, null, 1));
            }
            melden(id, erg, t0, besser ? ' – zweiter Versuch, übernommen' : ' – zweiter Versuch, nicht besser');
        } catch (e) {
            console.log(`${id.padEnd(36)} zweiter Versuch gescheitert: ${e.message.split('\n')[0]}`);
        }
    }
    await browser.close();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(e => { console.error(e); process.exit(1); });
}
