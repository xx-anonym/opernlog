// Zoomen in ein vergrößertes Foto: Grenzen, Zoomen um einen Punkt, Mausrad.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { begrenzt, zoomen, radFaktor, ZOOM_MAX } from '../../src/bild.js';

const BILD = { mitte: { x: 200, y: 150 }, breite: 400, hoehe: 300 };
const UNGEZOOMT = { s: 1, x: 0, y: 0 };
/** Wo ein Punkt des Fotos (relativ zur Mitte, ungezoomt) auf dem Bildschirm liegt. */
const aufSchirm = (z, u) => ({ x: BILD.mitte.x + z.x + z.s * u.x, y: BILD.mitte.y + z.y + z.s * u.y });

test('begrenzt: Faktor zwischen 1 und dem Höchstwert, ungezoomt nichts verschoben', () => {
    assert.deepEqual(begrenzt({ s: 0.5, x: 30, y: -20 }, 400, 300), UNGEZOOMT);
    assert.equal(begrenzt({ s: 9, x: 0, y: 0 }, 400, 300).s, ZOOM_MAX);
    // Doppelt so groß: höchstens um eine halbe Breite bzw. Höhe verschoben.
    assert.deepEqual(begrenzt({ s: 2, x: 500, y: -500 }, 400, 300), { s: 2, x: 200, y: -150 });
    assert.deepEqual(begrenzt({ s: 2, x: 50, y: 20 }, 400, 300), { s: 2, x: 50, y: 20 });
    // Ohne Maße (Bild noch nicht geladen): nichts verschoben, kein NaN.
    assert.deepEqual(begrenzt({ s: 2, x: 50, y: 20 }, 0, 0), { s: 2, x: 0, y: 0 });
    assert.ok(Object.is(begrenzt({ s: 1, x: -5, y: 0 }, 400, 300).x, 0));
});

test('zoomen: der Punkt unter den Fingern bleibt unter den Fingern', () => {
    const finger = { x: 300, y: 200 };
    const z = zoomen(UNGEZOOMT, 2, { von: finger, ...BILD });
    assert.equal(z.s, 2);
    // Der Punkt des Fotos, der vorher unter dem Finger lag …
    const u = { x: finger.x - BILD.mitte.x, y: finger.y - BILD.mitte.y };
    // … liegt danach wieder dort.
    assert.deepEqual(aufSchirm(z, u), finger);

    // Weiter von dort aus: auf 3, die Finger wandern dabei nach links.
    const nach = { x: 250, y: 200 };
    const z2 = zoomen(z, 3, { von: finger, nach, ...BILD });
    assert.deepEqual(aufSchirm(z2, u), nach);
});

test('zoomen: am Rand hält die Grenze, über den Höchstwert geht es nicht', () => {
    // Ganz in die Ecke gezoomt: die Ecke bleibt in der Ecke, nichts Leeres daneben.
    const ecke = { x: BILD.mitte.x + 200, y: BILD.mitte.y + 150 };
    const z = zoomen(UNGEZOOMT, 2, { von: ecke, ...BILD });
    assert.deepEqual(z, { s: 2, x: -200, y: -150 });
    // Weit über die Ecke hinaus verschoben: begrenzt.
    assert.deepEqual(zoomen(z, 2, { von: ecke, nach: { x: ecke.x - 500, y: ecke.y }, ...BILD }), { s: 2, x: -200, y: -150 });
    assert.equal(zoomen(z, 10, { von: ecke, ...BILD }).s, ZOOM_MAX);
    // Wieder ganz heraus: zurück in die Mitte.
    assert.deepEqual(zoomen(z, 0.3, { von: ecke, ...BILD }), UNGEZOOMT);
});

test('radFaktor: nach oben heran, nach unten heraus; Trackpad feiner, Zeilen in Pixel', () => {
    assert.ok(radFaktor({ deltaY: -100 }) > 1);
    assert.ok(radFaktor({ deltaY: 100 }) < 1);
    assert.equal(radFaktor({ deltaY: 0 }), 1);
    // Trackpad meldet kleine Schritte mit Strg – gleiche Wirkung wie ein großer Radschritt.
    assert.equal(radFaktor({ deltaY: -20, ctrlKey: true }), radFaktor({ deltaY: -100 }));
    // Firefox mit Mausrad: drei Zeilen sind 48 Pixel.
    assert.equal(radFaktor({ deltaY: 3, deltaMode: 1 }), radFaktor({ deltaY: 48 }));
});
