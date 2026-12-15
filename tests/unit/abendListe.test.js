// Listen von Abenden (src/data/abendListe.js): Einträge, Auswahl, Suche,
// Anzeige für andere.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    ABEND_TYP, abendSchluessel, schluesselLesen, eigeneAbende, abendPasst,
    listenAbende, abendKurz, vorschauTitel,
} from '../../src/data/abendListe.js';

const HEUTE = '2026-12-15';

const besuch = (id, operaId, houseId, date, mehr = {}) => ({ id, operaId, houseId, date, rating: 4, ...mehr });
const plan = (id, operaId, houseId, datum, zeit = null) => ({ id, operaId, houseId, datum, zeit });

test('ein Eintrag ist Werk, Haus und Datum – und lässt sich zurücklesen', () => {
    const k = abendSchluessel({ operaId: 'tosca', houseId: 'semperoper', datum: '2026-12-14' });
    assert.equal(k, 'tosca|semperoper|2026-12-14');
    assert.deepEqual(schluesselLesen(k), { operaId: 'tosca', houseId: 'semperoper', datum: '2026-12-14' });
});

test('was kein Eintrag eines Abends ist, liest sich als null', () => {
    // Eine Werk-Kennung aus einer Opernliste, ein kaputtes Datum, zu viele Teile.
    for (const x of ['tosca', 'tosca|semperoper', 'tosca|semperoper|14.12.2026', 'a|b|2026-12-14|x', '|semperoper|2026-12-14', null]) {
        assert.equal(schluesselLesen(x), null, String(x));
    }
});

test('eigene Abende: geloggte und vorgemerkte, früheste zuerst', () => {
    const abende = eigeneAbende({
        besuche: [besuch('v1', 'tosca', 'semperoper', '2026-03-01')],
        plaene: [plan('p1', 'carmen', 'komische-oper-berlin', '2027-01-10')],
        heute: HEUTE,
    });
    assert.deepEqual(abende.map(a => [a.schluessel, a.status]), [
        ['tosca|semperoper|2026-03-01', 'gesehen'],
        ['carmen|komische-oper-berlin|2027-01-10', 'kommt'],
    ]);
    assert.equal(abende[0].besuch.id, 'v1');
    assert.equal(abende[1].plan.id, 'p1');
});

test('ein vorgemerkter Abend, der schon geloggt ist, steht nur einmal da – als gesehen', () => {
    const abende = eigeneAbende({
        besuche: [besuch('v1', 'tosca', 'semperoper', '2026-12-01')],
        plaene: [plan('p1', 'tosca', 'semperoper', '2026-12-01')],
        heute: HEUTE,
    });
    assert.equal(abende.length, 1);
    assert.equal(abende[0].status, 'gesehen');
});

test('vorgemerkt und vorbei, aber nicht geloggt: "vorbei"', () => {
    const [a] = eigeneAbende({ plaene: [plan('p1', 'tosca', 'semperoper', '2026-12-01')], heute: HEUTE });
    assert.equal(a.status, 'vorbei');
});

test('heute zählt als kommend', () => {
    const [a] = eigeneAbende({ plaene: [plan('p1', 'tosca', 'semperoper', HEUTE)], heute: HEUTE });
    assert.equal(a.status, 'kommt');
});

test('Werk oder Haus, das der Katalog nicht kennt: fällt weg statt die Liste zu sprengen', () => {
    const abende = eigeneAbende({
        besuche: [besuch('v1', 'gibt-es-nicht', 'semperoper', '2026-03-01'), besuch('v2', 'tosca', 'nirgends', '2026-03-02')],
        heute: HEUTE,
    });
    assert.deepEqual(abende, []);
});

test('Regie: der eigene Eintrag geht vor, sonst sagt es das Haus', () => {
    const hausAngaben = (h, w, d) => (w === 'carmen' ? { regie: 'Barrie Kosky', dirigent: 'James Gaffigan', besetzung: [{ rolle: 'Carmen', name: 'Nadine Weissmann' }] } : { regie: 'Haus-Regie' });
    const abende = eigeneAbende({
        besuche: [besuch('v1', 'tosca', 'semperoper', '2026-03-01', { director: 'Eigene Regie' })],
        plaene: [plan('p1', 'carmen', 'komische-oper-berlin', '2027-01-10')],
        heute: HEUTE,
        hausAngaben,
    });
    assert.equal(abende[0].regie, 'Eigene Regie');
    assert.equal(abende[1].regie, 'Barrie Kosky');
    assert.equal(abende[1].dirigent, 'James Gaffigan');
    assert.match(abende[1].besetzung, /Nadine Weissmann/);
});

