// Wo läuft ein Werk demnächst – Auswahl, Reihenfolge, Schreibweise.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { kommendeAuffuehrungen, terminKurz, heuteIso, werkeAmAbend, gespielteTage } from '../../src/data/spielplanAbfrage.js';
import { uebernehmen, seitenrahmen } from '../werkzeug/spielplan-uebernehmen.mjs';

const DATEN = [
    { werk: 'tosca', haus: 'wiener-staatsoper', url: 'https://w.example/tosca', termine: ['2026-10-01', '2026-10-05'] },
    { werk: 'tosca', haus: 'semperoper', url: 'https://s.example/tosca', termine: ['2026-09-01', '2026-11-08'] },
    { werk: 'tosca', haus: 'hamburgische-staatsoper', url: 'https://h.example/tosca', termine: ['2026-09-10'] },
    { werk: 'carmen', haus: 'semperoper', url: 'https://s.example/carmen', termine: ['2026-10-02'] },
];

test('nur kommende Termine, nur das gefragte Werk', () => {
    const z = kommendeAuffuehrungen('tosca', { heute: '2026-09-22', daten: DATEN });
    assert.deepEqual(z.map(x => x.haus.id), ['wiener-staatsoper', 'semperoper']);
    assert.deepEqual(z[1].termine, ['2026-11-08'], 'der vergangene Termin steht noch da');
    // Hamburg hat nur Vergangenes – die Zeile fällt ganz weg.
});

test('ohne Standort nach dem nächsten Termin', () => {
    const z = kommendeAuffuehrungen('tosca', { heute: '2026-09-22', daten: DATEN });
    assert.equal(z[0].km, null);
    assert.equal(z[0].termine[0], '2026-10-01');
});

test('mit Standort nach Entfernung', () => {
    // Dresden: die Semperoper liegt näher als Wien, trotz späterem Termin.
    const z = kommendeAuffuehrungen('tosca', { heute: '2026-09-22', daten: DATEN, position: { lat: 51.05, lon: 13.74 } });
    assert.deepEqual(z.map(x => x.haus.id), ['semperoper', 'wiener-staatsoper']);
    assert.ok(z[0].km < 5, `${z[0].km} km bis zur Semperoper`);
});

test('ein unbekanntes Haus fällt weg statt die Seite zu sprengen', () => {
    const z = kommendeAuffuehrungen('tosca', { heute: '2026-09-22', daten: [{ werk: 'tosca', haus: 'gibt-es-nicht', url: 'x', termine: ['2027-01-01'] }] });
    assert.deepEqual(z, []);
});

test('Termine kurz, mit Jahr nur außerhalb des laufenden', () => {
    assert.equal(terminKurz('2026-10-08', '2026-09-22'), '8. Okt');
    assert.equal(terminKurz('2027-03-01', '2026-09-22'), '1. Mär 2027');
});

test('heute in Ortszeit', () => {
    assert.equal(heuteIso(new Date(2026, 8, 22, 23, 30)), '2026-09-22');
});

// ── Übernahme aus einem Lauf ─────────────────────────────────────────────

const LAUF = {
    'semperoper': { stand: '2026-09-22', start: ['https://semperoper.example/spielplan'], werke: {
        'tosca': { url: 'https://semperoper.example/tosca', komponistGenannt: true, termine: ['2026-10-08', '2026-10-11'] },
        'faust': { url: 'https://semperoper.example/faust', komponistGenannt: false, termine: ['2026-11-01'] },
        'carmen': { url: 'https://semperoper.example/carmen', komponistGenannt: true, termine: [] },
        'gibts-nicht': { url: 'x', komponistGenannt: true, termine: ['2026-10-01'] },
    } },
    'kein-haus': { stand: '2026-09-22', werke: { 'tosca': { url: 'x', komponistGenannt: true, termine: ['2026-10-01'] } } },
};
const LEER = { ausschliessen: [], aufnehmen: [], termineEntfernen: [], adressen: [] };

test('übernommen wird nur, was sicher ein Opernabend ist', () => {
    const { zeilen, weggelassen, stand } = uebernehmen(LAUF, LEER);
    assert.deepEqual(zeilen, [{ werk: 'tosca', haus: 'semperoper', url: 'https://semperoper.example/tosca', termine: ['2026-10-08', '2026-10-11'] }]);
    assert.equal(stand, '2026-09-22');
    const gruende = Object.fromEntries(weggelassen.map(w => [w.werk, w.grund]));
    assert.equal(gruende.faust, 'Komponist nicht genannt');
    assert.equal(gruende.carmen, 'keine Termine');
    assert.equal(gruende['gibts-nicht'], 'nicht im Katalog');
});

test('Korrekturen aus der Durchsicht greifen', () => {
    const { zeilen, weggelassen } = uebernehmen(LAUF, {
        ausschliessen: [{ haus: 'semperoper', werk: 'tosca', grund: 'Ballett' }],
        aufnehmen: [{ haus: 'semperoper', werk: 'faust' }],
        termineEntfernen: [],
        adressen: [{ haus: 'semperoper', werk: 'faust', url: 'https://semperoper.example/faust-gounod' }],
    });
    assert.deepEqual(zeilen.map(z => [z.werk, z.url]), [['faust', 'https://semperoper.example/faust-gounod']]);
    assert.equal(weggelassen.find(w => w.werk === 'tosca').grund, 'Ballett');
});

test('einzelne falsche Termine lassen sich entfernen', () => {
    const { zeilen } = uebernehmen(LAUF, { ...LEER, termineEntfernen: [{ haus: 'semperoper', werk: 'tosca', termine: ['2026-10-08'] }] });
    assert.deepEqual(zeilen[0].termine, ['2026-10-11']);
});

test('Termine auf den Seiten vieler Stücke gehören zur Seite, nicht zum Stück', () => {
    // Die Bayerische Staatsoper zeigt auf jeder Stückseite eine Datumsleiste.
    const leiste = ['2026-09-24', '2026-09-25'];
    const werke = {
        'tosca': { url: 'https://oper.example/tosca', ausSeite: [...leiste, '2027-05-17'], ausListe: [] },
        'carmen': { url: 'https://oper.example/carmen', ausSeite: [...leiste, '2027-04-21'], ausListe: ['2026-09-25'] },
        'aida': { url: 'https://oper.example/aida', ausSeite: [...leiste, '2027-03-01'], ausListe: [] },
        // Ein Abend aus drei Stücken auf einer Seite zählt einmal.
        'il-tabarro': { url: 'https://oper.example/trittico', ausSeite: ['2026-10-03'], ausListe: [] },
        'suor-angelica': { url: 'https://oper.example/trittico', ausSeite: ['2026-10-03'], ausListe: [] },
        'gianni-schicchi': { url: 'https://oper.example/trittico', ausSeite: ['2026-10-03'], ausListe: [] },
    };
    assert.deepEqual([...seitenrahmen(werke)].sort(), leiste);
    const lauf = { 'semperoper': { stand: '2026-09-22', werke: Object.fromEntries(Object.entries(werke).map(([id, w]) =>
        [id, { ...w, komponistGenannt: true, termine: [...new Set([...w.ausSeite, ...w.ausListe])].sort() }])) } };
    const termine = Object.fromEntries(uebernehmen(lauf, LEER).zeilen.map(z => [z.werk, z.termine]));
    assert.deepEqual(termine.tosca, ['2027-05-17']);
    // Was eine Kalenderliste direkt am Titel nennt, bleibt.
    assert.deepEqual(termine.carmen, ['2026-09-25', '2027-04-21']);
    assert.deepEqual(termine['gianni-schicchi'], ['2026-10-03']);
});

test('der Tag des Laufs fällt weg', () => {
    // Kalender auf der Seite zeigen das heutige Datum (Gärtnerplatztheater).
    const lauf = { 'semperoper': { stand: '2026-09-22', werke: {
        'tosca': { url: 'https://semperoper.example/tosca', komponistGenannt: true, termine: ['2026-09-22', '2026-10-08'] },
        'aida': { url: 'https://semperoper.example/aida', komponistGenannt: true, termine: ['2026-09-22'] },
    } } };
    const { zeilen, weggelassen } = uebernehmen(lauf, LEER);
    assert.deepEqual(zeilen.map(z => [z.werk, z.termine]), [['tosca', ['2026-10-08']]]);
    assert.equal(weggelassen.find(w => w.werk === 'aida').grund, 'keine Termine');
});

