// Nach "Zurück" sieht eine Seite aus, wie man sie verlassen hat – auch wenn
// das iPhone die App zwischendurch neu geladen hat.
//
// Der Router baut jede Seite neu. Was eine Seite sich nicht merkt, ist dann
// weg; Jonas fiel das erst bei "Aktuelle Termine" auf (18.12.2026), eine
// Durchsicht fand elf weitere Stellen (22.12.2026). Jeder Fall hier stellt
// etwas ein, geht weiter, kommt zurück, und dann noch einmal mit einem
// Neuladen dazwischen. "In der Nähe" steht in naehe.test.js, die
// Scrollposition in scrollposition.test.js.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';
const OPT = { skip: fehltPlaywright, timeout: 60000 };

let browser, server;

before(async () => {
    if (!pw) return;
    server = await starteServer();
    browser = await starteBrowser(pw.chromium);
}, { timeout: 120000 });

after(async () => {
    await browser?.close();
    await server?.schliessen();
});

const ICH = '11111111-1111-1111-1111-111111111111';
const FREUND = '22222222-2222-2222-2222-222222222222';
const id = (n) => `aaaaaaaa-1111-4000-8000-${String(n).padStart(12, '0')}`;

const besuch = (n, user, werk, datum, rating) => ({
    id: id(n), user_id: user, opera_id: werk, house_id: 'semperoper', date: datum, rating,
    profiles: { id: user, username: user === FREUND ? 'Freundin' : 'Testnutzer', avatar_initials: 'XX', avatar_icon: null },
});
const EIGENE = [
    besuch(1, ICH, 'tosca', '2024-03-01', 3),
    besuch(2, ICH, 'aida', '2025-04-01', 5),
    besuch(3, ICH, 'ring-walkuere', '2026-05-01', 4),
];
const LISTEN = [ICH, FREUND].map((user, i) => ({
    id: id(100 + i), user_id: user, name: `Liste ${i + 1}`, description: '', type: 'custom', is_public: true, items: [{ type: 'opera', id: 'tosca' }],
}));
const INDEX = { stand: '2026-12-01', personen: [{ id: 'olena-tokar', name: 'Olena Tokar', abende: [['2099-01-03', 'carmen', 'oper-leipzig', 'Micaëla']] }] };

async function oeffne(hash, { besuche = EIGENE } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([b, l, f]) => {
        window.__besucheVorgabe = b;
        window.__listsVorgabe = l;
        window.__followsVorgabe = f;
    }, [besuche, LISTEN, [{ follower_id: ICH, following_id: FREUND }]]);
    await p.route('**/person/personen.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INDEX) }));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    await p.waitForFunction(() => window.__unterwegs === 0);
    return { ctx, p, fehler };
}

const adresse = (p) => p.evaluate(() => location.hash || '#/');

/** Per Link auf eine Seite, wie ein Tipp: ein neuer Eintrag im Verlauf. */
async function gehe(p, hash) {
    const vorher = await p.evaluate(() => history.state?.opernlogTiefe);
    await p.evaluate(h => { location.hash = h; }, hash);
    await p.waitForFunction(t => history.state?.opernlogTiefe === t + 1, vorher);
}

async function zurueck(p, ziel) {
    await p.goBack();
    await p.waitForFunction(h => (location.hash || '#/') === h, ziel);
}

/**
 * `da` wartet auf die Seite, wie man sie verlassen hat (und scheitert sonst):
 * einmal nach Zurück, einmal nach Zurück mit Neuladen dazwischen.
 */
async function bleibtNachZurueck(p, da) {
    const hier = await adresse(p);
    await da();
    await gehe(p, '#/houses');
    await p.waitForSelector('.house-card');
    await zurueck(p, hier);
    await da();
    await gehe(p, '#/houses');
    await p.waitForSelector('.house-card');
    await p.reload();
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    await zurueck(p, hier);
    await da();
}

/** Wartet, bis das erste <details> zu dieser Auswahl offen und gemerkt ist. */
const offen = (p, wahl, speicher) => p.waitForFunction(
    ([w, s]) => document.querySelector(w)?.open && (sessionStorage.getItem(s) || '[]') !== '[]', [wahl, speicher], { timeout: 5000 });

