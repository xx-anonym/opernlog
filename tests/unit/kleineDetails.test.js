// Kleine Details vom 24.12.2026: der angefangene Eintrag (src/entwurf.js),
// Haus und Stadt ohne Dopplung (src/data/hausOrt.js), runde Abende und "Zum
// 3. Mal" (src/data/abendRang.js), "Heute Abend" (src/data/geplant.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { ENTWUERFE, entwurfFinden, entwurfMerken, entwurfVergessen, lohntSich } from '../../src/entwurf.js';
import { hausMitStadt, stadtDazu } from '../../src/data/hausOrt.js';
import { istRunderAbend, rundeAbende, wievieltesMal } from '../../src/data/abendRang.js';
import { baldText } from '../../src/data/geplant.js';
import { operaHouses } from '../../src/data/operaHouses.js';

const speicher = () => {
    const m = new Map();
    return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};
const TAG = 24 * 60 * 60 * 1000;
const entwurf = (id, felder = {}, mehr = {}) => ({
    id, nutzer: 'ich', edit: null,
    felder: { haus: 'semperoper', werk: 'tosca', datum: '2026-12-20', review: 'Wucht', sterne: 0, ...felder }, ...mehr,
});

test('Entwurf: bleibt liegen und kommt bei #/log zurück, der jüngste zuerst', () => {
    const s = speicher();
    entwurfMerken(entwurf('a'), { speicher: s, jetzt: 1000 });
    entwurfMerken(entwurf('b', { werk: 'aida' }), { speicher: s, jetzt: 2000 });
    assert.equal(entwurfFinden({ nutzer: 'ich' }, { speicher: s, jetzt: 3000 }).id, 'b');
    entwurfMerken(entwurf('a', { review: 'Wucht!' }), { speicher: s, jetzt: 4000 });
    assert.equal(entwurfFinden({ nutzer: 'ich' }, { speicher: s, jetzt: 5000 }).felder.review, 'Wucht!');
    assert.equal(JSON.parse(s.getItem(ENTWUERFE)).length, 2, 'derselbe Entwurf wird ersetzt, nicht verdoppelt');
});

test('Entwurf: nur, was zu Werk, Haus und Datum der Adresse passt', () => {
    const s = speicher(), o = { speicher: s, jetzt: 2000 };
    entwurfMerken(entwurf('a'), { speicher: s, jetzt: 1000 });
    const finde = params => entwurfFinden({ nutzer: 'ich', params }, o)?.id ?? null;
    assert.equal(finde({ opera: 'tosca' }), 'a');
    assert.equal(finde({ opera: 'aida' }), null);
    assert.equal(finde({ house: 'oper-koeln' }), null);
    assert.equal(finde({ opera: 'tosca', house: 'semperoper', datum: '2026-12-20' }), 'a');
    assert.equal(finde({ opera: 'tosca', datum: '2026-12-21' }), null);
    assert.equal(finde({ edit: 'v1' }), null, 'ein neuer Eintrag gehört nicht ins Bearbeiten');
});

test('Entwurf: Bearbeiten und Neu bleiben getrennt', () => {
    const s = speicher(), o = { speicher: s, jetzt: 2000 };
    entwurfMerken(entwurf('a', {}, { edit: 'v1' }), { speicher: s, jetzt: 1000 });
    assert.equal(entwurfFinden({ nutzer: 'ich' }, o), null);
    assert.equal(entwurfFinden({ nutzer: 'ich', params: { edit: 'v2' } }, o), null);
    assert.equal(entwurfFinden({ nutzer: 'ich', params: { edit: 'v1' } }, o).id, 'a');
});

test('Entwurf: nie für ein anderes Konto, nie nach 30 Tagen, höchstens fünf', () => {
    const s = speicher();
    entwurfMerken(entwurf('a'), { speicher: s, jetzt: 0 });
    assert.equal(entwurfFinden({ nutzer: 'andere' }, { speicher: s, jetzt: 1 }), null);
    assert.equal(entwurfFinden({ nutzer: null }, { speicher: s, jetzt: 1 }), null);
    assert.ok(entwurfFinden({ nutzer: 'ich' }, { speicher: s, jetzt: 29 * TAG }));
    assert.equal(entwurfFinden({ nutzer: 'ich' }, { speicher: s, jetzt: 31 * TAG }), null);
    for (let i = 0; i < 8; i++) entwurfMerken(entwurf(`n${i}`), { speicher: s, jetzt: 40 * TAG + i });
    assert.deepEqual(JSON.parse(s.getItem(ENTWUERFE)).map(e => e.id), ['n7', 'n6', 'n5', 'n4', 'n3']);
});

test('Entwurf: ein Haus oder Werk allein ist keiner, und ein leer geräumter verschwindet', () => {
    assert.equal(lohntSich({ haus: 'semperoper', werk: 'tosca', review: '  ' }), false);
    for (const f of [{ sterne: 3 }, { review: 'x' }, { dirigent: 'x' }, { regie: 'x' }, { besetzung: 'x' }]) assert.equal(lohntSich(f), true);
    const s = speicher();
    entwurfMerken(entwurf('a'), { speicher: s });
    entwurfMerken(entwurf('a', { review: '' }), { speicher: s });
    assert.equal(s.getItem(ENTWUERFE), null, 'auch der leere Schlüssel geht weg');
    entwurfMerken(entwurf('a'), { speicher: s });
    entwurfVergessen('a', { speicher: s });
    assert.equal(s.getItem(ENTWUERFE), null);
});