test('Termine aus einem Spielzeitheft kommen dazu und veralten von selbst', () => {
    const { zeilen, weggelassen } = uebernehmen(LAUF, { ...LEER, ergaenzen: [
        // ein Haus, das der Lauf nicht lesen konnte
        { haus: 'badisches-staatstheater', werk: 'arabella', url: 'https://karlsruhe.example/', termine: ['2026-09-01', '2027-04-04', '2028-01-01'] },
        // ein Werk, das der Lauf schon kennt: die Termine kommen hinzu
        { haus: 'semperoper', werk: 'tosca', url: 'https://heft.example/', termine: ['2026-10-11', '2026-12-01'] },
        { haus: 'semperoper', werk: 'unbekanntes-werk', url: 'https://heft.example/', termine: ['2026-12-01'] },
    ] });
    const zeile = (haus, werk) => zeilen.find(z => z.haus === haus && z.werk === werk);
    // Vor dem Stand und nach der Spielzeit fällt weg.
    assert.deepEqual(zeile('badisches-staatstheater', 'arabella'), { werk: 'arabella', haus: 'badisches-staatstheater', url: 'https://karlsruhe.example/', termine: ['2027-04-04'] });
    // Der Link des Laufs bleibt, die Termine werden vereinigt.
    assert.deepEqual(zeile('semperoper', 'tosca'), { werk: 'tosca', haus: 'semperoper', url: 'https://semperoper.example/tosca', termine: ['2026-10-08', '2026-10-11', '2026-12-01'] });
    assert.equal(zeile('semperoper', 'unbekanntes-werk'), undefined);
    assert.ok(weggelassen.some(w => w.werk === 'unbekanntes-werk' && w.grund === 'nicht im Katalog'));
});

import { dazunehmen, nachtragsUmfang, standAusOption } from '../werkzeug/spielplan-uebernehmen.mjs';
import { uebersichtsSeiten, seitenAuswahl, seitenTermine, unnoetig, dateiLink } from '../werkzeug/spielplaene-lesen.mjs';
import { zeitenAusLd } from '../werkzeug/spielplan-termine.mjs';

test('Werke aus der Datenbank zählen, wenn der Lauf sie kannte', () => {
    const lauf = { _werke: [{ id: 'neues-werk', title: 'Neues Werk', composer: 'A. Komponist' }], 'semperoper': { stand: '2026-09-22', werke: {
        'neues-werk': { url: 'https://semperoper.example/neu', komponistGenannt: true, termine: ['2026-11-01'] },
    } } };
    const { zeilen, zusatzwerke } = uebernehmen(lauf, LEER);
    assert.deepEqual(zeilen.map(z => z.werk), ['neues-werk']);
    assert.deepEqual(zusatzwerke, ['neues-werk']);
    // Ohne den Hinweis des Laufs ist es unbekannt.
    const ohne = uebernehmen({ 'semperoper': lauf.semperoper }, LEER);
    assert.equal(ohne.zeilen.length, 0);
    assert.equal(ohne.weggelassen[0].grund, 'nicht im Katalog');
});

test('ein Nachtrag ersetzt nur die gesuchten Werke', () => {
    const bestehend = { stand: '2026-09-23', zeilen: [
        { werk: 'aida', haus: 'semperoper', url: 'https://a.example/', termine: ['2026-10-01'] },
        { werk: 'tosca', haus: 'semperoper', url: 'https://t.example/', termine: ['2026-11-20'] },
    ] };
    const nachtrag = { stand: '2026-11-05', zeilen: [
        { werk: 'tosca', haus: 'oper-frankfurt', url: 'https://f.example/', termine: ['2026-12-01'] },
        // nicht gesucht – bleibt draußen, auch wenn der Lauf es gefunden hat
        { werk: 'aida', haus: 'oper-frankfurt', url: 'https://f.example/aida', termine: ['2026-12-02'] },
    ] };
    const erg = dazunehmen(bestehend, nachtrag, { werke: ['tosca'] });
    assert.deepEqual(erg.zeilen.map(z => `${z.werk}@${z.haus}`), ['aida@semperoper', 'tosca@oper-frankfurt']);
    assert.equal(erg.stand, '2026-09-23');
});

test('ein Nachtrag für ein Haus ersetzt nur dessen Einträge', () => {
    const bestehend = { stand: '2026-09-23', zeilen: [
        { werk: 'elektra', haus: 'opernhaus-zuerich', url: 'https://z.example/elektra', termine: ['2026-10-01'] },
        { werk: 'tosca', haus: 'opernhaus-zuerich', url: 'https://z.example/tosca-alt', termine: ['2026-10-03'] },
        { werk: 'tosca', haus: 'semperoper', url: 'https://t.example/', termine: ['2026-10-02'] },
    ] };
    // Der Lauf fand in Zürich mehr – Elektra ist dort vorbei und fehlt.
    const nachtrag = { stand: '2026-09-24', zeilen: [
        { werk: 'samson-dalila', haus: 'opernhaus-zuerich', url: 'https://z.example/samson', termine: ['2027-03-01'] },
        { werk: 'tosca', haus: 'opernhaus-zuerich', url: 'https://z.example/tosca', termine: ['2027-01-10'] },
        // ein Heft-Nachtrag eines anderen Hauses – bleibt draußen
        { werk: 'tosca', haus: 'badisches-staatstheater', url: 'https://heft.example/', termine: ['2026-12-01'] },
    ] };
    const erg = dazunehmen(bestehend, nachtrag, { haeuser: ['opernhaus-zuerich'] });
    assert.deepEqual(erg.zeilen.map(z => `${z.werk}@${z.haus} ${z.url}`), [
        'samson-dalila@opernhaus-zuerich https://z.example/samson',
        'tosca@opernhaus-zuerich https://z.example/tosca',
        'tosca@semperoper https://t.example/',
    ]);
    assert.equal(erg.stand, '2026-09-23');
});

test('der Lauf lässt Bilder, Schriften und Zähldienste weg, aber keine Skripte der Seite', () => {
    for (const art of ['image', 'media', 'font']) assert.equal(unnoetig(art, 'https://www.oper-leipzig.de/x'), true, art);
    for (const art of ['document', 'script', 'xhr', 'fetch', 'stylesheet']) {
        assert.equal(unnoetig(art, 'https://www.oper-leipzig.de/x'), false, art);
    }
    // Zähldienste samt Unterdomänen – aber keine Adresse, die nur so endet.
    assert.equal(unnoetig('script', 'https://www.googletagmanager.com/gtm.js?id=1'), true);
    assert.equal(unnoetig('document', 'https://www.youtube-nocookie.com/embed/abc'), true);
    assert.equal(unnoetig('script', 'https://nichtgoogle-analytics.com/a.js'), false);
    // Kartendienste liefern oft die Termine selbst.
    assert.equal(unnoetig('script', 'https://www.eventim-light.com/de/widget.js'), false);
    assert.equal(unnoetig('xhr', 'https://api.reservix.de/termine'), false);
    assert.equal(unnoetig('script', 'kaputt'), false);
});

test('Links auf Dateien zählen nicht als Seiten einer Produktion', () => {
    // Theater Kiel: neben jedem Titel im Kalender ein Kalendereintrag zum Laden.
    assert.equal(dateiLink('https://theater-kiel.de/ical.php?ID_Vorstellung=1905'), true);
    assert.equal(dateiLink('https://theater-kiel.de/ical.php'), true);
    assert.equal(dateiLink('https://oper.example/spielplan/ical'), true);
    assert.equal(dateiLink('https://oper.example/tosca.ics?v=2'), true);
    assert.equal(dateiLink('https://oper.example/programmheft-tosca.pdf'), true);
    assert.equal(dateiLink('https://theater-kiel.de/produktionen/tannhaeuser.html?m=40'), false);
    assert.equal(dateiLink('https://oper.example/stuecke/musical-ical-dreams/'), false);
});

