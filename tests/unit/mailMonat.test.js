// Die Monatsmail (seit 4.12.2026): was hineinkommt und wie es aussieht.
// supabase/functions/mail-senden/monat.js rechnet ohne Deno; die Edge
// Function holt nur die Dateien und schickt.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
    monatsInhalt, monatsHtml, monatsText, monatsVorschau, monatsLink, lockererSchluessel as mailSchluessel,
    tageText, tagUndWochentag, meistbesuchtes, alsKurz as mailAlsKurz, NAEHE_KM,
} from '../../supabase/functions/mail-senden/monat.js';
import { felderFuer, einsetzen, abbestellLink } from '../../supabase/functions/mail-senden/felder.js';
import { VORLAGEN } from '../../supabase/functions/mail-senden/vorlage.js';
import { lockererSchluessel } from '../../src/data/personenIndex.js';
import { alsKurz } from '../../src/data/folgen.js';
import { distanceKm } from '../../src/data/operaHouses.js';

// Drei Häuser: Leipzig, Halle (gut 30 km) und Zürich (weit weg).
const HAEUSER = {
    'oper-leipzig': { name: 'Oper Leipzig', stadt: 'Leipzig', lat: 51.34, lon: 12.38 },
    'oper-halle': { name: 'Oper Halle', stadt: 'Halle', lat: 51.48, lon: 11.97 },
    'opernhaus-zuerich': { name: 'Opernhaus Zürich', stadt: 'Zürich', lat: 47.36, lon: 8.55 },
};
const WERKE = { tosca: 'Tosca', carmen: 'Carmen', aida: 'Aida' };

const PERSONEN = {
    personen: [
        { id: 'anna-netrebko', name: 'Anna Netrebko', abende: [
            ['2026-12-05', 'tosca', 'oper-halle', 'Floria Tosca'],
            ['2026-12-09', 'tosca', 'oper-halle', 'Floria Tosca'],
            ['2026-12-20', 'aida', 'opernhaus-zuerich', 'Aida'],
            ['2027-01-03', 'tosca', 'oper-halle', 'Floria Tosca'],
        ] },
        { id: 'nur-zuerich', name: 'Nur Zürich', abende: [['2026-12-10', 'carmen', 'opernhaus-zuerich', 'Carmen']] },
        { id: 'nicht-gefolgt', name: 'Nicht Gefolgt', abende: [['2026-12-04', 'carmen', 'oper-leipzig', 'Carmen']] },
    ],
};
const SPIELPLAN = {
    eintraege: [
        { werk: 'carmen', titel: 'Carmen', haus: 'oper-leipzig', termine: ['2026-12-12', '2026-12-03', '2027-01-08'] },
        { werk: 'tosca', titel: 'Tosca', haus: 'oper-leipzig', termine: ['2026-12-20'] },
        { werk: 'aida', titel: 'Aida', haus: 'oper-halle', termine: ['2026-12-01'] },
        { werk: 'ganz-neu', titel: 'Ganz Neu', haus: 'oper-leipzig', termine: ['2026-11-30'] },
    ],
};
const daten = (zusatz = {}) => ({
    adresse: 'a@example.org', name: 'Mimi', monat: '2026-12', stammhaus: null,
    besuche: [{ haus: 'oper-leipzig', abende: 3 }, { haus: 'opernhaus-zuerich', abende: 1 }],
    gefolgt: [{ schluessel: 'anna netrebko', name: 'Anna Netrebko' }, { schluessel: 'nur zurich', name: 'Nur Zürich' }],
    gesehen: ['carmen'],
    token: '3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d',
    ...zusatz,
});
const rechne = (d = daten(), heute = '2026-12-01') =>
    monatsInhalt({ daten: d, personen: PERSONEN, spielplan: SPIELPLAN, haeuser: HAEUSER, werke: WERKE, komponisten: { tosca: 'Giacomo Puccini' }, heute });

test('Personen: nur wem man folgt, nur in der Nähe, nur dieser Monat', () => {
    const inhalt = rechne();
    assert.deepEqual(inhalt.personen.map(p => p.name), ['Anna Netrebko']);
    const [a] = inhalt.personen[0].auftritte;
    // Halle liegt gut 30 km von Leipzig, dem meistbesuchten Haus; Zürich
    // war nur ein Abend und zählt nicht; Januar ist nicht dieser Monat.
    assert.equal(inhalt.personen[0].auftritte.length, 1);
    assert.deepEqual(a.termine, ['2026-12-05', '2026-12-09']);
    assert.equal(a.werkTitel, 'Tosca');
    assert.equal(a.komponist, 'Giacomo Puccini');
    assert.equal(a.als, 'als Floria Tosca');
    assert.equal(a.hausName, 'Oper Halle');
});

test('Nähe: zwei Abende an einem Haus machen es zum Mittelpunkt, einer nicht', () => {
    const zweimal = rechne(daten({ besuche: [{ haus: 'oper-leipzig', abende: 3 }, { haus: 'opernhaus-zuerich', abende: 2 }] }));
    assert.deepEqual(zweimal.personen.map(p => p.name), ['Anna Netrebko', 'Nur Zürich']);
    assert.ok(zweimal.personen[0].auftritte.some(a => a.haus === 'opernhaus-zuerich'));
    assert.equal(NAEHE_KM, 100);
});

