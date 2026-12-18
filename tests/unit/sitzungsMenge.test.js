// Aufgeklapptes merkt sich die App im sessionStorage (src/utils.js),
// damit es auch nach einem Neuladen der App noch offen ist.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sitzungsMenge } from '../../src/utils.js';

function speicher() {
    const daten = new Map();
    return { getItem: k => daten.get(k) ?? null, setItem: (k, v) => daten.set(k, String(v)), daten };
}

test('was eine Menge sich merkt, kennt eine neue Menge mit demselben Schlüssel', () => {
    const s = speicher();
    const a = sitzungsMenge('opernlog:test', s);
    a.add('tosca');
    a.add('carmen');
    a.delete('carmen');
    const b = sitzungsMenge('opernlog:test', s);
    assert.equal(b.has('tosca'), true);
    assert.equal(b.has('carmen'), false);
    assert.equal(sitzungsMenge('opernlog:anders', s).has('tosca'), false);
});

test('ohne oder mit kaputtem Speicher bleibt es beim Speicher im Programm', () => {
    const ohne = sitzungsMenge('opernlog:test', undefined);
    ohne.add('tosca');
    assert.equal(ohne.has('tosca'), true);
    const kaputt = { getItem: () => '{kein json', setItem: () => { throw new Error('voll'); } };
    const m = sitzungsMenge('opernlog:test', kaputt);
    assert.equal(m.has('tosca'), false);
    m.add('tosca');
    assert.equal(m.has('tosca'), true);
});