test('ein Nachtrag leert kein Haus, bei dem der Lauf nichts fand', () => {
    const alt = [
        { werk: 'tannhaeuser', haus: 'theater-kiel', url: 'k', termine: ['2026-10-04'] },
        { werk: 'carmen', haus: 'oper-leipzig', url: 'l', termine: ['2026-10-05'] },
    ];
    const neu = [{ werk: 'carmen', haus: 'oper-leipzig', url: 'l', termine: ['2026-10-06'] }];
    const erg = nachtragsUmfang({ haeuser: ['theater-kiel', 'oper-leipzig'] }, alt, neu, '2026-09-27');
    assert.deepEqual(erg.umfang.haeuser, ['oper-leipzig']);
    assert.deepEqual(erg.bleiben, ['theater-kiel']);
    // Bleibt kein Haus übrig, gibt es nichts zu übernehmen – ein leerer
    // Umfang hieße für dazunehmen() "alles ersetzen".
    const nurKiel = nachtragsUmfang({ haeuser: ['theater-kiel'] }, alt, neu, '2026-09-27');
    assert.equal(nurKiel.umfang, null);
    // Nachträge für Werke betrifft das nicht.
    assert.deepEqual(nachtragsUmfang({ werke: ['carmen'] }, alt, neu, '2026-09-27').umfang, { werke: ['carmen'] });
});

test('ein Nachtrag behält Uhrzeiten, die er selbst nicht gelesen hat', () => {
    const bestehend = { stand: '2026-09-23', zeilen: [
        { werk: 'nixon-in-china', haus: 'deutsche-oper-berlin', url: 'https://d.example/nixon',
          termine: ['2027-01-13', '2027-01-16'], zeiten: { '2027-01-13': '19:30', '2027-01-16': '19:30' } },
    ] };
    // Der Kalender lud nur halb: der 13. ohne Zeit. Dazu ein neuer Termin,
    // und für den 16. eine neue Zeit – die neue gilt.
    const nachtrag = { stand: '2026-10-03', zeilen: [
        { werk: 'nixon-in-china', haus: 'deutsche-oper-berlin', url: 'https://d.example/nixon',
          termine: ['2027-01-13', '2027-01-16', '2027-01-20'], zeiten: { '2027-01-16': '18:00' } },
    ] };
    const [zeile] = dazunehmen(bestehend, nachtrag, { haeuser: ['deutsche-oper-berlin'] }).zeilen;
    assert.deepEqual(zeile.termine, ['2027-01-13', '2027-01-16', '2027-01-20']);
    assert.deepEqual(zeile.zeiten, { '2027-01-13': '19:30', '2027-01-16': '18:00' });
});

test('--stand setzt den Tag des letzten Abgleichs, nur einen gewesenen', () => {
    const heute = '2026-11-06';
    assert.equal(standAusOption(['node', 'x.mjs', 'n.json', '--dazu'], heute), null);
    assert.equal(standAusOption(['node', 'x.mjs', 'n.json', '--dazu', '--stand', '2026-11-03'], heute), '2026-11-03');
    assert.equal(standAusOption(['node', 'x.mjs', 'n.json', '--stand', '2026-11-06'], heute), '2026-11-06');
    assert.throws(() => standAusOption(['node', 'x.mjs', 'n.json', '--stand', '2026-11-07'], heute), /vergangenen Tag/);
    assert.throws(() => standAusOption(['node', 'x.mjs', 'n.json', '--stand', '3.11.2026'], heute), /JJJJ-MM-TT/);
    assert.throws(() => standAusOption(['node', 'x.mjs', 'n.json', '--stand'], heute), /JJJJ-MM-TT/);
});

test('ein Nachtrag behält die schon gespielten Tage (Log-Formular)', () => {
    const bestehend = { stand: '2026-09-23', zeilen: [
        { werk: 'eugen-onegin', haus: 'oper-leipzig', url: 'https://l.example/onegin',
          termine: ['2026-10-10', '2026-10-16'], zeiten: { '2026-10-10': '19:00', '2026-10-16': '19:30' } },
        // Ganz vorbei: der Lauf findet es nicht mehr.
        { werk: 'fliegender-hollaender', haus: 'oper-leipzig', url: 'https://l.example/hollaender',
          termine: ['2026-09-27', '2026-10-03'], zeiten: { '2026-09-27': '17:00' } },
        // Falsch gelesen und noch nicht gespielt: geht.
        { werk: 'carmen', haus: 'oper-leipzig', url: 'https://l.example/carmen', termine: ['2027-01-22'] },
    ] };
    // Der Lauf am 11.10. liest nur, was danach kommt.
    const nachtrag = { stand: '2026-10-11', zeilen: [
        { werk: 'eugen-onegin', haus: 'oper-leipzig', url: 'https://l.example/onegin',
          termine: ['2026-10-16', '2026-11-08'], zeiten: { '2026-10-16': '19:30', '2026-11-08': '17:00' } },
    ] };
    const { zeilen } = dazunehmen(bestehend, nachtrag, { haeuser: ['oper-leipzig'] });
    assert.deepEqual(zeilen.map(z => [z.werk, z.termine, z.zeiten]), [
        ['eugen-onegin', ['2026-10-10', '2026-10-16', '2026-11-08'], { '2026-10-10': '19:00', '2026-10-16': '19:30', '2026-11-08': '17:00' }],
        ['fliegender-hollaender', ['2026-09-27', '2026-10-03'], { '2026-09-27': '17:00' }],
    ]);
});

test('aus dem Menü zählt nur, was ganz eine Übersicht benennt', () => {
    const links = [
        { href: 'https://oper.example/produktion/musiktheaterclub-1/', text: '', menueText: 'Musiktheaterclub 1', verborgen: true },
        { href: 'https://oper.example/service/abos#premieren', text: '', menueText: 'Premieren-Abo (PrA)', verborgen: true },
        { href: 'https://oper.example/spielzeit-26-27', text: '', menueText: 'Spielzeit 26.27', verborgen: true },
        { href: 'https://oper.example/programm/musiktheater', text: '', menueText: 'Musiktheater', verborgen: true },
        // sichtbar gilt die weite Regel wie bisher
        { href: 'https://oper.example/musiktheater-premieren', text: 'Alle Premieren im Musiktheater', verborgen: false },
    ];
    assert.deepEqual(uebersichtsSeiten(links, 'https://oper.example/spielplan'), [
        'https://oper.example/musiktheater-premieren',
        'https://oper.example/spielzeit-26-27',
        'https://oper.example/programm/musiktheater',
    ]);
});

test('ein Menülink auf die Seite eines Werks ist keine Übersicht', () => {
    // Burg Gars: "Oper" im Menü führt direkt zur Bohème.
    const links = [
        { href: 'https://operburggars.at/portfolio-item/la-boheme/', text: '', menueText: 'Oper', verborgen: true },
        { href: 'https://operburggars.at/saison-2026/', text: '', menueText: 'Saison 2026/27', verborgen: true },
    ];
    assert.deepEqual(uebersichtsSeiten(links, 'https://operburggars.at/'), ['https://operburggars.at/saison-2026/']);
});

test('große Häuser: erst jedes Werk eine Seite, dann die zweite', () => {
    // 40 Werke mit je zwei Seiten: früher bekamen die ersten 30 je zwei
    // Seiten, und zehn Werke fielen weg (Wien, München).
    const kandidaten = new Map();
    for (let i = 0; i < 40; i++) {
        kandidaten.set(`https://oper.example/werk-${i}/`, new Set([`w${i}`]));
        kandidaten.set(`https://oper.example/werk-${i}/2026-10-0${1 + (i % 9)}/`, new Set([`w${i}`]));
    }
    const auswahl = seitenAuswahl(kandidaten, new Set(), 60);
    assert.equal(auswahl.size, 60);
    const werke = new Set([...auswahl.values()].flatMap(ids => [...ids]));
    assert.equal(werke.size, 40, 'Werke ohne Seite');
    // die erste Seite je Werk ist die der Produktion, nicht die einer Vorstellung
    assert.ok(auswahl.has('https://oper.example/werk-39/'));
    // schon gelesene Übersichten zählen nicht
    const ohne = seitenAuswahl(new Map([['https://oper.example/spielplan', new Set(['w1'])]]), new Set(['https://oper.example/spielplan']));
    assert.equal(ohne.size, 0);
});