test('Suche: jedes Wort muss irgendwo stehen – "Kosky 2026" findet die Kosky-Abende dieses Jahres', () => {
    const abende = eigeneAbende({
        besuche: [
            besuch('v1', 'tosca', 'semperoper', '2026-03-01', { director: 'Barrie Kosky' }),
            besuch('v2', 'carmen', 'komische-oper-berlin', '2025-05-01', { director: 'Barrie Kosky' }),
            besuch('v3', 'salome', 'oper-leipzig', '2026-06-01', { director: 'Jemand anderes' }),
        ],
        heute: HEUTE,
    });
    assert.deepEqual(abende.filter(a => abendPasst(a, 'kosky 2026')).map(a => a.besuch.id), ['v1']);
    assert.deepEqual(abende.filter(a => abendPasst(a, 'Kosky')).map(a => a.besuch.id), ['v2', 'v1']);
});

test('Suche nach Werk, Komponist, Haus, Stadt, Dirigat, Besetzung und Monat', () => {
    const [a] = eigeneAbende({
        besuche: [besuch('v1', 'tosca', 'semperoper', '2026-03-01', { conductor: 'Christian Thielemann', castList: 'Anna Netrebko (Tosca)' })],
        heute: HEUTE,
    });
    for (const q of ['tosca', 'Puccini', 'semperoper', 'dresden', 'thielemann', 'netrebko', 'Mär 2026', '2026-03', 'TOSCA DRESDEN']) {
        assert.equal(abendPasst(a, q), true, q);
    }
    assert.equal(abendPasst(a, 'tosca münchen'), false);
    assert.equal(abendPasst(a, ''), true);
});

test('Suche ohne Umlaut: "zurich" findet Zürich, "muenchen" München', () => {
    const [a] = eigeneAbende({ besuche: [besuch('v1', 'tosca', 'bayerische-staatsoper', '2026-03-01')], heute: HEUTE });
    assert.equal(abendPasst(a, 'muenchen'), true);
    assert.equal(abendPasst(a, 'munchen'), true);
});

test('eine Liste für andere: gesehen mit Bewertung, kommend, vorbei – nach Datum', () => {
    const items = ['carmen|komische-oper-berlin|2027-01-10', 'tosca|semperoper|2026-03-01', 'salome|oper-leipzig|2026-11-01'];
    // Die Abende des Besitzers, wie sie roh aus der Cloud kommen.
    const besuche = [{ id: 'v1', opera_id: 'tosca', house_id: 'semperoper', date: '2026-03-01', rating: 4.5, director: 'Barrie Kosky' }];
    const abende = listenAbende(items, { besuche, heute: HEUTE });
    assert.deepEqual(abende.map(a => [a.operaId, a.status]), [['tosca', 'gesehen'], ['salome', 'vorbei'], ['carmen', 'kommt']]);
    assert.equal(abende[0].besuch.rating, 4.5);
    assert.equal(abende[0].regie, 'Barrie Kosky');
});

test('Einträge, die sich nicht lesen oder auflösen lassen, und doppelte fallen weg', () => {
    const items = ['tosca|semperoper|2026-03-01', 'tosca|semperoper|2026-03-01', 'tosca', 'gibt-es-nicht|semperoper|2026-03-01'];
    assert.equal(listenAbende(items, { heute: HEUTE }).length, 1);
});

test('ein gelöschter Besuch: der Abend bleibt in der Liste, nur ohne Bewertung', () => {
    const [a] = listenAbende(['tosca|semperoper|2026-03-01'], { besuche: [], heute: HEUTE });
    assert.equal(a.besuch, null);
    assert.equal(a.status, 'vorbei');
});

test('Kurzform und Vorschau aller Listenarten', () => {
    assert.equal(abendKurz(listenAbende(['tosca|semperoper|2026-03-01'], { heute: HEUTE })[0]), 'Tosca, 1. März 2026');
    assert.deepEqual(vorschauTitel({ type: ABEND_TYP, items: ['carmen|komische-oper-berlin|2027-01-10', 'tosca|semperoper|2026-03-01'] }),
        ['Tosca, 1. März 2026', 'Carmen, 10. Jan. 2027']);
    assert.deepEqual(vorschauTitel({ type: 'operas', items: ['tosca', 'gibt-es-nicht'] }), ['Tosca']);
    assert.deepEqual(vorschauTitel({ type: 'wishlist', items: ['carmen'] }), ['Carmen']);
    assert.deepEqual(vorschauTitel({ type: 'houses', items: ['semperoper'] }), ['Semperoper']);
});
