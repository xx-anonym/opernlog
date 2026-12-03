// Personen folgen (src/data/folgen.js): Vergleichsform, was wartet, bis ein
// Konto da ist, und welche Abende wo erscheinen.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { folgenEintrag, folgenMerken, offenesFolgen, folgenVergessen, gefolgteMitTerminen, gefolgteInDerNaehe, alsKurz, FOLGEN_OFFEN_TAGE } from '../../src/data/folgen.js';
import { aufbereiten } from '../../src/data/personenIndex.js';

function umgebung() {
    const werte = new Map();
    return { localStorage: { getItem: k => werte.get(k) ?? null, setItem: (k, v) => werte.set(k, String(v)), removeItem: k => werte.delete(k) } };
}

const INDEX = aufbereiten({
    personen: [
        { name: 'Luiza Fatyol', abende: [['2026-12-01', 'la-boheme', 'deutsche-oper-am-rhein', 'Mimi'], ['2026-12-11', 'la-boheme', 'deutsche-oper-am-rhein', 'Mimi'], ['2027-02-01', 'la-traviata', 'deutsche-oper-am-rhein', 'Violetta Valéry']] },
        { name: 'Ève-Maud Hubeaux', abende: [['2026-12-20', 'carmen', 'semperoper', 'Carmen']] },
        { name: 'Vitali Alekseenok', abende: [['2026-12-08', 'tosca', 'semperoper', 'Dirigat']] },
    ],
});

test('derselbe Name in anderer Schreibweise ist dieselbe Person', () => {
    assert.equal(folgenEintrag('Eve-Maud  Hubeaux').schluessel, folgenEintrag('Ève-Maud Hubeaux').schluessel);
    assert.equal(folgenEintrag(' Luiza   Fatyol ').name, 'Luiza Fatyol');
});

test('ohne Konto: der Wunsch wartet sieben Tage auf die Anmeldung', () => {
    const u = umgebung();
    const jetzt = Date.UTC(2026, 11, 4);
    assert.equal(offenesFolgen({ umgebung: u, jetzt }), '');
    folgenMerken('Luiza Fatyol', { umgebung: u, jetzt });
    assert.equal(offenesFolgen({ umgebung: u, jetzt: jetzt + 86400000 }), 'Luiza Fatyol');
    assert.equal(offenesFolgen({ umgebung: u, jetzt: jetzt + FOLGEN_OFFEN_TAGE * 86400000 }), '', 'abgelaufen');
    folgenMerken('Luiza Fatyol', { umgebung: u, jetzt });
    folgenVergessen({ umgebung: u });
    assert.equal(offenesFolgen({ umgebung: u, jetzt }), '');
});

test('"Du folgst": wer bald auftritt zuerst, wer nichts angekündigt hat am Ende', () => {
    const gefolgt = ['Niemand Bekanntes', 'Eve-Maud Hubeaux', 'Luiza Fatyol'].map(folgenEintrag);
    const liste = gefolgteMitTerminen(INDEX, gefolgt, '2026-12-04');
    assert.deepEqual(liste.map(f => [f.name, f.naechster?.datum ?? null, f.weitere]), [
        ['Luiza Fatyol', '2026-12-11', 1],
        ['Eve-Maud Hubeaux', '2026-12-20', 0],
        ['Niemand Bekanntes', null, 0],
    ]);
    // Ohne geladene Termine stehen alle da, nur ohne Abend.
    assert.equal(gefolgteMitTerminen(null, gefolgt, '2026-12-04').length, 3);
});

test('Startseite: nur Abende in der Nähe und innerhalb der Frist, je Person der nächste', () => {
    const gefolgt = ['Luiza Fatyol', 'Vitali Alekseenok', 'Ève-Maud Hubeaux'].map(folgenEintrag);
    const nah = gefolgteInDerNaehe(INDEX, gefolgt, '2026-12-04', { bis: '2027-01-03', hausNah: h => h === 'semperoper' });
    assert.deepEqual(nah.map(t => [t.name, t.abend.datum]), [['Vitali Alekseenok', '2026-12-08'], ['Ève-Maud Hubeaux', '2026-12-20']]);
    assert.deepEqual(gefolgteInDerNaehe(INDEX, gefolgt, '2026-12-04', { bis: '2026-12-10', hausNah: () => true }).map(t => t.name), ['Vitali Alekseenok']);
    assert.deepEqual(gefolgteInDerNaehe(INDEX, gefolgt, '2026-12-04', { bis: '2027-01-03' }), [], 'ohne Nähe nichts');
});

test('was jemand an dem Abend ist', () => {
    assert.equal(alsKurz('Mimi'), 'als Mimi');
    assert.equal(alsKurz('Dirigat'), 'am Pult');
    assert.equal(alsKurz('Regie'), 'Regie');
    assert.equal(alsKurz('Dirigat, Regie'), 'am Pult');
    assert.equal(alsKurz(''), '');
});