test('ein Termin im Nebensatz verdrängt nicht die Terminliste aus den Attributen', () => {
    const fenster = { von: '2026-09-24', bis: '2027-09-30' };
    // Gelsenkirchen: Termine nur in data-Attributen, im Text ein Hinweis.
    const mir = {
        text: 'Der fliegende Holländer\nOper von Richard Wagner\nMit Audiodeskription am 11.12.2026, 17.00 Uhr\nMitwirkende',
        zusatz: '2026-12-11 19:00 2026-12-18 19:00 2026-12-26 18:00 2027-01-03 18:00',
    };
    assert.deepEqual(seitenTermine(mir, fenster).termine, ['2026-12-11', '2026-12-18', '2026-12-26', '2027-01-03']);
    // Eine Seite mit genau einer Vorstellung im Terminblock bleibt dabei,
    // auch wenn die Attribute mehr Daten tragen (etwa eine Datumsleiste).
    const eine = { text: 'Tosca\nSa 17.10.2026\n19:30 Uhr\nGroßes Haus', zusatz: '2026-10-17 2026-10-18 2026-10-19' };
    assert.deepEqual(seitenTermine(eine, fenster).termine, ['2026-10-17']);
    assert.equal(seitenTermine(eine, fenster).ohneUhrzeit, false);
});

test('mit terminSelektor zählt nur die Terminliste, nicht die Begleittermine im Text', () => {
    const fenster = { von: '2026-09-24', bis: '2027-09-30' };
    // Erfurt: im Text Premiere, Matinee, "Rang frei!" und Absacker; die
    // Vorstellungen nur im Reiter "Termine".
    const erfurt = {
        text: 'Premiere / Sa, 10.10.2026, 19 Uhr\nMatinee / So, 27.09.2026, 11 Uhr\nRang frei! / Di, 06.10.2026, 18.30 Uhr\nAbsacker / Fr, 12.02.2027, 22.40 Uhr',
        zusatz: '2026-09-27 2026-10-06 2026-10-10',
        eintraege: [
            { datum: '2026-09-20', text: 'So. 20 / Sept. 2026 18:00' },
            { datum: '2026-10-10', text: 'Sa. 10 / Okt. 2026 Premiere 19:00' },
            { datum: '2026-10-18', text: 'So. 18 / Okt. 2026 18:00 Tickets' },
            { datum: '2027-02-12', text: 'Fr. 12 / Feb. 2027 19:30' },
        ],
    };
    const erg = seitenTermine(erfurt, fenster);
    assert.deepEqual(erg.termine, ['2026-10-10', '2026-10-18', '2027-02-12']);
    assert.deepEqual(erg.zeiten, { '2026-10-10': '19:00', '2026-10-18': '18:00', '2027-02-12': '19:30' });
    assert.equal(erg.ohneUhrzeit, false);
    // Ohne Einträge (Selektor trifft nichts) gilt die bisherige Lesart.
    assert.ok(seitenTermine({ ...erfurt, eintraege: [] }, fenster).termine.includes('2026-10-06'));
});

test('eine vergangene Spielzeit in der Adresse bestimmt das Jahr nicht', () => {
    const fenster = { von: '2026-09-25', bis: '2027-09-30' };
    // Oldenburg: Wiederaufnahme unter der Adresse der Premierenspielzeit
    const alt = { endUrl: 'https://staatstheater.de/programm/musiktheater/spielzeit-25/26/il-barbiere-di-siviglia', text: 'SA 17.10. 19:30 UHR\nKARTEN', zusatz: '' };
    assert.deepEqual(seitenTermine(alt, fenster).termine, ['2026-10-17']);
    const neu = { endUrl: 'https://staatstheater.de/programm/musiktheater/spielzeit-2627/fidelio', text: 'SA 12.6. 19:30 UHR\nKARTEN', zusatz: '' };
    assert.deepEqual(seitenTermine(neu, fenster).termine, ['2027-06-12']);
});

test('Übersichtslinks aus dem zugeklappten Menü zählen, die sichtbaren zuerst', () => {
    const links = [
        { href: 'https://www.opernhaus.ch/spielplan/spielzeit-ueberblick-2026-27/', text: '', menueText: 'Spielzeit 2026/27', verborgen: true },
        { href: 'https://www.opernhaus.ch/spielplan/kalendarium/tosca/', text: 'Tosca', verborgen: false },
        { href: 'https://andere.example/spielzeit-2026-27/', text: 'Spielzeit 2026/27', verborgen: false },
        { href: 'https://www.opernhaus.ch/premieren/', text: 'Premieren', verborgen: false },
    ];
    assert.deepEqual(uebersichtsSeiten(links, 'https://www.opernhaus.ch/spielplan/kalendarium/'), [
        'https://www.opernhaus.ch/premieren/',
        'https://www.opernhaus.ch/spielplan/spielzeit-ueberblick-2026-27/',
    ]);
});

test('Zeiten kommen mit – nur für Termine, die bleiben, und nur gültige', () => {
    const lauf = { 'semperoper': { stand: '2026-09-22', werke: {
        'tosca': { url: 'https://semperoper.example/tosca', komponistGenannt: true,
            termine: ['2026-09-22', '2026-10-08', '2026-10-11'],
            zeiten: { '2026-09-22': '19:00', '2026-10-08': '19:30-22:15', '2026-10-11': '25:00' } },
    } } };
    const { zeilen } = uebernehmen(lauf, { ...LEER, ergaenzen: [
        { haus: 'semperoper', werk: 'tosca', url: 'https://heft.example/', termine: ['2026-10-11', '2026-10-20'], zeiten: { '2026-10-11': '18:00', '2026-10-08': '11:00' } },
    ] });
    // Der Lauftag fällt weg, "25:00" ist keine Uhrzeit, das Heft füllt die Lücke,
    // überschreibt aber nicht, was die Seite sagt.
    assert.deepEqual(zeilen[0].zeiten, { '2026-10-08': '19:30-22:15', '2026-10-11': '18:00' });
});

import { abendeImHaus } from '../../src/data/spielplanAbfrage.js';

test('die Abende eines Hauses: nur dieses, nur kommende, nach Datum und Uhrzeit', () => {
    const daten = [
        { werk: 'tosca', haus: 'semperoper', url: 'https://s.example/tosca', termine: ['2026-09-01', '2026-10-05', '2026-10-03'], zeiten: { '2026-10-05': '19:00' } },
        { werk: 'aida', haus: 'semperoper', url: 'https://s.example/aida', termine: ['2026-10-05'], zeiten: { '2026-10-05': '18:00' } },
        { werk: 'carmen', haus: 'oper-frankfurt', url: 'https://f.example/', termine: ['2026-10-04'] },
    ];
    const abende = abendeImHaus('semperoper', { heute: '2026-10-01', daten });
    assert.deepEqual(abende.map(a => `${a.datum} ${a.zeit || '–'} ${a.werk}`),
        ['2026-10-03 – tosca', '2026-10-05 18:00 aida', '2026-10-05 19:00 tosca']);
    assert.equal(abende[0].haus.id, 'semperoper');
    assert.deepEqual(abendeImHaus('haus-fuer-mozart', { heute: '2026-10-01', daten }), []);
});

test('Uhrzeiten aus schema.org-Events, wo der Text nur Daten nennt (Zürich)', () => {
    const fenster = { von: '2026-09-25', bis: '2027-09-30' };
    const zuerich = {
        text: 'La clemenza di Tito\nWolfgang Amadeus Mozart\nSo 07 Mär 2027\nMi 10 Mär 2027',
        zusatz: '2027-03-07T 2027-03-10T',
        ereignisse: [
            { start: '2027-03-07T20:00', ende: '2027-03-07T22:35' },
            { start: '2027-03-07T20:00', ende: '2027-03-07T22:35' },   // Zürich nennt jeden Abend zweimal
            { start: '2027-03-10T19:00', ende: '2027-03-10T21:35' },
            { start: '2027-04-01T19:00' },                              // nicht auf der Seite: bleibt draußen
        ],
    };
    const erg = seitenTermine(zuerich, fenster);
    assert.deepEqual(erg.termine, ['2027-03-07', '2027-03-10']);
    assert.deepEqual(erg.zeiten, { '2027-03-07': '20:00-22:35', '2027-03-10': '19:00-21:35' });
    // Eine Uhrzeit im Text geht vor.
    const mitText = { ...zuerich, text: 'Tosca\nSo 07.03.2027, 19:30 Uhr' };
    assert.deepEqual(seitenTermine(mitText, fenster).zeiten, { '2027-03-07': '19:30' });
});