test('Entwurf: kaputter oder fehlender Speicher stört nicht', () => {
    const s = speicher();
    s.setItem(ENTWUERFE, '{kaputt');
    assert.equal(entwurfFinden({ nutzer: 'ich' }, { speicher: s }), null);
    s.setItem(ENTWUERFE, '{"a":1}');
    assert.equal(entwurfFinden({ nutzer: 'ich' }, { speicher: s }), null);
    entwurfMerken(entwurf('a'), { speicher: s });
    assert.ok(entwurfFinden({ nutzer: 'ich' }, { speicher: s }));
    const voll = { getItem: () => null, setItem: () => { throw new Error('voll'); }, removeItem: () => { throw new Error('weg'); } };
    assert.doesNotThrow(() => { entwurfMerken(entwurf('a'), { speicher: voll }); entwurfVergessen('a', { speicher: voll }); });
});

test('Entwurf: das Abmelden räumt denselben Schlüssel weg', () => {
    // store.js nennt ihn als Text, damit der Start entwurf.js nicht mitlädt.
    const store = fs.readFileSync(new URL('../../src/store/store.js', import.meta.url), 'utf8');
    assert.ok(store.includes(`removeItem('${ENTWUERFE}')`));
});

test('Haus und Stadt: die Stadt nur, wenn der Name sie nicht nennt', () => {
    const h = (name, city) => ({ name, city });
    assert.equal(hausMitStadt(h('Oper Köln', 'Köln')), 'Oper Köln');
    assert.equal(hausMitStadt(h('Semperoper', 'Dresden')), 'Semperoper, Dresden');
    assert.equal(hausMitStadt(h('Semperoper', 'Dresden'), '()'), 'Semperoper (Dresden)');
    assert.equal(hausMitStadt(h('Semperoper', 'Dresden'), ' – '), 'Semperoper – Dresden');
    assert.equal(hausMitStadt(h('Oper Frankfurt', 'Frankfurt am Main')), 'Oper Frankfurt');
    assert.equal(hausMitStadt(h('Theater Krefeld und Mönchengladbach', 'Krefeld / Mönchengladbach')), 'Theater Krefeld und Mönchengladbach');
    assert.equal(hausMitStadt(h('Deutsche Oper am Rhein', 'Düsseldorf / Duisburg')), 'Deutsche Oper am Rhein, Düsseldorf / Duisburg');
    assert.equal(hausMitStadt(h('Haus ohne Ort', '')), 'Haus ohne Ort');
    assert.equal(hausMitStadt(null), '');
});

test('Haus und Stadt: im ganzen Katalog steht keine Stadt doppelt', () => {
    for (const haus of operaHouses) {
        if (stadtDazu(haus)) assert.ok(!haus.name.includes(haus.city), haus.name);
    }
});

const abend = (id, date, operaId = 'tosca', houseId = 'semperoper') => ({ id, date, operaId, houseId });
const viele = n => Array.from({ length: n }, (_, i) => abend(`v${String(i + 1).padStart(3, '0')}`, new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10)));

test('runde Abende: 10, 25, 50, 100, danach alle 50', () => {
    const rund = Array.from({ length: 260 }, (_, i) => i + 1).filter(istRunderAbend);
    assert.deepEqual(rund, [10, 25, 50, 100, 150, 200, 250]);
    assert.deepEqual([...rundeAbende(viele(30))], [['v010', 10], ['v025', 25]]);
    assert.deepEqual([...rundeAbende(viele(9))], []);
    assert.deepEqual([...rundeAbende(null)], []);
});

test('runde Abende: die Reihenfolge der Einträge zählt nicht, nur das Datum', () => {
    assert.deepEqual([...rundeAbende(viele(12).reverse())], [['v010', 10]]);
});

test('runde Abende: drei Einakter an einem Abend sind einer, und alle tragen den Stempel', () => {
    const neun = viele(9);
    const abends = ['il-tabarro', 'suor-angelica', 'gianni-schicchi'].map((w, i) => abend(`t${i}`, '2021-05-01', w));
    const runde = rundeAbende([...neun, ...abends]);
    assert.deepEqual([...runde], [['t0', 10], ['t1', 10], ['t2', 10]]);
});

test('"Zum 3. Mal": mit dem Abend davor, beim ersten Mal nichts', () => {
    const alle = [abend('c', '2026-12-06', 'tosca', 'oper-koeln'), abend('a', '2025-12-23'), abend('x', '2026-01-01', 'aida'), abend('b', '2026-06-01', 'tosca', 'oper-leipzig')];
    assert.equal(wievieltesMal(alle, alle[1]), null);
    const drittes = wievieltesMal(alle, alle[0]);
    assert.equal(drittes.mal, 3);
    assert.equal(drittes.davor.visit.id, 'b');
    assert.equal(wievieltesMal(alle, alle[2]), null);
    assert.equal(wievieltesMal(alle, { id: 'fremd', operaId: 'tosca' }), null, 'ein fremder Abend steht nicht im eigenen Tagebuch');
});

test('Vorgemerkt: heute, heute Abend, morgen, in n Tagen, später nichts', () => {
    const HEUTE = '2026-12-24';
    assert.equal(baldText('2026-12-24', HEUTE, '19:30'), 'Heute Abend');
    assert.equal(baldText('2026-12-24', HEUTE, '17:00-20:15'), 'Heute Abend');
    assert.equal(baldText('2026-12-24', HEUTE, '15:00'), 'Heute');
    assert.equal(baldText('2026-12-24', HEUTE, null), 'Heute');
    assert.equal(baldText('2026-12-25', HEUTE, '18:00'), 'Morgen');
    assert.equal(baldText('2026-12-31', HEUTE), 'In 7 Tagen');
    assert.equal(baldText('2027-01-07', HEUTE), 'In 14 Tagen');
    assert.equal(baldText('2027-01-08', HEUTE), '');
    assert.equal(baldText('2026-12-23', HEUTE), '');
});