test('Stammhaus: das gewählte, sonst das meistbesuchte; noch nicht gesehen, was weder geloggt noch markiert ist', () => {
    const inhalt = rechne();
    assert.deepEqual(inhalt.stammhaus, { id: 'oper-leipzig', name: 'Oper Leipzig', stadt: 'Leipzig', gewaehlt: false });
    // Nach dem ersten Termin, November und Januar fallen weg.
    assert.deepEqual(inhalt.produktionen.map(p => [p.werk, p.termine, p.neu]), [
        ['carmen', ['2026-12-03', '2026-12-12'], false],
        ['tosca', ['2026-12-20'], true],
    ]);

    const gewaehlt = rechne(daten({ stammhaus: 'oper-halle' }));
    assert.deepEqual(gewaehlt.stammhaus, { id: 'oper-halle', name: 'Oper Halle', stadt: 'Halle', gewaehlt: true });
    assert.deepEqual(gewaehlt.produktionen.map(p => p.werk), ['aida']);

    // Ein Stammhaus, das es nicht gibt, gilt nicht.
    assert.equal(rechne(daten({ stammhaus: 'gibt-es-nicht' })).stammhaus.id, 'oper-leipzig');
});

test('was schon vorbei ist, steht nicht drin', () => {
    const inhalt = rechne(daten(), '2026-12-04');
    assert.deepEqual(inhalt.produktionen.map(p => p.termine), [['2026-12-12'], ['2026-12-20']]);
    assert.deepEqual(inhalt.personen[0].auftritte[0].termine, ['2026-12-05', '2026-12-09']);
});

test('ohne Inhalt keine Mail', () => {
    // Keine Besuche, kein Stammhaus: weder Nähe noch Spielplan.
    assert.equal(rechne(daten({ besuche: [], stammhaus: null })), null);
    // Ein Monat ohne Termine.
    assert.equal(rechne(daten({ monat: '2027-03' }), '2027-03-01'), null);
});

test('das meistbesuchte Haus wie topHouse(): die meisten Abende, bei Gleichstand der Name', () => {
    assert.equal(meistbesuchtes([{ haus: 'opernhaus-zuerich', abende: 2 }, { haus: 'oper-leipzig', abende: 2 }], HAEUSER), 'oper-leipzig');
    assert.equal(meistbesuchtes([{ haus: 'unbekannt', abende: 9 }, { haus: 'oper-halle', abende: 1 }], HAEUSER), 'oper-halle');
    assert.equal(meistbesuchtes([], HAEUSER), null);
});

test('Namen vergleicht die Mail wie die App (lockererSchluessel), auch für alle Personen in personen.json', () => {
    const datei = JSON.parse(fs.readFileSync(new URL('../../person/personen.json', import.meta.url), 'utf8'));
    for (const name of [...datei.personen.map(p => p.name), 'Ève-Maud  Hubeaux', 'Günther Groißböck', ' Anna Netrebko ']) {
        assert.equal(mailSchluessel(name), lockererSchluessel(name), name);
    }
    for (const als of ['Floria Tosca', 'Dirigat', 'Regie', 'Dirigat, Regie', '', 'Mimì, Musetta']) assert.equal(mailAlsKurz(als), alsKurz(als));
});

test('Entfernung wie in der App', async () => {
    const { entfernungKm } = await import('../../supabase/functions/mail-senden/monat.js');
    const a = HAEUSER['oper-leipzig'];
    const b = HAEUSER['oper-halle'];
    assert.ok(Math.abs(entfernungKm([a.lat, a.lon], [b.lat, b.lon]) - distanceKm(a.lat, a.lon, b.lat, b.lon)) < 0.5);
});

test('Termine als Text und Kalenderblatt', () => {
    assert.equal(tageText(['2026-12-05', '2026-12-09', '2026-12-14']), '5., 9. und 14.');
    assert.equal(tageText(['2026-12-05']), '5.');
    assert.deepEqual(tagUndWochentag('2026-12-05'), { tag: 5, wochentag: 'Sa' });
    assert.deepEqual(tagUndWochentag('2027-01-01'), { tag: 1, wochentag: 'Fr' });
});

