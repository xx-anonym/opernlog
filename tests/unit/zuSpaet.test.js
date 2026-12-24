// Die Regeln des versteckten Laufspiels (src/spiel/zuSpaetLogik.js) und seine
// Musik (zuSpaetTon.js), ohne Browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    neuesSpiel, schritt, springen, loslassen, meter, laeuferX, tempoBei, beruehrt,
    HINDERNISSE, SPRUNG, GONGS, PLATZ, METER,
} from '../../src/spiel/zuSpaetLogik.js';
import { STUECK, TEMPI } from '../../src/spiel/zuSpaetTon.js';

const DT = 1 / 120;
const zufall = (a) => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const laufend = (o = {}) => Object.assign(neuesSpiel(o), { phase: 'laeuft' });

/** Springt so, dass der Läufer mitten über dem Hindernis am höchsten ist. */
function lauf(sicht, saat, bis) {
    const s = laufend({ sicht, zufall: zufall(saat) });
    let ab = 0;
    const ereignisse = [];
    while (s.phase === 'laeuft' && meter(s) < bis) {
        const h = s.hindernisse.find(x => !x.unten && !x.fertig && x.x + x.b > laeuferX());
        if (h && s.y === 0 && (h.x + h.b / 2 - laeuferX()) / s.tempo <= 0.32) { springen(s); h.fertig = true; ab = s.zeit + 0.3; }
        if (s.haelt && s.zeit > ab) loslassen(s);
        const was = schritt(s, DT);
        if (was) ereignisse.push([was, meter(s)]);
    }
    return { s, ereignisse };
}

function sprungHoehe(gedrueckt) {
    const s = laufend();
    s.naechstes = 99;
    springen(s);
    let hoch = 0;
    for (let i = 0; i < 120; i++) {
        if (i * DT >= gedrueckt) loslassen(s);
        schritt(s, DT);
        hoch = Math.max(hoch, s.y);
    }
    assert.equal(s.y, 0, 'nach einer Sekunde wieder am Boden');
    return hoch;
}

test('jede Strecke ist zu schaffen, am Handy wie am Laptop', () => {
    for (const sicht of [520, 800]) {
        for (let saat = 1; saat <= 60; saat++) {
            const { s } = lauf(sicht, saat, 1500);
            assert.equal(s.phase, 'laeuft', `Sicht ${sicht}, Saat ${saat}: ${s.grund} bei ${meter(s)} m`);
        }
    }
});

test('Gong und Platz kommen genau einmal und an ihrer Stelle', () => {
    const { ereignisse } = lauf(520, 7, PLATZ + 20);
    assert.deepEqual(ereignisse, [['gong', GONGS[1]], ['gong', GONGS[2]], ['platz', PLATZ]]);
});

test('es wird nie langsamer', () => {
    for (let m = 1; m < 2000; m++) assert.ok(tempoBei(m) >= tempoBei(m - 1), `bei ${m} m`);
});

test('kurz gedrückt springt niedriger, reicht aber über alles Niedrige', () => {
    const kurz = sprungHoehe(0), lang = sprungHoehe(0.5);
    assert.ok(kurz < lang * 0.7, `${kurz} gegen ${lang}`);
    for (const art of ['opernglas', 'hefte', 'geige']) assert.ok(kurz > HINDERNISSE[art].h + 15, art);
    for (const [art, h] of Object.entries(HINDERNISSE)) if (h.h) assert.ok(lang > h.h + 25, art);
    assert.ok(Math.abs(lang - SPRUNG.kraft ** 2 / (2 * SPRUNG.schwere)) < 4);
});

test('unter dem Leuchter läuft man durch, springend stößt man an', () => {
    const s = laufend();
    const h = { art: 'leuchter', x: laeuferX() - 30, ...HINDERNISSE.leuchter };
    assert.equal(beruehrt(s, h), false);
    s.y = 60;
    assert.equal(beruehrt(s, h), true);
});

test('wer nicht springt, bleibt am ersten Hindernis hängen', () => {
    const s = laufend({ zufall: zufall(3) });
    let was = null;
    while (!was) was = schritt(s, DT);
    assert.equal(was, 'aus');
    assert.equal(s.phase, 'aus');
    assert.ok(HINDERNISSE[s.grund]);
    const weg = s.weg;
    assert.equal(schritt(s, DT), null);
    assert.equal(s.weg, weg, 'danach steht alles');
    assert.ok(weg / METER > 10);
});

test('die Musik: Rossinis Galopp, sauber im Takt, mit jedem Gong schneller', () => {
    assert.equal(STUECK.length, 24 * 8, 'dreimal acht Takte zu acht Sechzehnteln');
    const melodie = STUECK.map(n => n.filter(x => x.art === 'melodie').map(x => x.hoehe));
    // h h h  h h h  h h e fis gis – der Auftakt steht am Ende des Stücks.
    const anfang = [...melodie.slice(-2), ...melodie.slice(0, 14)].flat().slice(0, 11);
    assert.deepEqual(anfang, [71, 71, 71, 71, 71, 71, 71, 71, 76, 78, 80]);
    assert.ok(STUECK.every((n, i) => i % 4 || n.some(x => x.art === 'bass')), 'auf jedem Viertel ein Bass');
    assert.equal(TEMPI.length, GONGS.length + 1);
    assert.deepEqual([...TEMPI].sort((a, b) => a - b), TEMPI);
});