test('Tagebuch: Suche, Jahr und Sortierung bleiben – neu geöffnet steht alles da', OPT, async () => {
    const { ctx, p, fehler } = await oeffne('#/diary');
    const werte = (soll) => p.waitForFunction(s => {
        const w = i => document.querySelector(i)?.value;
        return [w('#diarySearch'), w('#diaryYear'), w('#diarySort')].join('|') === s
            && document.querySelectorAll('.diary-entry').length === (s === '||date-desc' ? 3 : 1);
    }, soll, { timeout: 5000 });
    try {
        await p.waitForSelector('.diary-entry');
        await p.fill('#diarySearch', 'verdi');
        await p.selectOption('#diaryYear', '2025');
        await p.selectOption('#diarySort', 'rating-desc');
        await bleibtNachZurueck(p, () => werte('verdi|2025|rating-desc'));
        // Etwa nach dem Loggen: ein Filter von vorhin verdeckte den neuen Abend.
        await gehe(p, '#/houses');
        await gehe(p, '#/diary');
        await werte('||date-desc');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Personen: der Suchtext und seine Treffer bleiben', OPT, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen');
    try {
        await p.fill('#personenSuche', 'tokar');
        await bleibtNachZurueck(p, async () => {
            await p.waitForSelector('#personenTreffer .personen-zeile', { timeout: 5000 });
            assert.equal(await p.inputValue('#personenSuche'), 'tokar');
            assert.equal(await p.locator('#personenAbschnitte').isVisible(), false);
        });
        // Gelöscht bleibt gelöscht.
        await p.click('#personenSuche + .leerbar__knopf');
        await gehe(p, '#/houses');
        await zurueck(p, '#/personen');
        await p.waitForSelector('#personenSuche');
        assert.equal(await p.inputValue('#personenSuche'), '');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('eigenes Profil: der Reiter "Listen" bleibt', OPT, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile');
    try {
        await p.click('.tab[data-tab="lists"]');
        await bleibtNachZurueck(p, async () => {
            await p.waitForSelector('.tab--active[data-tab="lists"]', { timeout: 5000 });
            await p.waitForSelector('#tabContent .list-card', { timeout: 5000 });
        });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('fremdes Profil: Reiter und aufgeklappte Sammlung bleiben', OPT, async () => {
    const { ctx, p, fehler } = await oeffne(`#/profile/${FREUND}`, { besuche: [...EIGENE, besuch(9, FREUND, 'ring-walkuere', '2026-04-01', 5)] });
    const zeile = '.profil-sammlungen details.sammlung__zeile';
    try {
        await p.click(`${zeile} summary`);
        await p.click('.tab[data-cloud-tab="lists"]');
        await bleibtNachZurueck(p, async () => {
            await offen(p, zeile, 'opernlog:offeneProfilSammlungen');
            await p.waitForSelector('.tab--active[data-cloud-tab="lists"]', { timeout: 5000 });
            assert.equal(await p.locator('#cloudTabLists').isVisible(), true);
            assert.equal(await p.locator('#cloudTabReviews').isVisible(), false);
        });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Sammlungen: Aufgeklapptes bleibt offen, Zugeklapptes zu – auch nach einem Sprung', OPT, async () => {
    const { ctx, p, fehler } = await oeffne('#/sammlungen/ring');
    try {
        // Der Link klappt den Ring auf; hier wird er wieder zugeklappt und
        // eine andere Sammlung geöffnet.
        await offen(p, '#sammlung-ring', 'opernlog:offeneSammlungen');
        const andere = await p.$$eval('details.sammlung__zeile', ds => ds.map(d => d.id).find(i => i !== 'sammlung-ring'));
        assert.ok(andere, 'nur eine Sammlung begonnen');
        await p.click('#sammlung-ring summary');
        await p.click(`#${andere} summary`);
        await p.waitForFunction(a => JSON.stringify([a.replace('sammlung-', '')]) === sessionStorage.getItem('opernlog:offeneSammlungen'), andere);
        await bleibtNachZurueck(p, async () => {
            await offen(p, `#${andere}`, 'opernlog:offeneSammlungen');
            assert.equal(await p.$eval('#sammlung-ring', d => d.open), false);
        });
        // Ein neuer Tipp auf den Link klappt ihn wieder auf.
        await gehe(p, '#/houses');
        await gehe(p, '#/sammlungen/ring');
        await offen(p, '#sammlung-ring', 'opernlog:offeneSammlungen');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

for (const [seite, hash] of [['Startseite', '#/'], ['Opernwerke', '#/operas']]) {
    test(`${seite}: in "Was dir noch fehlt" bleibt der Komponist aufgeklappt`, OPT, async () => {
        const { ctx, p, fehler } = await oeffne(hash);
        const zeile = '.blindspots details.sammlung__zeile';
        try {
            if (hash === '#/operas') await p.click('details.blindspots > summary');
            await p.click(`${zeile} summary`);
            await bleibtNachZurueck(p, () => offen(p, zeile, 'opernlog:offeneKomponisten'));
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    });
}

test('Werkseite: "Handlung, Musik & Wissenswertes" bleibt offen, nur bei diesem Werk', OPT, async () => {
    const { ctx, p, fehler } = await oeffne('#/opera/tosca');
    try {
        await p.click('.werk-text summary');
        await bleibtNachZurueck(p, () => offen(p, '.werk-text', 'opernlog:offeneWerktexte'));
        await gehe(p, '#/opera/aida');
        await p.waitForSelector('.werk-text[data-merken="aida"]');
        assert.equal(await p.$eval('.werk-text', d => d.open), false);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Startseite: nach "Weitere Abende anzeigen" sind Karten und Stelle wieder da', OPT, async () => {
    const zwoelf = Array.from({ length: 12 }, (_, i) => besuch(50 + i, FREUND, 'la-traviata', `2026-05-${String(i + 1).padStart(2, '0')}`, 4));
    const { ctx, p, fehler } = await oeffne('#/', { besuche: [...EIGENE, ...zwoelf] });
    const karten = (n) => p.waitForFunction(n => document.querySelectorAll('.feed-list .review-card').length === n, n, { timeout: 5000 });
    try {
        await karten(5);
        await p.click('.feed-mehr');
        await karten(12);
        await p.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
        await bleibtNachZurueck(p, async () => {
            await karten(12);
            await p.waitForFunction(() => Math.abs(window.scrollY - 2000) <= 4, null, { timeout: 6000 });
        });
        await gehe(p, '#/houses');
        await gehe(p, '#/');
        await karten(5);
        assert.equal(await p.evaluate(() => window.scrollY), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
