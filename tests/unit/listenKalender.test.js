// Alle kommenden Abende einer Liste in einer Kalenderdatei
// (src/listenKalender.js, kalenderSammlung in src/kalender.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { kalenderEintrag, kalenderSammlung } from '../../src/kalender.js';
import { listenTermine, listenKalender, listenDateiname } from '../../src/listenKalender.js';
import { listenAbende } from '../../src/data/abendListe.js';

const JETZT = new Date(Date.UTC(2026, 11, 15, 12, 0, 0));
const HEUTE = '2026-12-15';

const zeilen = ics => ics.replace(/\r\n /g, '').split('\r\n');
const alle = (ics, name) => zeilen(ics).filter(z => z.startsWith(name)).map(z => z.slice(name.length));

const SPIELPLAN = [
    { werk: 'carmen', haus: 'komische-oper-berlin', url: 'https://komische-oper-berlin.de/carmen', termine: ['2027-01-10'], zeiten: { '2027-01-10': '19:30-22:15' } },
    { werk: 'tosca', haus: 'wiener-staatsoper', url: 'https://wiener-staatsoper.at/tosca', termine: ['2027-02-01'], zeiten: {} },
];
const ITEMS = [
    'tosca|semperoper|2026-05-01',            // vorbei
    'tosca|wiener-staatsoper|2027-02-01',     // ohne Uhrzeit im Spielplan
    'carmen|komische-oper-berlin|2027-01-10', // mit Uhrzeit
    'salome|oper-leipzig|2026-12-15',         // heute, nicht im Spielplan, aber vorgemerkt
];
const abende = () => listenAbende(ITEMS, { heute: HEUTE });
const PLAENE = [{ id: 'p1', operaId: 'salome', houseId: 'oper-leipzig', datum: '2026-12-15', zeit: '18:00' }];
const hausAngaben = (h, w, d) => (h === 'komische-oper-berlin' && w === 'carmen' && d === '2027-01-10'
    ? { regie: 'Barrie Kosky', dirigent: 'James Gaffigan', besetzung: [{ rolle: 'Carmen', name: 'Nadine Weissmann' }] } : null);

test('Termine: nur kommende, nach Datum; Uhrzeit aus dem Spielplan, sonst aus dem Vormerken', () => {
    const t = listenTermine(abende(), { spielplan: SPIELPLAN, plaene: PLAENE, heute: HEUTE, hausAngaben });
    assert.deepEqual(t.map(x => [x.werk.id, x.haus.id, x.datum, x.zeit, x.url]), [
        ['salome', 'oper-leipzig', '2026-12-15', '18:00', ''],
        ['carmen', 'komische-oper-berlin', '2027-01-10', '19:30-22:15', 'https://komische-oper-berlin.de/carmen'],
        ['tosca', 'wiener-staatsoper', '2027-02-01', null, 'https://wiener-staatsoper.at/tosca'],
    ]);
    assert.equal(t[1].besetzung.regie, 'Barrie Kosky');
    assert.equal(t[0].besetzung, null);
});

test('eine Datei mit allen Abenden: Name, je eine Zeitzone, dieselben UIDs wie die einzelnen Dateien', () => {
    const ics = listenKalender({ name: 'Kosky, 2026' }, abende(), { spielplan: SPIELPLAN, plaene: PLAENE, heute: HEUTE, hausAngaben, jetzt: JETZT });
    assert.equal(alle(ics, 'BEGIN:VCALENDAR').length, 1);
    assert.equal(alle(ics, 'BEGIN:VEVENT').length, 3);
    assert.deepEqual(alle(ics, 'X-WR-CALNAME:'), ['Kosky\\, 2026']);
    // Leipzig und Berlin teilen sich eine Zeitzone; Wien ist ganztägig, braucht keine.
    assert.deepEqual(alle(ics, 'TZID:'), ['Europe/Berlin']);
    assert.deepEqual(alle(ics, 'UID:'), [
        'salome-oper-leipzig-2026-12-15@opernlog.vercel.app',
        'carmen-komische-oper-berlin-2027-01-10@opernlog.vercel.app',
        'tosca-wiener-staatsoper-2027-02-01@opernlog.vercel.app',
    ]);
    assert.deepEqual(alle(ics, 'DTSTART;TZID=Europe/Berlin:'), ['20261215T180000', '20270110T193000']);
    assert.deepEqual(alle(ics, 'DTSTART;VALUE=DATE:'), ['20270201']);
    assert.match(alle(ics, 'DESCRIPTION:')[1], /Regie: Barrie Kosky/);
    assert.ok(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
    // Kein Zeilenumbruch ohne CR, keine Zeile über 75 Byte.
    assert.doesNotMatch(ics, /[^\r]\n/);
    for (const z of ics.split('\r\n')) assert.ok(new TextEncoder().encode(z).length <= 75, z);
});

test('ein Abend in der Sammlung steht genau so da wie in seiner eigenen Datei', () => {
    const termin = { werk: { id: 'tosca', title: 'Tosca', composer: 'Giacomo Puccini' },
        haus: { id: 'semperoper', name: 'Semperoper', city: 'Dresden', state: 'Sachsen', lat: 51.05, lon: 13.73 },
        datum: '2027-03-01', zeit: '19:00', url: 'https://semperoper.de', jetzt: JETZT };
    const vevent = ics => ics.slice(ics.indexOf('BEGIN:VEVENT'), ics.indexOf('END:VEVENT'));
    assert.equal(vevent(kalenderSammlung([termin], { jetzt: JETZT })), vevent(kalenderEintrag(termin)));
});

test('kommt kein Abend mehr, gibt es keine Datei', () => {
    assert.equal(listenKalender({ name: 'Vorbei' }, abende(), { spielplan: SPIELPLAN, heute: '2027-03-01' }), null);
    assert.equal(listenKalender({ name: 'Leer' }, [], { heute: HEUTE }), null);
});

test('Dateiname nach der Liste, ohne Umlaute und Zeichen', () => {
    assert.equal(listenDateiname({ name: 'Kosky 2026' }), 'opernlog-kosky-2026.ics');
    assert.equal(listenDateiname({ name: 'Größte Bühnen: Zürich & Köln!' }), 'opernlog-groesste-buehnen-zuerich-koeln.ics');
    assert.equal(listenDateiname({ name: 'Pelléas' }), 'opernlog-pelleas.ics');
    assert.equal(listenDateiname({ name: '★★★' }), 'opernlog-liste.ics');
    assert.equal(listenDateiname({}), 'opernlog-liste.ics');
    assert.ok(listenDateiname({ name: 'x'.repeat(200) }).length <= 'opernlog-.ics'.length + 60);
});
