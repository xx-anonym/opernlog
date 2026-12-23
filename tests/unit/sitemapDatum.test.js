// Das Änderungsdatum in der sitemap.xml (seit 23.12.2026): je Seite der Tag,
// an dem sich ihr Inhalt zuletzt geändert hat. Vorher trugen alle Seiten den
// Stand des Spielplans – für Google wertlos, weil es nie stimmte.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { seitenErzeugen, seitenSchreiben, inhaltsKern, tageAus } from '../werkzeug/seiten-erzeugen.mjs';

const WERKE = [{ id: 'tosca', title: 'Tosca', composer: 'Giacomo Puccini' }, { id: 'norma', title: 'Norma', composer: 'Vincenzo Bellini' }];
const HAEUSER = [{ id: 'haus-a', name: 'Oper A', city: 'Astadt', state: 'Hessen' }, { id: 'haus-b', name: 'Oper B', city: 'Bstadt', state: 'Hessen' }];
const PLAN = [
    { werk: 'tosca', haus: 'haus-a', url: 'https://a.example/tosca', termine: ['2027-02-01', '2027-02-05'] },
    { werk: 'norma', haus: 'haus-b', url: 'https://b.example/norma', termine: ['2027-03-01'] },
];
const BESETZUNG = new Map([['haus-a', { 'tosca|2027-02-01': { dirigent: 'Anna Muster' }, 'tosca|2027-02-05': { dirigent: 'Anna Muster' } }]]);

const erzeugen = (mehr = {}) => seitenErzeugen({
    werke: WERKE, haeuser: HAEUSER, komponisten: [], plan: PLAN, besetzung: BESETZUNG,
    stand: '2027-01-04', texte: new Map(), heute: '2027-01-04', ...mehr,
});

function mitOrdner(fn) {
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'sitemap-'));
    try {
        fn({
            schreiben: (mehr) => seitenSchreiben(erzeugen(mehr), ordner),
            tag: (pfad) => tageAus(fs.readFileSync(path.join(ordner, 'sitemap.xml'), 'utf8')).get(`https://opernlog.de/${pfad}`),
            lies: (pfad) => fs.readFileSync(path.join(ordner, pfad), 'utf8'),
        });
    } finally { fs.rmSync(ordner, { recursive: true, force: true }); }
}

test('neue Seiten bekommen den Tag des Laufs, die Startseite kein Datum', () => mitOrdner(({ schreiben, tag, lies }) => {
    schreiben();
    for (const p of ['oper/tosca/', 'haus/haus-a/', 'person/anna-muster/', 'oper/']) assert.equal(tag(p), '2027-01-04', p);
    assert.match(lies('sitemap.xml'), /<loc>https:\/\/opernlog\.de\/<\/loc>\s*<\/url>/);
    assert.equal(tag(''), undefined);
}));

test('ohne Änderung bleibt der Tag, auch wenn der Stand des Spielplans weiterrückt', () => mitOrdner(({ schreiben, tag, lies }) => {
    schreiben();
    schreiben({ heute: '2027-01-18', stand: '2027-01-15' });
    // Die Seite selbst nennt den neuen Stand …
    assert.match(lies('oper/tosca/index.html'), /Stand des Spielplans: 15\. Januar 2027/);
    assert.match(lies('haus/haus-a/index.html'), /Stand: 15\. Januar 2027/);
    // … als Änderung zählt das nicht.
    for (const p of ['oper/tosca/', 'haus/haus-a/', 'person/anna-muster/', 'oper/']) assert.equal(tag(p), '2027-01-04', p);
}));

test('nur die Seiten mit geändertem Inhalt bekommen den neuen Tag', () => mitOrdner(({ schreiben, tag }) => {
    schreiben();
    const plan = [{ ...PLAN[0], termine: [...PLAN[0].termine, '2027-04-01'] }, PLAN[1]];
    schreiben({ heute: '2027-01-18', plan });
    for (const p of ['oper/tosca/', 'haus/haus-a/']) assert.equal(tag(p), '2027-01-18', p);
    for (const p of ['oper/norma/', 'haus/haus-b/', 'person/anna-muster/', 'oper/', 'haus/']) assert.equal(tag(p), '2027-01-04', p);
    // Und danach bleibt jeder Tag, wie er ist.
    schreiben({ heute: '2027-01-25', plan });
    assert.equal(tag('oper/tosca/'), '2027-01-18');
    assert.equal(tag('oper/norma/'), '2027-01-04');
}));

test('eine andere Besetzung ändert Werk, Haus und die neue Person', () => mitOrdner(({ schreiben, tag }) => {
    schreiben();
    const besetzung = new Map([['haus-a', { 'tosca|2027-02-01': { dirigent: 'Anna Muster' }, 'tosca|2027-02-05': { dirigent: 'Berta Beispiel' } }]]);
    schreiben({ heute: '2027-01-18', besetzung });
    for (const p of ['oper/tosca/', 'haus/haus-a/', 'person/anna-muster/', 'person/berta-beispiel/', 'person/']) assert.equal(tag(p), '2027-01-18', p);
    for (const p of ['oper/norma/', 'haus/haus-b/']) assert.equal(tag(p), '2027-01-04', p);
}));

test('fehlt die Seite oder ihr Datum, gilt der Tag des Laufs', () => mitOrdner(({ schreiben, tag }) => {
    schreiben({ werke: [WERKE[0]] });
    assert.equal(tag('oper/norma/'), undefined);
    schreiben({ heute: '2027-01-18' });
    assert.equal(tag('oper/norma/'), '2027-01-18');
}));

test('der Rahmen der Seite zählt nicht als Inhalt, Text, Titel und Strukturdaten schon', () => {
    const html = erzeugen().seiten.get('oper/tosca/index.html');
    const kern = inhaltsKern(html);
    assert.ok(kern.includes('<h1>Tosca</h1>') && kern.includes('2027-02-05') && kern.includes('"@type":"Event"') && kern.includes('<title>'));
    const anders = (von, nach) => { assert.ok(html.includes(von), von); return inhaltsKern(html.replace(von, nach)); };
    assert.equal(anders('/seiten/stil.css', '/seiten/neu.css'), kern);
    assert.equal(anders('OpernLog ist dein Operntagebuch', 'Anderer Satz'), kern);
    assert.equal(anders('<footer class="fuss">', '<footer class="neu">'), kern);
    assert.notEqual(anders('<h1>Tosca</h1>', '<h1>Tosca!</h1>'), kern);
    assert.notEqual(anders('<title>Tosca', '<title>Oper Tosca'), kern);
    assert.notEqual(anders('"@type":"Event"', '"@type":"MusicEvent"'), kern);
    assert.notEqual(anders('https://a.example/tosca" rel', 'https://a.example/neu" rel'), kern);
});
