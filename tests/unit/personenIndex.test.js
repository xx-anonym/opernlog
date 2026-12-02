// Der Bereich "Personen" (seit 1.12.2026): Auswahl und Suche, ohne Browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { aufbereiten, kommendeAbende, vielAufDerBuehne, wiederZuHoeren, deineStimmen, personSuchen, lockererSchluessel, rollenVon, PERSONEN_ROLLEN } from '../../src/data/personenIndex.js';

const INDEX = aufbereiten({
    stand: '2026-12-01',
    personen: [
        { id: 'anna-netrebko', name: 'Anna Netrebko', abende: [['2026-12-20', 'tosca', 'semperoper', 'Floria Tosca'], ['2027-02-01', 'tosca', 'semperoper', 'Floria Tosca']] },
        { id: 'eve-maud-hubeaux', name: 'Ève-Maud Hubeaux', abende: [['2026-12-23', 'faust', 'wiener-staatsoper', 'Marguerite']] },
        { id: 'barrie-kosky', name: 'Barrie Kosky', abende: [['2026-12-02', 'a', 'h', 'Regie'], ['2026-12-03', 'a', 'h', 'Regie'], ['2026-12-04', 'a', 'h', 'Regie']] },
        { id: 'christian-thielemann', name: 'Christian Thielemann', abende: [['2026-11-30', 'lohengrin', 'semperoper', 'Dirigat'], ['2026-12-05', 'lohengrin', 'semperoper', 'Dirigat'], ['2026-12-08', 'lohengrin', 'staatsoper-berlin', 'Dirigat']] },
    ],
});

/** Wie personen() aus src/data/besetzung.js: Name → { name, abende }. */
const eigene = (...liste) => new Map(liste.map(([name, n]) => [name.toLowerCase(), { name, abende: Array.from({ length: n }, () => ({})) }]));

test('Schreibweisen mit und ohne Akzent finden dieselbe Person', () => {
    assert.equal(lockererSchluessel('Eve-Maud  Hubeaux'), lockererSchluessel('Ève-Maud Hubeaux'));
    assert.equal(INDEX.nach.get(lockererSchluessel('eve-maud hubeaux')).id, 'eve-maud-hubeaux');
});

test('kommende Abende ab heute', () => {
    assert.deepEqual(kommendeAbende(INDEX.nach.get(lockererSchluessel('Christian Thielemann')), '2026-12-01').map(a => a.datum), ['2026-12-05', '2026-12-08']);
    assert.deepEqual(kommendeAbende(null, '2026-12-01'), []);
});

test('viel auf der Bühne: erst wer an mehreren Häusern auftritt, dann nach Abenden; reine Regie zählt nicht', () => {
    const viel = vielAufDerBuehne(INDEX, '2026-12-01');
    assert.deepEqual(viel.map(v => [v.person.name, v.abende]), [
        ['Christian Thielemann', 2], ['Anna Netrebko', 1], ['Ève-Maud Hubeaux', 1],
    ]);
    assert.deepEqual(viel[0].haeuser, ['semperoper', 'staatsoper-berlin']);
    // Ein Gast an zwei Häusern steht vor dem Ensemblemitglied mit vielen Abenden an einem.
    const mehr = aufbereiten({ personen: [
        { name: 'Ensemble Viel', abende: [['2026-12-02', 'a', 'h1', 'X'], ['2026-12-03', 'a', 'h1', 'X'], ['2026-12-04', 'a', 'h1', 'X']] },
        { name: 'Gast Reist', abende: [['2026-12-10', 'b', 'h1', 'Y'], ['2027-03-01', 'b', 'h2', 'Y']] },
    ] });
    assert.deepEqual(vielAufDerBuehne(mehr, '2026-12-01').map(v => v.person.name), ['Gast Reist', 'Ensemble Viel']);
});

test('wieder zu hören: wer aus den eigenen Abenden bald auftritt, der nächste Termin zuerst', () => {
    const w = wiederZuHoeren(INDEX, eigene(['Anna Netrebko', 3], ['Eve-Maud Hubeaux', 1], ['Unbekannt Jemand', 5]), '2026-12-01');
    assert.deepEqual(w.map(x => [x.name, x.naechster.datum, x.weitere, x.mitDir]), [
        ['Anna Netrebko', '2026-12-20', 1, 3],
        ['Eve-Maud Hubeaux', '2026-12-23', 0, 1],
    ]);
});

test('deine Stimmen: die häufigsten zuerst', () => {
    assert.deepEqual(deineStimmen(eigene(['B', 1], ['A', 4], ['C', 4])).map(s => s.name), ['A', 'C', 'B']);
});

test('Rollen: Gesang, Dirigat und Regie filtern die Auswahl', () => {
    assert.deepEqual(rollenVon('Floria Tosca'), [PERSONEN_ROLLEN.GESANG]);
    assert.deepEqual(rollenVon(['Dirigat', 'Regie']), [PERSONEN_ROLLEN.DIRIGAT, PERSONEN_ROLLEN.REGIE]);
    assert.deepEqual(vielAufDerBuehne(INDEX, '2026-12-01', { rollen: [PERSONEN_ROLLEN.DIRIGAT] }).map(v => v.person.name), ['Christian Thielemann']);
    // Reine Regie fehlt ohne Filter bewusst, ist über den Regie-Chip aber da.
    assert.deepEqual(vielAufDerBuehne(INDEX, '2026-12-01', { rollen: [PERSONEN_ROLLEN.REGIE] }).map(v => v.person.name), ['Barrie Kosky']);
    assert.deepEqual(personSuchen('kosky', { index: INDEX, rollen: [PERSONEN_ROLLEN.GESANG] }), []);
    assert.deepEqual(personSuchen('kosky', { index: INDEX, rollen: [PERSONEN_ROLLEN.REGIE] }).map(t => t.name), ['Barrie Kosky']);

    const mitRollen = new Map([
        ['s', { name: 'Sopran', abende: [{ als: ['Mimì'] }, { als: ['Mimì'] }] }],
        ['d', { name: 'Dirigent', abende: [{ als: ['Dirigat'] }] }],
        ['r', { name: 'Regie', abende: [{ als: ['Regie'] }] }],
    ]);
    assert.deepEqual(deineStimmen(mitRollen, { rollen: [PERSONEN_ROLLEN.GESANG] }).map(s => s.name), ['Sopran']);
    assert.deepEqual(deineStimmen(mitRollen, { rollen: [PERSONEN_ROLLEN.DIRIGAT, PERSONEN_ROLLEN.REGIE] }).map(s => s.name), ['Dirigent', 'Regie']);
});

test('Suche: eigene zuerst, jeder Name einmal, Anfang vor Mitte', () => {
    const t = personSuchen('net', { index: INDEX, eigene: eigene(['Anna Netrebko', 2]) });
    assert.deepEqual(t.map(x => [x.name, x.mitDir, !!x.imIndex]), [['Anna Netrebko', 2, true]]);
    assert.deepEqual(personSuchen('eve', { index: INDEX }).map(x => x.name), ['Ève-Maud Hubeaux']);
    assert.deepEqual(personSuchen('  ', { index: INDEX }), []);
    assert.deepEqual(personSuchen('xyz', { index: INDEX }), []);
});
