// Jedes Suchfeld der App bekommt das × zum Leeren (leerbar() in utils.js).
// Wer ein neues Suchfeld baut und es vergisst, erfährt es hier.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const SRC = new URL('../../src/', import.meta.url);

test('jedes Suchfeld ist leerbar', () => {
    let gefunden = 0;
    for (const ordner of ['pages/', 'components/']) {
        for (const datei of readdirSync(new URL(ordner, SRC)).filter(d => d.endsWith('.js'))) {
            const text = readFileSync(new URL(ordner + datei, SRC), 'utf8');
            const felder = (text.match(/<input\b[^>]*>/g) || []).filter(f => /search|suche/i.test(f));
            for (const f of felder) assert.match(f, /placeholder="[^"]+"/, `${datei}: ohne Platzhalter steht das × immer da`);
            const leerbare = (text.match(/^\s*leerbar\((?!.*suche: false)/gm) || []).length;
            assert.equal(leerbare, felder.length, `${ordner}${datei}: ${felder.length} Suchfelder, aber ${leerbare} mal leerbar()`);
            gefunden += felder.length;
        }
    }
    assert.ok(gefunden >= 9, `nur ${gefunden} Suchfelder gefunden – sucht der Test noch richtig?`);
});

test('Dirigent und Regie sind leerbar, zählen aber nicht als Suchfeld', () => {
    const text = readFileSync(new URL('pages/LogVisit.js', SRC), 'utf8');
    for (const [id, name] of [['conductorInput', 'conductorFeld'], ['directorInput', 'directorFeld']]) {
        assert.match(text, new RegExp(`<input\\b[^>]*id="${id}"[^>]*placeholder="[^"]+"`));
        assert.ok(text.includes(`leerbar(${name}, { suche: false });`), name);
    }
});
