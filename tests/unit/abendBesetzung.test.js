// Die aufklappbare Besetzung unter einem Abend (src/components/AbendBesetzung.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { besetzungTafel } from '../../src/components/AbendBesetzung.js';

test('die Tafel nennt Dirigat, Regie und Rollen, Namen verlinken auf die Personenseite, alles maskiert', () => {
    const html = besetzungTafel({
        dirigent: 'Yura Yang', regie: 'Ilaria Lanzino, Anna <b>Muster</b>',
        besetzung: [{ rolle: 'Susanna', name: 'Samantha Gaul' }, { rolle: 'Figaro', name: '' }, { rolle: 'Cherubino', name: 'Maya Gour' }],
    });
    assert.match(html, /<dt>Dirigat<\/dt><dd><a href="#\/person\/Yura%20Yang">Yura Yang<\/a><\/dd>/);
    assert.match(html, /<dt>Regie<\/dt><dd><a [^>]*>Ilaria Lanzino<\/a>, <a [^>]*>Anna &lt;b&gt;Muster&lt;\/b&gt;<\/a><\/dd>/);
    assert.match(html, /<div class="abend-besetzung__erste"><dt>Susanna<\/dt>/);
    assert.doesNotMatch(html, /Figaro/, 'eine Rolle ohne Namen fällt weg');
    assert.match(html, /<dt>Cherubino<\/dt><dd><a href="#\/person\/Maya%20Gour">Maya Gour<\/a>/);
});

test('ohne Dirigat und Regie bekommt die erste Rolle keinen Abstand', () => {
    assert.doesNotMatch(besetzungTafel({ besetzung: [{ rolle: 'Tosca', name: 'A B' }] }), /abend-besetzung__erste/);
});