test('schema.org-Events: nur eindeutige Ortszeiten', () => {
    const fenster = { von: '2026-09-25', bis: '2027-09-30' };
    assert.deepEqual(zeitenAusLd([
        { start: '2026-10-04T18:00:00+02:00', ende: '2026-10-04T21:00:00+02:00' },
        { start: '2026-10-05T17:00:00Z' },                       // UTC: müsste umgerechnet werden
        { start: '2026-10-06T00:00' },                           // Mitternacht: Uhrzeit unbekannt
        { start: '2026-10-07T11:00' }, { start: '2026-10-07T19:30' },   // Matinee und Vorstellung
        { start: '2026-10-08T19:30', ende: '2026-10-09T00:15' },  // Ende nach Mitternacht: nur Beginn
        { start: '2026-08-01T19:30' },                           // vor dem Fenster
    ], fenster), { '2026-10-04': '18:00-21:00', '2026-10-08': '19:30' });
    assert.deepEqual(zeitenAusLd(undefined, fenster), {});
});

test('alle Vorstellungen abgesagt: keine Termine, auch nicht aus den Attributen', () => {
    const fenster = { von: '2026-09-25', bis: '2027-09-30' };
    // Krefeld: Blaubart auf 2027/28 verschoben, jeder Termin mit "Entfällt"
    const krefeld = {
        text: 'Vorstellungen\n29\nApr. 2027\nDO\n18:45\nTheater MG – Theaterbar\nEntfällt\n02\nMai 2027\nSO\n18:00\nTheater MG – GB on stage\nEntfällt\n'
            + 'Hinweis: Die Produktion wird aus dispositorischen Gründen auf die Spielzeit 2027/2028 verschoben.',
        zusatz: '2026-09-25 2027-04-29 2027-05-02',
    };
    assert.deepEqual(seitenTermine(krefeld, fenster).termine, []);
    // Nur einer abgesagt: der andere bleibt.
    const einer = { ...krefeld, text: krefeld.text.replace('Theaterbar\nEntfällt', 'Theaterbar') };
    assert.deepEqual(seitenTermine(einer, fenster).termine, ['2027-04-29']);
});

test('Knöpfe zum Nachladen: auch "weitere Spieltage anzeigen" (Deutsche Oper Berlin)', async () => {
    const { NACHLADEN, NACHLADEN_DIREKT } = await import('../werkzeug/spielplaene-lesen.mjs');
    for (const t of ['weitere Spieltage anzeigen', 'Weitere Termine laden', 'Mehr laden', 'Mehr anzeigen', 'mehr Vorstellungen', 'Alle Termine', 'Load more']) {
        assert.ok(NACHLADEN.test(t), t);
    }
    for (const t of ['weitere Spieltage anzeigen', 'Weitere Termine laden', 'Mehr Vorstellungen anzeigen', 'ALLE TERMINE ANZEIGEN']) assert.ok(NACHLADEN_DIREKT.test(t), t);
    // Ein allgemeines "Mehr anzeigen" klappt oft nur Text auf: nicht direkt auslösen.
    for (const t of ['Mehr anzeigen', 'Mehr laden']) assert.ok(!NACHLADEN_DIREKT.test(t), t);
    for (const t of ['Weitere Informationen', 'mehr erfahren', 'Tickets']) assert.ok(!NACHLADEN.test(t) && !NACHLADEN_DIREKT.test(t), t);
});

test('zugeklappte Terminlisten: auch "Karten / Termine" (Theater Bremen)', async () => {
    const { TERMINE_TITEL } = await import('../werkzeug/spielplaene-lesen.mjs');
    for (const t of ['Termine', 'Spieltermine', 'Alle Termine', 'Termine & Karten', 'Termine und Tickets',
        'Karten / Termine', 'Tickets & Termine', 'Karten und Termine', 'Vorstellungen']) assert.ok(TERMINE_TITEL.test(t), t);
    for (const t of ['Besetzung', 'Karten', 'Tickets', 'Termine im Überblick', 'Karten kaufen']) assert.ok(!TERMINE_TITEL.test(t), t);
});

test('Ansichten einzelner Termine: nur Links auf dieselbe Produktion (Frankfurt)', async () => {
    const { terminAnsichten } = await import('../werkzeug/spielplaene-lesen.mjs');
    const seiteUrl = 'https://oper-frankfurt.de/de/spielplan/aida_3/';
    const links = [
        { href: 'https://oper-frankfurt.de/de/spielplan/aida_3/?id_datum=4971#date' },
        { href: 'https://oper-frankfurt.de/de/spielplan/aida_3/?id_datum=4972#date' },
        { href: 'https://oper-frankfurt.de/de/spielplan/aida_3/?id_datum=4972#besetzung' },   // derselbe Termin
        { href: 'https://oper-frankfurt.de/de/spielplan/salome_5/?id_datum=5010#date' },     // andere Produktion
        { href: 'https://oper-frankfurt.de/media/image/produktionen/galerie/aida_org_4387.jpg' },
        { href: 'mailto:info@oper-frankfurt.de' },
    ];
    assert.deepEqual(terminAnsichten(links, seiteUrl, 'id_datum='), [
        'https://oper-frankfurt.de/de/spielplan/aida_3/?id_datum=4971',
        'https://oper-frankfurt.de/de/spielplan/aida_3/?id_datum=4972',
    ]);
});

test('Seitenauswahl: die Seite, deren Adresse das Werk nennt, vor Nebenveranstaltungen (Frankfurt)', () => {
    const b = 'https://oper-frankfurt.de/de/spielplan/';
    const kandidaten = new Map([
        [`${b}kinderbetreuung/`, new Set(['haensel-gretel'])],
        [`${b}opera-next-level/`, new Set(['haensel-gretel'])],
        [`${b}haensel-und-gretel_3/`, new Set(['haensel-gretel'])],
        [`${b}haensel-und-gretel_3/?id_datum=4801`, new Set(['haensel-gretel'])],
    ]);
    const auswahl = [...seitenAuswahl(kandidaten).keys()];
    assert.equal(auswahl[0], `${b}haensel-und-gretel_3/`);
    assert.equal(auswahl.length, 2);
});

test('ein Tag ohne Jahr, den die Seite mit einem vergangenen Jahr nennt, ist vorbei (Bonn)', () => {
    const fenster = { von: '2026-09-26', bis: '2027-09-30' };
    const bonn = { text: 'PREMIERE AM 3. OKTOBER IM OPERNHAUS\nText von Polina Sandler.\nDIE MEISTERSINGER VON NÜRNBERG\nPremiere 3. Oktober 2024', zusatz: '' };
    assert.deepEqual(seitenTermine(bonn, fenster).termine, []);
    // Mit Uhrzeit ist es eine Vorstellung dieser Spielzeit.
    const wieder = { text: 'Premiere 3. Oktober 2024\nWiederaufnahme\nSa 3.10. 19:30 Uhr\nSo 11.10. 18:00 Uhr', zusatz: '' };
    assert.deepEqual(seitenTermine(wieder, fenster).termine, ['2026-10-03', '2026-10-11']);
});

