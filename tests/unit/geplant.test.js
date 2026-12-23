// Geplante Besuche (src/data/geplant.js): welche kommen, welche sind vorbei
// und noch offen, und wie die Startseite "wann" sagt.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    kommendePlaene, offenePlaene, planZuBesuch, erledigt, wannText,
    abendAusWeg, vormerkungMerken, offeneVormerkung, vormerkungVergessen, VORMERKEN_OFFEN,
} from '../../src/data/geplant.js';

const HEUTE = '2026-09-28';   // ein Montag
const plan = (id, datum, operaId = 'tosca', houseId = 'semperoper', zeit = null) => ({ id, operaId, houseId, datum, zeit });

test('kommende Pläne: ab heute, der nächste zuerst, am selben Tag nach Uhrzeit', () => {
    const p = [plan('a', '2026-10-05'), plan('b', '2026-09-27'), plan('c', HEUTE, 'aida', 'semperoper', '19:30'), plan('d', HEUTE, 'carmen', 'semperoper', '11:00')];
    assert.deepEqual(kommendePlaene(p, HEUTE).map(x => x.id), ['d', 'c', 'a']);
});

test('offen ist, was vorbei und noch nicht geloggt ist – der jüngste zuerst', () => {
    const p = [plan('alt', '2026-09-20'), plan('gestern', '2026-09-27'), plan('geloggt', '2026-09-25', 'aida'), plan('morgen', '2026-09-29')];
    const besuche = [{ operaId: 'aida', houseId: 'semperoper', date: '2026-09-25' }];
    assert.deepEqual(offenePlaene(p, besuche, HEUTE).map(x => x.id), ['gestern', 'alt']);
    assert.equal(erledigt(p[2], besuche), true);
    // Ein anderes Haus am selben Tag erledigt den Plan nicht.
    assert.equal(erledigt(p[2], [{ operaId: 'aida', houseId: 'oper-leipzig', date: '2026-09-25' }]), false);
});

test('ein geloggter Abend findet seinen Plan', () => {
    const p = [plan('x', '2026-09-27'), plan('y', '2026-09-27', 'aida')];
    assert.equal(planZuBesuch(p, { operaId: 'aida', houseId: 'semperoper', date: '2026-09-27' }).id, 'y');
    assert.equal(planZuBesuch(p, { operaId: 'aida', houseId: 'semperoper', date: '2026-09-26' }), null);
});

test('wann in Worten: heute, gestern, morgen, ein Wochentag, sonst das Datum', () => {
    assert.equal(wannText(HEUTE, HEUTE), 'heute');
    assert.equal(wannText('2026-09-27', HEUTE), 'gestern');
    assert.equal(wannText('2026-09-29', HEUTE), 'morgen');
    assert.equal(wannText('2026-09-26', HEUTE), 'am Samstag');
    assert.equal(wannText('2026-10-03', HEUTE), 'am Samstag');
    assert.equal(wannText('2026-11-14', HEUTE), 'am 14. November');
    assert.equal(wannText('2026-09-14', HEUTE), 'am 14. September');
});

// ── Vormerken von einer öffentlichen Seite aus (seit 23.12.2026) ──────────

test('der Weg einer öffentlichen Seite wird ein Abend – anderes nicht', () => {
    const tosca = { operaId: 'tosca', houseId: 'semperoper', datum: '2026-10-03' };
    assert.deepEqual(abendAusWeg('tosca/semperoper/2026-10-03/19:00-22:30'), { ...tosca, zeit: '19:00-22:30' });
    assert.deepEqual(abendAusWeg('tosca/semperoper/2026-10-03/18:00'), { ...tosca, zeit: '18:00' });
    assert.deepEqual(abendAusWeg('tosca/semperoper/2026-10-03'), { ...tosca, zeit: null });
    assert.deepEqual(abendAusWeg('tosca/semperoper/2026-10-03/<b>'), { ...tosca, zeit: null });
    for (const weg of ['', undefined, 'tosca', 'tosca/semperoper', 'tosca/semperoper/morgen', 'tosca/semperoper/2026-13-45', '<img>/semperoper/2026-10-03', '%E0%A4%A/x/2026-10-03']) {
        assert.equal(abendAusWeg(weg), null, String(weg));
    }
});

test('der gemerkte Abend wartet sieben Tage, aber nicht über sein Datum hinaus', () => {
    const lager = new Map();
    const umgebung = { localStorage: { getItem: k => lager.get(k) ?? null, setItem: (k, v) => lager.set(k, v), removeItem: k => lager.delete(k) } };
    const jetzt = Date.parse('2026-09-28T12:00:00');
    const abend = { operaId: 'tosca', houseId: 'semperoper', datum: '2026-10-03', zeit: '19:00' };
    const lies = (heute = HEUTE, tage = 0) => offeneVormerkung(heute, { umgebung, jetzt: jetzt + tage * 86400000 });

    assert.equal(lies(), null);
    vormerkungMerken(abend, { umgebung, jetzt });
    assert.deepEqual(lies(), abend);
    assert.deepEqual(lies('2026-10-03', 5), abend, 'am Tag selbst noch');
    assert.equal(lies('2026-10-04', 6), null, 'vorbei');
    assert.equal(lager.size, 0, 'und dann ist er weg');

    vormerkungMerken({ ...abend, datum: '2026-12-31' }, { umgebung, jetzt });
    assert.equal(lies('2026-10-05', 7), null, 'nach sieben Tagen');

    vormerkungMerken(abend, { umgebung, jetzt });
    vormerkungVergessen({ umgebung });
    assert.equal(lies(), null);
    lager.set(VORMERKEN_OFFEN, 'kaputt{');
    assert.equal(lies(), null);
    assert.equal(offeneVormerkung(HEUTE, { umgebung: {} }), null, 'ohne Speicher');
});
