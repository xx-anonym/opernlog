// Halbe Sterne (src/components/StarRating.js, RatingsHistogram.js): ein
// halber Stern ist ein Umriss mit gefüllter linker Hälfte, kein blasser
// ganzer (Jonas, 3.10.2026). Der Durchschnitt rundet auf halbe Sterne.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { renderStars } from '../../src/components/RatingsHistogram.js';
import { sterneBei } from '../../src/components/StarRating.js';

const arten = html => [...html.matchAll(/class="star star--(full|half|empty)"/g)].map(m => m[1]);

test('Durchschnitt auf halbe Sterne gerundet', () => {
    assert.deepEqual(arten(renderStars(3.8)), ['full', 'full', 'full', 'full', 'empty']);
    assert.deepEqual(arten(renderStars(3.6)), ['full', 'full', 'full', 'half', 'empty']);
    assert.deepEqual(arten(renderStars(3.2)), ['full', 'full', 'full', 'empty', 'empty']);
    assert.deepEqual(arten(renderStars(5)), ['full', 'full', 'full', 'full', 'full']);
    assert.deepEqual(arten(renderStars(-1)), ['empty', 'empty', 'empty', 'empty', 'empty']);
});

test('ein halber Stern ist ein Umriss mit gefüllter Hälfte, kein "½"', () => {
    const html = renderStars(2.5);
    assert.ok(!html.includes('½'));
    assert.match(html, /star--half"><span class="star__leer">☆<\/span><span class="star__halb" aria-hidden="true">★<\/span>/);
});

// Ziehen über die Sterne (seit 25.12.2026): fünf Sterne zu 30 px, dazwischen 2 px.
test('beim Ziehen: linke Hälfte halber, rechte Hälfte ganzer Stern', () => {
    const raender = [0, 1, 2, 3, 4].map(i => ({ links: 100 + i * 32, breite: 30 }));
    const bei = x => sterneBei(x, raender);
    assert.deepEqual([100, 114, 115, 129].map(bei), [0.5, 0.5, 1, 1]);
    assert.deepEqual([196, 210, 211, 225].map(bei), [3.5, 3.5, 4, 4]);
    // Links vom ersten bleibt ein halber Stern, rechts vom letzten sind es fünf.
    assert.deepEqual([-50, 99, 258, 900].map(bei), [0.5, 0.5, 5, 5]);
    // Von links nach rechts nie zurück und in halben Schritten.
    const alle = Array.from({ length: 200 }, (_, i) => bei(90 + i));
    assert.deepEqual([...new Set(alle)], [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
    assert.deepEqual(alle, [...alle].sort((a, b) => a - b));
});