test('strukturierte Termine gehen vor: ein Datum ohne Uhrzeit, das dort fehlt, zählt nicht (Zürich)', () => {
    const fenster = { von: '2026-09-26', bis: '2027-09-30' };
    const zuerich = {
        text: 'Von 20. September 2026 bis 23. April 2027\nTamino\n20, 25 Sept. / 06, 18 Okt.\nTamino\n02, 08 Apr.\nSarastro\n20, 25 Sept. / 06 Okt.',
        zusatz: '',
        ereignisse: ['2026-10-06T19:00', '2026-10-18T13:00', '2027-04-02T19:00', '2027-04-08T19:30'].map(start => ({ start })),
    };
    const erg = seitenTermine(zuerich, fenster);
    assert.deepEqual(erg.termine, ['2026-10-06', '2026-10-18', '2027-04-02', '2027-04-08']);
    // Mit Uhrzeit im Text bleibt ein Termin, auch wenn die Daten ihn nicht kennen.
    const mitZeit = { ...zuerich, text: 'So 30.05.2027, 19:00 Uhr\n' + zuerich.text };
    assert.ok(seitenTermine(mitZeit, fenster).termine.includes('2027-05-30'));
});

test('Artikel über ein Stück sind keine Produktionsseiten (Bonn, Schwerin, Bremen)', async () => {
    const { ARTIKEL } = await import('../werkzeug/spielplaene-lesen.mjs');
    for (const u of ['https://www.theater-bonn.de/de/magazin/freddie_de_tommaso', 'https://www.theater-bonn.de/de/meistersinger_magazin/',
        'https://www.theater-bonn.de/de/eugen_onegin/magazin/', 'https://www.theater-bonn.de/de/blind_date/madama_butterfly/',
        'https://www.mecklenburgisches-staatstheater.de/magazin/zwischen-maerchen-posse-und-traktat.html', 'https://theaterbremen.de/de_DE/blog?p=1&tag=3168',
        // Personenseiten (Hannover: die Sängerin Carmen Fuggiss; Bremen)
        'https://staatstheater-hannover.de/de_DE/ensemble-staatsoper/carmen-fuggiss.169120', 'https://theaterbremen.de/de_DE/ensemble/stefan-klingele.272674']) {
        assert.ok(ARTIKEL.test(u), u);
    }
    for (const u of ['https://www.theater-bonn.de/de/programm/nabucco/238124', 'https://www.staatstheater-cottbus.de/de/programm/repertoire/artikel-nabucco.html',
        'https://www.oper-leipzig.de/de/programm/salome/224']) {
        assert.ok(!ARTIKEL.test(u), u);
    }
});

test('beste Seite: eine Produktionsseite mit Terminen vor einer ohne, Einzelvorstellungen zuletzt (Bonn, Wien)', async () => {
    const { besteSeite } = await import('../werkzeug/spielplaene-lesen.mjs');
    const bonn = [
        { url: 'https://www.theater-bonn.de/de/TOSCA', termine: [] },
        { url: 'https://www.theater-bonn.de/de/programm/tosca/237695', termine: ['2027-06-17', '2027-06-20'] },
    ];
    assert.equal(besteSeite(bonn).url, 'https://www.theater-bonn.de/de/programm/tosca/237695');
    const wien = [
        { url: 'https://www.wiener-staatsoper.at/kalender/detail/tosca/', termine: ['2026-10-02'] },
        { url: 'https://www.wiener-staatsoper.at/kalender/detail/tosca/2026-11-20/', termine: ['2026-11-01', '2026-11-20', '2026-12-01'] },
    ];
    assert.equal(besteSeite(wien).url, 'https://www.wiener-staatsoper.at/kalender/detail/tosca/');
    // Auch leer geht die Seite der Produktion der einzelnen Vorstellung vor.
    assert.equal(besteSeite([{ ...wien[0], termine: [] }, wien[1]]).url, wien[0].url);
});

test('Seitenauswahl: das Verzeichnis der Produktionen vor Sonderseiten, Zusatzvorstellungen dazu (Bonn)', () => {
    const b = 'https://www.theater-bonn.de/de/';
    const k = new Map([
        [`${b}barbier-party`, new Set(['barbiere'])],
        [`${b}zusatzvorstellung/der-barbier-von-sevilla`, new Set(['barbiere'])],
        [`${b}programm/der-barbier-von-sevilla/238228`, new Set(['barbiere'])],
        [`${b}programm/der-barbier-von-sevilla/227939`, new Set(['barbiere'])],
        [`${b}programm/aida/234684`, new Set(['aida'])],
        [`${b}programm/tosca/237695`, new Set(['tosca'])],
        [`${b}programm/nabucco/238124`, new Set(['nabucco'])],
        [`${b}programm/la-boheme/234668`, new Set(['la-boheme'])],
        [`${b}TOSCA`, new Set(['tosca'])],
    ]);
    const auswahl = [...seitenAuswahl(k).keys()];
    assert.ok(auswahl.includes(`${b}programm/der-barbier-von-sevilla/238228`), 'Produktionsseite fehlt');
    assert.ok(auswahl.includes(`${b}zusatzvorstellung/der-barbier-von-sevilla`), 'Zusatzvorstellung fehlt');
    assert.ok(!auswahl.includes(`${b}barbier-party`), 'Sonderseite gelesen');
});

test('Hauptverzeichnis: nicht das der Ticketseiten je Vorstellung (Staatsoper Berlin)', async () => {
    const { hauptVerzeichnis } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://www.staatsoper-berlin.de/de/';
    const k = new Map();
    for (const [w, n] of [['tosca', 23], ['salome', 96], ['norma', 15538], ['rigoletto', 2774], ['nabucco', 15505]]) {
        k.set(`${s}veranstaltungen/${w}.${n}/`, new Set([w]));
        for (let i = 0; i < 4; i++) k.set(`${s}spielplan/ticket/${w}.1539${n % 10}${i}`, new Set([w]));
    }
    // Ein Werk nur mit Ticketseiten: das Ticketverzeichnis hat mehr Werke.
    for (let i = 0; i < 4; i++) k.set(`${s}spielplan/ticket/carmen.1541${i}`, new Set(['carmen']));
    assert.equal(hauptVerzeichnis(k), 'de/veranstaltungen');
    const auswahl = [...seitenAuswahl(k).keys()];
    assert.ok(auswahl.includes(`${s}veranstaltungen/tosca.23/`), 'Produktionsseite fehlt');
});

test('bekannte Kinderfassungen sind nicht das Werk (Halle, Salzburg)', async () => {
    const { KINDERFASSUNG } = await import('../werkzeug/spielplaene-lesen.mjs');
    assert.ok(KINDERFASSUNG.test('papageno spielt auf der zauberflote'));
    assert.ok(KINDERFASSUNG.test('Die kleine Zauberflöte'));
    assert.ok(!KINDERFASSUNG.test('Die Zauberflöte'));
});

test('ein Ballett nach der Oper ist nicht die Oper (Leipzig, Carmen)', async () => {
    const { ballettFassung } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://www.oper-leipzig.de/de/programm/';
    assert.ok(ballettFassung('carmen (ballett) - oper leipzig carmen', `${s}carmen-ballett/439`, ['carmen']));
    // Nur die Adresse verrät es.
    assert.ok(ballettFassung('carmen - oper leipzig carmen', `${s}carmen-ballett/439`, ['carmen']));
    assert.ok(!ballettFassung('carmen - oper leipzig carmen', `${s}carmen/44`, ['carmen']));
    // Eine Sparte "Oper & Ballett" in der Adresse macht die Oper nicht zum Ballett.
    assert.ok(!ballettFassung('carmen', 'https://theater.example/oper-ballett/carmen/', ['carmen']));
});

test('im Programm zählt der Eintrag des Balletts nicht für die Oper (Leipzig, 22. Januar)', async () => {
    const { werkeImEintrag } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://www.oper-leipzig.de/de/programm/';
    const block = sparte => `Fr.\n22\nJan.\nGeorges Bizet\nCarmen\n${sparte}\nFr. 22.01.2027 |\n19:30\n|\nOpernhaus`;
    assert.deepEqual(werkeImEintrag({ text: 'Carmen', href: `${s}carmen-ballett/439`, block: block('Ballett') }), []);
    assert.deepEqual(werkeImEintrag({ text: 'Carmen', href: `${s}carmen/44`, block: block('Oper') }), ['carmen']);
});

