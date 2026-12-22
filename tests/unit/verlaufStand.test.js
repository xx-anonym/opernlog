// Was eine Seite sich je Eintrag im Verlauf merkt (verlaufStand in
// src/components/ZurueckLink.js): nach Zurück wieder da, bei einem neuen
// Besuch derselben Seite nicht.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { verlaufStandAnlegen } from '../../src/components/ZurueckLink.js';

function umgebung() {
    const daten = new Map();
    return {
        history: { state: { opernlogTiefe: 0 } },
        location: { hash: '#/diary' },
        sessionStorage: { getItem: k => daten.get(k) ?? null, setItem: (k, v) => daten.set(k, String(v)), removeItem: k => daten.delete(k) },
        daten,
        auf(tiefe, hash) { this.history.state = tiefe === null ? null : { opernlogTiefe: tiefe }; this.location.hash = hash; },
    };
}

test('zurück auf dem Eintrag ist der Stand wieder da, auch nach einem Neuladen', () => {
    const u = umgebung();
    const s = verlaufStandAnlegen(u);
    s.merken('suche', 'tosca');
    u.auf(1, '#/visit/1');
    assert.equal(s.lesen('suche', ''), '');
    u.auf(0, '#/diary');
    assert.equal(s.lesen('suche', ''), 'tosca');
    assert.equal(verlaufStandAnlegen(u).lesen('suche', ''), 'tosca', 'nach dem Neuladen weg');
});

test('dieselbe Seite als neuer Eintrag beginnt frisch, der alte Eintrag bleibt', () => {
    const u = umgebung();
    const s = verlaufStandAnlegen(u);
    s.merken('position', 800);
    s.neu(1);
    u.auf(1, '#/diary');
    assert.equal(s.lesen('position', 0), 0);
    s.merken('position', 300);
    // Zurück auf 0 und von dort wieder neu auf 1.
    u.auf(0, '#/diary');
    assert.equal(s.lesen('position', 0), 800);
    s.neu(1);
    u.auf(1, '#/diary');
    assert.equal(s.lesen('position', 0), 0);
});

test('beim Verlassen wird für den alten Eintrag gemerkt', () => {
    const u = umgebung();
    const s = verlaufStandAnlegen(u);
    const alt = s.hier();
    u.auf(1, '#/opera/tosca');
    s.merken('position', 420, alt);
    assert.equal(s.lesen('position', 0), 0);
    u.auf(0, '#/diary');
    assert.equal(s.lesen('position', 0), 420);
});

test('passt die Adresse nicht zum Eintrag, gilt der Stand nicht', () => {
    const u = umgebung();
    const s = verlaufStandAnlegen(u);
    s.merken('suche', 'tosca');
    u.auf(0, '#/personen');
    assert.equal(s.lesen('suche', ''), '');
});

test('höchstens fünfzig Einträge, und Abmelden vergisst alles', () => {
    const u = umgebung();
    const s = verlaufStandAnlegen(u);
    for (let i = 0; i < 80; i++) { u.auf(i, '#/diary'); s.merken('position', i); }
    assert.equal(Object.keys(JSON.parse(u.daten.get('opernlog:verlauf'))).length, 50);
    assert.equal(s.lesen('position', 0), 79);
    s.vergessen();
    assert.equal(s.lesen('position', 0), 0);
    assert.equal(u.daten.size, 0);
});

test('ohne Tiefe oder mit gesperrtem Speicher geht nichts kaputt', () => {
    const u = umgebung();
    u.auf(null, '#/auth');
    const s = verlaufStandAnlegen(u);
    s.merken('suche', 'x');
    assert.equal(s.lesen('suche', ''), '');

    const gesperrt = { history: { state: { opernlogTiefe: 0 } }, location: { hash: '' }, get sessionStorage() { throw new Error('gesperrt'); } };
    const g = verlaufStandAnlegen(gesperrt);
    g.merken('suche', 'x');
    assert.equal(g.lesen('suche', ''), 'x');
    g.vergessen();
    assert.equal(g.lesen('suche', ''), '');
});
