// seenOperaList – die Quelle für Kachel "Werke gesehen" und die Liste dahinter.
//
// Der Fehler, der hier gefangen werden soll: die Kachel zählte lange nur
// geloggte Werke, die Liste zeigte auch markierte. Zahl und Liste müssen aus
// derselben Funktion kommen, sonst sagt die eine acht und die andere sieben.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { seenOperaList, gesehenIds } from '../../src/data/seenOperas.js';
import { abgeleitetGesehen, alsAbende, abendZahl, jeAbend } from '../../src/data/abende.js';
import { operas } from '../../src/data/operas.js';

const besuch = (operaId, date = '2025-09-01') => ({ operaId, date, houseId: 'bayerische-staatsoper' });

test('ohne Besuche und ohne Markierungen ist die Liste leer', () => {
    assert.deepEqual(seenOperaList([], []), []);
    assert.deepEqual(seenOperaList(), []);
});

test('ein geloggtes Werk gilt als gesehen', () => {
    const liste = seenOperaList([besuch('zauberflote')], []);
    assert.equal(liste.length, 1);
    assert.equal(liste[0].opera.id, 'zauberflote');
    assert.equal(liste[0].abende, 1);
    assert.equal(liste[0].markiert, false);
});

test('ein markiertes Werk gilt auch ohne Besuch als gesehen', () => {
    const liste = seenOperaList([], ['don-giovanni']);
    assert.equal(liste.length, 1);
    assert.equal(liste[0].abende, 0);
    assert.equal(liste[0].markiert, true);
});

test('geloggt und markiert ergibt einen Eintrag, nicht zwei', () => {
    const liste = seenOperaList([besuch('la-traviata')], ['la-traviata']);
    assert.equal(liste.length, 1);
    assert.equal(liste[0].abende, 1);
    assert.equal(liste[0].markiert, true);
});

test('mehrere Abende desselben Werks werden gezählt', () => {
    const liste = seenOperaList(
        [besuch('la-traviata', '2025-09-01'), besuch('la-traviata', '2026-01-04')],
        []
    );
    assert.equal(liste.length, 1);
    assert.equal(liste[0].abende, 2);
});

test('Werke, die der Katalog nicht kennt, fallen heraus', () => {
    // Sonst wäre die Zahl über der Liste größer als die Liste selbst.
    const liste = seenOperaList([besuch('gibt-es-nicht')], ['auch-nicht']);
    assert.deepEqual(liste, []);
});

test('Besuche ohne operaId stürzen nicht ab', () => {
    assert.deepEqual(seenOperaList([{ date: '2025-09-01' }, null], []), []);
});

test('alphabetisch nach Titel, deutsche Sortierung', () => {
    const liste = seenOperaList([], ['zauberflote', 'don-giovanni', 'la-traviata']);
    assert.deepEqual(liste.map(e => e.opera.title), ['Die Zauberflöte', 'Don Giovanni', 'La Traviata']);
});

// ── gesehenIds ───────────────────────────────────────────────────────────
//
// Dieselbe Definition, nur als Menge von Ids: die Form, die der Filter im
// Opernkatalog braucht. Sie baut auf seenOperaList auf, statt die Regel zu
// wiederholen – zwei Definitionen von "gesehen" wären zwei Zahlen, die sich
// widersprechen.

// Zwei Werke, die es im Katalog wirklich gibt.
const [WERK_A, WERK_B] = operas.slice(0, 2).map(o => o.id);

test('gesehenIds zählt geloggte Werke', () => {
    assert.deepEqual([...gesehenIds([besuch(WERK_A)], [])], [WERK_A]);
});

test('gesehenIds zählt auch markierte Werke', () => {
    assert.deepEqual([...gesehenIds([], [WERK_B])], [WERK_B]);
});

test('mehrere Abende zum selben Werk ergeben eine Id', () => {
    assert.deepEqual([...gesehenIds([besuch(WERK_A), besuch(WERK_A)], [WERK_A])], [WERK_A]);
});

test('ohne alles ist die Menge leer', () => {
    assert.equal(gesehenIds([], []).size, 0);
    assert.equal(gesehenIds().size, 0);
});

test('Ids, die der Katalog nicht kennt, fallen heraus', () => {
    // Sonst zählte der Filter ein Werk mit, das er nicht anzeigen kann.
    assert.equal(gesehenIds([besuch('gibt-es-nicht')], ['auch-nicht']).size, 0);
});

test('gesehenIds und seenOperaList sagen dasselbe', () => {
    const besuche = [besuch(WERK_A), besuch(WERK_A)];
    const markiert = [WERK_B];
    assert.deepEqual(
        [...gesehenIds(besuche, markiert)].sort(),
        seenOperaList(besuche, markiert).map(e => e.opera.id).sort());
});

// ── Il trittico und seine Teile (seit 23.12.2026) ────────────────────────