test('der Link eines Werks: die lebende Seite, sonst die erste Vorstellung der Liste (Nürnberg)', async () => {
    const { werkAdresse } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://staatstheater-nuernberg.de/spielplan-26-27/';
    const tot = { url: `${s}rigoletto`, status: 404 };
    const probe = { url: `${s}rigoletto/23-03-2027/1830`, status: 200 };
    // In der Liste steht die Öffentliche Probe vor der Premiere; sie ist kein Termin.
    const links = new Map([['2027-03-23', probe.url], ['2027-04-04', `${s}rigoletto/04-04-2027/1800`], ['2027-04-08', `${s}rigoletto/08-04-2027/1900`]]);
    const termine = ['2027-04-04', '2027-04-08'];
    assert.equal(werkAdresse(tot, termine, links, [tot, probe]), `${s}rigoletto/04-04-2027/1800`);
    // Eine lebende Seite geht vor.
    assert.equal(werkAdresse({ url: 'https://oper.example/rigoletto', status: 200 }, termine, links), 'https://oper.example/rigoletto');
    // Ohne Liste: eine andere gelesene Seite, die lebt.
    assert.equal(werkAdresse(tot, termine, new Map(), [tot, probe]), probe.url);
    // Gar nichts Lebendes: dann eben die alte Adresse.
    assert.equal(werkAdresse(tot, termine), tot.url);
});

test('eine Einführung mit Uhrzeit macht die Vorstellung nicht zur Nebenveranstaltung (Nürnberg)', async () => {
    const { werkeImEintrag } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://staatstheater-nuernberg.de/spielplan-26-27/';
    // So steht es in der Liste, mit weichen Trennstrichen im Titel.
    const titel = 'Tann­häu­ser und der Sän­ger­krieg auf Wart­burg';
    const eintrag = (zeilen, tag) => ({ text: titel, href: `${s}tannhaeuser-und-der-saengerkrieg-auf-wartburg/${tag}`,
        block: ['OPER', titel.toUpperCase(), 'Oper von Richard Wagner', ...zeilen, 'Opernhaus', 'Tickets'].join('\n') });
    assert.deepEqual(werkeImEintrag(eintrag(['Samstag, 14.11.2026', '18.00 - 22.00 Uhr', '17.30 Uhr Einführung'], '14-11-2026/1800')), ['tannhaeuser']);
    assert.deepEqual(werkeImEintrag(eintrag(['Samstag, 14.11.2026', '18.00 Uhr', 'Einführung um 17.30 Uhr'], '14-11-2026/1800')), ['tannhaeuser']);
    // Was ganz Nebenveranstaltung ist, bleibt draußen.
    assert.deepEqual(werkeImEintrag(eintrag(['Öffentliche Probe', 'Dienstag, 23.02.2027', '18.15 - 20.30 Uhr'], '23-02-2027/1815')), []);
    assert.deepEqual(werkeImEintrag(eintrag(['Einführungsmatinee', 'Sonntag, 01.11.2026', '11.00 Uhr'], '01-11-2026/1100')), []);
    assert.deepEqual(werkeImEintrag(eintrag(['Werkeinführung', 'Sonntag, 01.11.2026', '11.00 Uhr'], '01-11-2026/1100')), []);
    assert.deepEqual(werkeImEintrag(eintrag(['Einführung', 'Sonntag, 01.11.2026', '11.00 Uhr'], '01-11-2026/1100')), []);
});

test('eine "Preview" ist eine Nebenveranstaltung (Zürich)', async () => {
    const { NEBENHER } = await import('../werkzeug/spielplaene-lesen.mjs');
    assert.ok(NEBENHER.test('Sa 14 Nov\n\n11.30\n\nBernhard Theater\nPreview «Elektra»\nTICKETS'));
    assert.ok(NEBENHER.test('https://www.opernhaus.ch/spielplan/kalendarium/preview-elektra/'));
    assert.ok(!NEBENHER.test('So 22 Nov\n18.00\nOpernhaus\nElektra\nTICKETS'));
});

test('"Premierenfieber" in der Spielplanliste ist eine Nebenveranstaltung (Gärtnerplatz)', async () => {
    const { NEBENHER } = await import('../werkzeug/spielplaene-lesen.mjs');
    assert.ok(NEBENHER.test('Mi, 30.09.26\n18.00–19.00 Uhr\nPremierenfieber\nPREMIERENFIEBER\n»DIE REISE NACH REIMS«\nTickets'));
    assert.ok(!NEBENHER.test('Fr, 16.10.26\n19.30 Uhr\nPremiere\n»DIE REISE NACH REIMS«\nTickets'));
});

test('ausschliessen mit url trifft nur diese Produktion (Volksoper, Killing Carmen)', () => {
    const k = { ...LEER, ausschliessen: [{ haus: 'semperoper', werk: 'tosca', url: 'andere-tosca', grund: 'Bearbeitung' }] };
    assert.equal(uebernehmen(LAUF, k).zeilen.length, 1, 'die echte Tosca bleibt');
    const k2 = { ...LEER, ausschliessen: [{ haus: 'semperoper', werk: 'tosca', url: 'semperoper.example/tosca', grund: 'Bearbeitung' }] };
    assert.equal(uebernehmen(LAUF, k2).zeilen.length, 0);
});

test('der Komponist darf im Link stehen (Kassel)', async () => {
    const { komponistImLink } = await import('../werkzeug/spielplaene-lesen.mjs');
    const ids = komponistImLink([
        { href: 'https://www.staatstheater-kassel.de/play/lelisirdamore-3322', text: 'L’elisir d’amore Oper von Gaetano Donizetti' },
        { href: 'https://www.staatstheater-kassel.de/play/diefledermaus-3262', text: 'Die Fledermaus' },
    ]);
    assert.deepEqual([...ids], ['elisir']);
});

test('Leoncavallos "La Bohème" ist nicht Puccinis (Graz)', async () => {
    const { fremderKomponist, NEBENHER } = await import('../werkzeug/spielplaene-lesen.mjs');
    assert.equal(fremderKomponist('OPER ZUM LETZTEN MAL\nLa Bohème\n\nRuggero Leoncavallo\n\nMi. 04.11.2026\n19:30', 'la-boheme'), true);
    assert.equal(fremderKomponist('La Bohème\nGiacomo Puccini\nSa. 28.11.2026\n19:30', 'la-boheme'), false);
    assert.equal(fremderKomponist('La Bohème\nSa. 28.11.2026\n19:30', 'la-boheme'), false);
    for (const t of ['DRUMHERUM Vor der Premiere »La Bohème«', 'OPERAKTIV! Musiktheaterclub 1']) assert.ok(NEBENHER.test(t), t);
});

// ── Vorschläge im Log-Formular ─────────────────────────────────────────

const ABENDE = [
    { werk: 'tosca', haus: 'semperoper', url: 'x', termine: ['2026-09-01', '2026-09-12', '2026-09-20', '2026-11-08'],
      zeiten: { '2026-09-12': '19:00-22:00' } },
    { werk: 'haensel-gretel', haus: 'semperoper', url: 'x', termine: ['2026-09-12'], zeiten: { '2026-09-12': '15:00' } },
    { werk: 'carmen', haus: 'semperoper', url: 'x', termine: ['2026-09-13'] },
    { werk: 'tosca', haus: 'wiener-staatsoper', url: 'x', termine: ['2026-09-12'] },
];

test('werkeAmAbend: was an dem Tag an dem Haus lief, nach Beginn', () => {
    assert.deepEqual(werkeAmAbend('semperoper', '2026-09-12', { daten: ABENDE }), [
        { werk: 'haensel-gretel', zeit: '15:00' },
        { werk: 'tosca', zeit: '19:00-22:00' },
    ]);
    assert.deepEqual(werkeAmAbend('semperoper', '2026-09-13', { daten: ABENDE }), [{ werk: 'carmen', zeit: null }]);
    assert.deepEqual(werkeAmAbend('semperoper', '2026-09-14', { daten: ABENDE }), [], 'spielfreier Tag');
    assert.deepEqual(werkeAmAbend('gibt-es-nicht', '2026-09-12', { daten: ABENDE }), []);
});

test('gespielteTage: nur bis heute, der jüngste zuerst, nur dieses Haus', () => {
    assert.deepEqual(gespielteTage('semperoper', 'tosca', { heute: '2026-09-20', daten: ABENDE }),
        ['2026-09-20', '2026-09-12', '2026-09-01'], 'heute zählt mit, November noch nicht');
    assert.deepEqual(gespielteTage('wiener-staatsoper', 'tosca', { heute: '2026-09-20', daten: ABENDE }), ['2026-09-12']);
    assert.deepEqual(gespielteTage('semperoper', 'tosca', { heute: '2026-08-31', daten: ABENDE }), []);
});

