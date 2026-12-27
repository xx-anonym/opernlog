// Welcher Tag beim Loggen vorgeschlagen wird: nachts der Abend davor.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { logTag, istNachDemAbend } from '../../src/data/logTag.js';

test('bis fünf Uhr früh gilt der Vortag, danach der Kalendertag', () => {
    assert.equal(logTag(new Date(2026, 11, 27, 0, 30)), '2026-12-26');
    assert.equal(logTag(new Date(2026, 11, 27, 4, 59)), '2026-12-26');
    assert.equal(logTag(new Date(2026, 11, 27, 5, 0)), '2026-12-27');
    assert.equal(logTag(new Date(2026, 11, 27, 23, 59)), '2026-12-27');
    assert.equal(istNachDemAbend(new Date(2026, 11, 27, 0, 0)), true);
    assert.equal(istNachDemAbend(new Date(2026, 11, 27, 12, 0)), false);
});

test('über Monat, Jahr und Zeitumstellung hinweg', () => {
    assert.equal(logTag(new Date(2027, 0, 1, 1, 0)), '2026-12-31');
    assert.equal(logTag(new Date(2028, 2, 1, 2, 0)), '2028-02-29');
    assert.equal(logTag(new Date(2026, 9, 25, 3, 30)), '2026-10-24');
    assert.equal(logTag(new Date(2027, 2, 28, 3, 30)), '2027-03-27');
});