const TEILE = ['il-tabarro', 'suor-angelica', 'gianni-schicchi'];

/** Il trittico steht nur in der Datenbank, nicht in operas.js. */
function mitTrittico(t, pruefung) {
    if (!operas.some(o => o.id === 'il-trittico')) {
        operas.push({ id: 'il-trittico', title: 'Il trittico', composer: 'Giacomo Puccini', acts: 3 });
        t.after(() => operas.splice(operas.findIndex(o => o.id === 'il-trittico'), 1));
    }
    pruefung();
}

test('alle drei Teile ergeben Il trittico, zwei nicht', (t) => mitTrittico(t, () => {
    // Auch an verschiedenen Abenden und auch nur markiert.
    const liste = seenOperaList([besuch('il-tabarro', '2025-09-01'), besuch('suor-angelica', '2026-01-04')], ['gianni-schicchi']);
    const ganz = liste.find(e => e.opera.id === 'il-trittico');
    assert.equal(ganz.ueber, 'alle Teile');
    assert.equal(ganz.abende, 0);
    assert.equal(ganz.markiert, false);
    assert.equal(liste.length, 4);

    assert.equal(seenOperaList(TEILE.slice(0, 2).map(id => besuch(id)), []).length, 2);
}));

test('Il trittico ergibt seine drei Teile', (t) => mitTrittico(t, () => {
    const liste = seenOperaList([besuch('il-trittico')], []);
    assert.deepEqual(liste.map(e => [e.opera.id, e.ueber]).sort(), [
        ['gianni-schicchi', 'mit Il trittico'], ['il-tabarro', 'mit Il trittico'],
        ['il-trittico', ''], ['suor-angelica', 'mit Il trittico'],
    ]);
    assert.ok(gesehenIds([besuch('il-trittico')], []).has('suor-angelica'));
}));

test('was selbst geloggt oder markiert ist, gilt nicht als abgeleitet', (t) => mitTrittico(t, () => {
    const liste = seenOperaList([besuch('il-trittico'), besuch('il-tabarro')], ['suor-angelica']);
    assert.deepEqual(liste.filter(e => e.ueber).map(e => e.opera.id), ['gianni-schicchi']);
    assert.equal(abgeleitetGesehen(['il-trittico', ...TEILE]).size, 0);
}));

// ── Was ein Abend ist (seit 23.12.2026) ──────────────────────────────────

test('mehrere Werke an einem Abend sind ein Abend, wenn ein Einakter dabei ist', () => {
    assert.equal(abendZahl(TEILE.map(id => besuch(id))), 1);
    // Pagliacci hat zwei Akte, Cavalleria rusticana einen.
    assert.equal(abendZahl([besuch('cavalleria-rusticana'), besuch('pagliacci')]), 1);
});

test('zwei abendfüllende Opern am selben Tag bleiben zwei Abende', () => {
    assert.equal(abendZahl([besuch('haensel-gretel'), besuch('tosca')]), 2);
});

test('anderer Tag, anderes Haus oder dasselbe Werk noch einmal: eigener Abend', () => {
    assert.equal(abendZahl([besuch('il-tabarro', '2025-09-01'), besuch('gianni-schicchi', '2025-09-02')]), 2);
    assert.equal(abendZahl([besuch('il-tabarro'), { ...besuch('gianni-schicchi'), houseId: 'semperoper' }]), 2);
    assert.equal(abendZahl([besuch('il-tabarro'), besuch('il-tabarro')]), 2);
    // Nachmittags und abends dieselben drei Einakter: zwei Abende zu je drei.
    const doppelt = [...TEILE, ...TEILE].map(id => besuch(id));
    assert.deepEqual(alsAbende(doppelt).map(a => a.length), [3, 3]);
});

test('die Zahl der Abende hängt nicht von der Reihenfolge ab', () => {
    const tag = ['haensel-gretel', 'tosca', 'il-tabarro'].map(id => besuch(id));
    assert.equal(abendZahl(tag), abendZahl([...tag].reverse()));
});

test('Zeilen aus der Datenbank und lückenhafte Besuche', () => {
    const zeilen = TEILE.map(id => ({ opera_id: id, house_id: 'semperoper', date: '2026-12-13T00:00:00Z' }));
    assert.equal(abendZahl(zeilen), 1);
    // Ohne Haus oder Datum lässt sich nichts zusammenlegen.
    assert.equal(abendZahl([{ operaId: 'il-tabarro' }, { operaId: 'gianni-schicchi' }, null]), 3);
    assert.equal(abendZahl(undefined), 0);
});

test('jeAbend nennt ein Merkmal je Abend nur einmal', () => {
    assert.deepEqual(jeAbend([...TEILE.map(id => besuch(id)), besuch('tosca', '2025-10-01')], v => v.houseId),
        ['bayerische-staatsoper', 'bayerische-staatsoper']);
});