test('die Mail: jeder Wert maskiert, alle Platzhalter gefüllt, Abbestellen ohne Anmeldung', () => {
    const boese = '<img src=x onerror=alert(1)>';
    const d = daten({ name: boese, gefolgt: [{ schluessel: 'anna netrebko', name: `Anna ${boese}` }] });
    const inhalt = monatsInhalt({
        daten: d, personen: PERSONEN, haeuser: HAEUSER, werke: { tosca: `Tosca ${boese}` }, heute: '2026-12-01',
        spielplan: { eintraege: [...SPIELPLAN.eintraege, { werk: 'x', titel: boese, haus: 'oper-leipzig', termine: ['2026-12-24'] }] },
    });
    const felder = felderFuer('monat', { ...d, inhalt });
    const v = VORLAGEN.monat;
    for (const teil of [v.betreff, v.text, v.html, v.vorschau || '']) {
        for (const [, k] of teil.matchAll(/%%([A-Z_]+)%%/g)) assert.ok(k in felder, `%%${k}%% hat keinen Wert`);
    }
    const html = einsetzen(v.html, felder, { html: true });
    assert.ok(!html.includes('<img src=x'), 'Markup aus Namen oder Titeln');
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(!/%%[A-Z_]+%%/.test(html));
    assert.match(html, /href="https:\/\/opernlog\.de\/#\/abbestellen\?t=3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d"/);
    assert.match(html, /href="https:\/\/opernlog\.de\/person\/anna-netrebko\/"/);
    // Keine Bilder außer dem Logo im Kopf (Jonas: ohne Bilder).
    assert.deepEqual([...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map(m => m[1]), ['https://opernlog.de/icons/icon-any-192.png']);
    const text = einsetzen(v.text, felder);
    assert.match(text, /^Monatsmail abbestellen \(ein Klick, ohne Anmeldung\): https:\/\/opernlog\.de\/#\/abbestellen\?t=/m);
    assert.equal(einsetzen(v.betreff, felder), 'Dein Opernmonat Dezember');
    // Der Knopf meldet nicht an: kein Einmal-Code im Link.
    assert.equal(felder.LINK, 'https://opernlog.de/#/');
    assert.equal(felderFuer('monat', { ...d, inhalt }, { code: 'abcdefgh12345' }).LINK, 'https://opernlog.de/#/');
});

test('_HTML-Felder kommen nur aus felderFuer und nur bei der Monatsmail', () => {
    assert.equal(einsetzen('%%A_HTML%%|%%A%%', { A_HTML: '<b>x</b>', A: '<b>x</b>' }, { html: true }), '<b>x</b>|&lt;b&gt;x&lt;/b&gt;');
    assert.equal(einsetzen('%%A_HTML%%', { A_HTML: '<b>' }), '<b>');
    for (const art of ['anfrage', 'erinnerung']) {
        assert.ok(!Object.keys(felderFuer(art, { name: '<b>' })).some(k => k.endsWith('_HTML')), art);
    }
    const saison = felderFuer('saison', { name: 'X', saison: '2025/26', abende: 1, haeuser: 1, werke: 1, erstmals: 0, abend: {}, haus: {} });
    assert.ok(!Object.keys(saison).some(k => k.endsWith('_HTML')));
});

test('Abbestell-Link nur mit echter Kennung, sonst zu den Einstellungen', () => {
    assert.equal(abbestellLink('3F1C9A52-7D4E-4B8A-9C1D-2E5F6A7B8C9D'), 'https://opernlog.de/#/abbestellen?t=3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d');
    assert.equal(abbestellLink('"><script>'), 'https://opernlog.de/#/einstellungen');
    assert.equal(abbestellLink(null), 'https://opernlog.de/#/einstellungen');
});

test('Knopf, Vorschauzeile und Klartext', () => {
    const inhalt = rechne();
    // Startseite, nicht #/personen: die Mail handelt auch vom Stammhaus.
    assert.equal(monatsLink(inhalt), 'https://opernlog.de/#/');
    assert.equal(monatsVorschau(inhalt), 'Anna Netrebko: Tosca am 5. Dezember in Halle.');
    const ohnePersonen = rechne(daten({ gefolgt: [] }));
    assert.equal(monatsVorschau(ohnePersonen), 'Im Dezember am Stammhaus: Carmen und Tosca.');
    const text = monatsText(inhalt);
    assert.match(text, /^Anna Netrebko$/m);
    assert.match(text, /^ {2}Oper Halle · 5\. und 9\. Dezember$/m);
    assert.match(text, /^ {2}Tosca \(Giacomo Puccini\) – 20\. – noch nicht gesehen$/m);
    // Ohne Personen beginnt die Mail mit dem Stammhaus, ohne Lücke davor.
    assert.ok(!monatsHtml(ohnePersonen).includes('Auf der Bühne in deiner Nähe'));
    assert.match(monatsHtml(ohnePersonen), /Noch nicht gesehen/);
});

test('die Kopfzeile zum Abbestellen (List-Unsubscribe) nur mit sauberem Link', async () => {
    const { nachrichtBauen } = await import('../../supabase/functions/mail-senden/nachricht.js');
    const grund = { von: 'noreply@opernlog.de', an: 'a@example.org', betreff: 'B', text: 't', html: '<p>h</p>', id: 'x@opernlog.de', grenze: 'g' };
    const mit = nachrichtBauen({ ...grund, abbestellen: abbestellLink('3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d') });
    assert.match(mit, /\r\nList-Unsubscribe: <https:\/\/opernlog\.de\/#\/abbestellen\?t=3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d>\r\n/);
    assert.ok(!nachrichtBauen(grund).includes('List-Unsubscribe'));
    assert.throws(() => nachrichtBauen({ ...grund, abbestellen: 'https://opernlog.de/x>\r\nBcc: b@example.org' }));
});