test('gespielteTage: steht ein Werk doppelt am Haus, zählt jeder Tag einmal', () => {
    const doppelt = [
        { werk: 'tosca', haus: 'semperoper', url: 'a', termine: ['2026-09-01', '2026-09-05'] },
        { werk: 'tosca', haus: 'semperoper', url: 'b', termine: ['2026-09-05'] },
    ];
    assert.deepEqual(gespielteTage('semperoper', 'tosca', { heute: '2026-09-30', daten: doppelt }), ['2026-09-05', '2026-09-01']);
});

test('eine Datumsleiste ohne Uhrzeit zählt, wenn die Seite ihre Tage als Events mit Beginn führt', () => {
    // Mainfranken Theater Würzburg (17.11.2026): oben alle Vorstellungen ohne
    // Uhrzeit, im Text der Beginn nur für die gewählte, dazu jede Vorstellung
    // als schema.org-Event. Vorher blieben nur die Tage mit Uhrzeit im Text.
    const fenster = { von: '2026-11-17', bis: '2027-09-30' };
    const tage = [['2026-10-17', '19:30'], ['2026-11-22', '18:00'], ['2026-12-15', '19:30'], ['2026-12-23', '19:30'],
        ['2026-12-26', '15:00'], ['2027-01-09', '19:30'], ['2027-01-24', '15:00']];
    const seite = {
        text: 'Nabucco\nOper von Giuseppe Verdi\nPremiere am 17. Oktober 2026\nSa 17.10.\nSo 22.11.\nDi 15.12.\nMi 23.12.\nSa 26.12.\nSa 9.1.\nSo 24.1.\n'
            + '22. November 2026\nNabucco\nTheaterfabrik Blaue Halle | 18:00 - 20:30\n17:20 Einführung',
        zusatz: '',
        ereignisse: tage.map(([t, z]) => ({ start: `${t}T${z}:00` })),
    };
    const erg = seitenTermine(seite, fenster);
    assert.deepEqual(erg.termine, ['2026-11-22', '2026-12-15', '2026-12-23', '2026-12-26', '2027-01-09', '2027-01-24']);
    assert.equal(erg.zeiten['2026-12-26'], '15:00');
    assert.equal(erg.zeiten['2026-11-22'], '18:00-20:30');

    // Ein Event, dessen Tag nicht im Text steht, kommt nicht dazu – etwa eine
    // andere Produktion in den strukturierten Daten der Seite.
    const fremd = { ...seite, ereignisse: [...seite.ereignisse, { start: '2027-03-05T19:30:00' }] };
    assert.ok(!seitenTermine(fremd, fenster).termine.includes('2027-03-05'));
    // Ohne Events bleibt es bei den Tagen mit Uhrzeit.
    assert.deepEqual(seitenTermine({ ...seite, ereignisse: [] }, fenster).termine, ['2026-11-22']);
});

// ── Zeiträume und Orte für "In der Nähe" (seit 1.12.2026) ──────────────

import { zeitraumGrenzen, gemerkterZeitraum, orteImKatalog, ortFinden } from '../../src/data/spielplanAbfrage.js';

test('Heute, Morgen und feste Tageszahlen', () => {
    assert.deepEqual(zeitraumGrenzen('heute', '2026-12-01'), { von: '2026-12-01', bis: '2026-12-01' });
    assert.deepEqual(zeitraumGrenzen('morgen', '2026-12-31'), { von: '2027-01-01', bis: '2027-01-01' });
    assert.deepEqual(zeitraumGrenzen('7', '2026-12-01'), { von: '2026-12-01', bis: '2026-12-07' });
    assert.deepEqual(zeitraumGrenzen('alle', '2026-12-01'), { von: '2026-12-01', bis: null });
});

test('das Wochenende ist Freitag bis Sonntag, ab Freitag nur noch der Rest', () => {
    // 1.12.2026 ist ein Dienstag.
    assert.deepEqual(zeitraumGrenzen('wochenende', '2026-12-01'), { von: '2026-12-04', bis: '2026-12-06' });
    assert.deepEqual(zeitraumGrenzen('wochenende', '2026-12-04'), { von: '2026-12-04', bis: '2026-12-06' });
    assert.deepEqual(zeitraumGrenzen('wochenende', '2026-12-05'), { von: '2026-12-05', bis: '2026-12-06' });
    assert.deepEqual(zeitraumGrenzen('wochenende', '2026-12-06'), { von: '2026-12-06', bis: '2026-12-06' });
    assert.deepEqual(zeitraumGrenzen('wochenende', '2026-12-07'), { von: '2026-12-11', bis: '2026-12-13' });
});

test('ein früher gemerkter Zeitraum in Tagen gilt weiter', () => {
    assert.equal(gemerkterZeitraum({ tage: 7 }), '7');
    assert.equal(gemerkterZeitraum({ tage: null }), 'alle');
    assert.equal(gemerkterZeitraum({ tage: 90 }), '90');
    assert.equal(gemerkterZeitraum({}), '30');
    assert.equal(gemerkterZeitraum({ zeitraum: 'wochenende', tage: 7 }), 'wochenende');
    assert.equal(gemerkterZeitraum({ zeitraum: 'quatsch' }), '30');
});

test('Orte: je Stadt einmal, in der Mitte ihrer Häuser', () => {
    const orte = orteImKatalog([
        { city: 'Berlin', lat: 52.5, lon: 13.3 },
        { city: 'Berlin', lat: 52.52, lon: 13.4 },
        { city: 'Augsburg', lat: 48.37, lon: 10.9 },
        { city: 'Nirgendwo' },
    ]);
    assert.deepEqual(orte.map(o => o.name), ['Augsburg', 'Berlin']);
    assert.ok(Math.abs(orte[1].lat - 52.51) < 1e-9 && Math.abs(orte[1].lon - 13.35) < 1e-9);
});

test('eine Stadt finden: ohne Rücksicht auf Umlaute, ein eindeutiger Anfang reicht', () => {
    const orte = [{ name: 'München' }, { name: 'Mainz' }, { name: 'Leipzig' }, { name: 'Zürich' }];
    assert.equal(ortFinden('münchen', orte)?.name, 'München');
    assert.equal(ortFinden('Muenchen', orte)?.name, 'München');
    assert.equal(ortFinden('zurich', orte)?.name, 'Zürich');
    assert.equal(ortFinden(' leip ', orte)?.name, 'Leipzig');
    assert.equal(ortFinden('M', orte), null, 'mehrdeutig');
    assert.equal(ortFinden('Paris', orte), null);
    assert.equal(ortFinden('', orte), null);
});

test('jede Stadt im Katalog findet sich unter ihrem Namen wieder', () => {
    const orte = orteImKatalog();
    assert.ok(orte.length > 50);
    for (const o of orte) assert.equal(ortFinden(o.name, orte), o, o.name);
});

test('eine Spielstätte, die wie ein Werk heißt, macht keine Vorstellung (Bayerische Staatsoper, Rheingold bar-bistro)', async () => {
    const { werkeImEintrag } = await import('../werkzeug/spielplaene-lesen.mjs');
    const s = 'https://www.staatsoper.de/';
    const karte = (ort, titel) => `3\nDonnerstag\n09.30 Uhr | ${ort}\n${titel}\nEXTRA`;
    const tagesbar = karte('Rheingold bar-bistro', 'APOLLON TAGESBAR POP-UP');
    assert.deepEqual(werkeImEintrag({ text: tagesbar, href: `${s}stuecke/apollon-tagesbar-pop-up/2026-12-03-0930-16500`, block: tagesbar }), []);
    // Die Oper selbst bleibt.
    const oper = karte('Nationaltheater', 'Das Rheingold\nRichard Wagner');
    assert.deepEqual(werkeImEintrag({ text: oper, href: `${s}stuecke/das-rheingold/2027-07-17-1900-16349`, block: oper }), ['ring-rheingold']);
});
