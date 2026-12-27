// Listen von Abenden (seit 15.12.2026): anlegen über die Suche, ansehen,
// ergänzen, streichen – und wie eine fremde Liste aussieht.
//
// Der Anlass: "Alle Kosky-Inszenierungen, die ich 2026 sehe oder gesehen
// habe" (Jonas, 15.12.2026). Deshalb sucht der erste Test genau so.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase, vorhangAuf } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';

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

const UID = '11111111-1111-1111-1111-111111111111';
const FREMD = '22222222-2222-2222-2222-222222222222';
const heute = new Date();
const iso = tage => { const d = new Date(heute); d.setDate(d.getDate() + tage); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const besuch = (id, opera_id, house_id, date, mehr = {}) => ({
    id, user_id: UID, opera_id, house_id, date, rating: 4, review: '', conductor: '', director: '', cast_list: '',
    created_at: `${date}T20:00:00Z`, ...mehr,
});
const BESUCHE = [
    besuch('v-tosca', 'tosca', 'semperoper', '2026-03-01', { director: 'Barrie Kosky' }),
    besuch('v-carmen', 'carmen', 'komische-oper-berlin', '2026-05-01', { director: 'Barrie Kosky' }),
    besuch('v-salome', 'salome', 'oper-leipzig', '2026-06-01', { director: 'Jemand anderes' }),
];
// Vorgemerkt, noch ohne eigene Angaben – die Regie steht nur beim Haus.
const PLAN_DATUM = iso(20);
const PLAENE = [{ id: 'p-boheme', user_id: UID, opera_id: 'la-boheme', house_id: 'komische-oper-berlin', datum: PLAN_DATUM, zeit: '19:30' }];
const HAUS_ANGABEN = { abende: { [`la-boheme|${PLAN_DATUM}`]: { regie: 'Barrie Kosky', dirigent: 'James Gaffigan', besetzung: [] } } };

const K = (w, h, d) => `${w}|${h}|${d}`;
const K_TOSCA = K('tosca', 'semperoper', '2026-03-01');
const K_CARMEN = K('carmen', 'komische-oper-berlin', '2026-05-01');
const K_BOHEME = K('la-boheme', 'komische-oper-berlin', PLAN_DATUM);

const liste = (id, items, mehr = {}) => ({
    id, user_id: UID, name: 'Kosky', description: '', type: 'abende', items, is_public: true,
    created_at: '2026-12-15T10:00:00Z', ...mehr,
});

async function oeffne(hash, { besuche = BESUCHE, plaene = PLAENE, listen = [], kontext = {}, abgemeldet = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, ...kontext });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([b, g, l, ab]) => {
        window.__besucheVorgabe = b; window.__geplantVorgabe = g; window.__listsVorgabe = l;
        if (ab) window.__ohneSitzungVorgabe = true;
    }, [besuche, plaene, listen, abgemeldet]);
    await ersetzeSupabase(p);
    // Angaben der Häuser fest: nur die Komische Oper kennt den vorgemerkten
    // Abend. Nach ersetzeSupabase, das sie sonst alle mit 404 beantwortet –
    // die zuletzt angelegte Route gewinnt.
    await p.route('**/daten/besetzung/*.json', r => (r.request().url().includes('komische-oper-berlin')
        ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(HAUS_ANGABEN) })
        : r.fulfill({ status: 404, body: '' })));
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    // Erst wenn Abende und Pläne aus der "Cloud" da sind, gibt es etwas zu wählen.
    await p.waitForFunction(n => import('/src/store/store.js').then(m => m.store.getAllVisits().length === n),
        abgemeldet ? 0 : besuche.filter(b => b.user_id === UID).length);
    return { ctx, p, fehler };
}

const listenZeile = p => p.evaluate(() => window.__lists.find(l => l.type === 'abende'));

test('Liste von Abenden anlegen: "Kosky" findet geloggte und vorgemerkte, alle auf einmal hinzufügen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/lists');
    try {
        await p.click('.create-list-btn');
        await p.fill('#listName', 'Kosky 2026');
        await p.selectOption('#listType', 'abende');
        assert.equal(await p.locator('#katalogSuche').isHidden(), true);
        await p.fill('#abendSuche', 'kosky');
        // Der vorgemerkte Abend kommt dazu, sobald die Angaben des Hauses da sind.
        await p.waitForFunction(() => document.querySelector('#abendTrefferZahl')?.textContent === '3 Abende');
        const titel = await p.locator('.abend-wahl__titel').allTextContents();
        assert.deepEqual(titel, ['Tosca', 'Carmen', 'La Bohème']);
        assert.match(await p.locator('.abend-wahl__zeile').last().innerText(), /Regie: Barrie Kosky[\s\S]*vorgemerkt/);

        await p.click('#abendAlleBtn');
        assert.equal(await p.locator('#selectedItems .tag').count(), 3);
        assert.equal((await p.locator('.abend-wahl__leer').innerText()).trim(), 'Alle passenden Abende stehen schon in der Liste.');
        assert.equal(await p.locator('#abendAlleBtn').isVisible(), false);

        // Einen wieder herausnehmen: er steht dann wieder zur Wahl.
        await p.locator('#selectedItems .tag', { hasText: 'Carmen' }).locator('.tag__remove').click();
        assert.equal(await p.locator('#selectedItems .tag').count(), 2);
        assert.deepEqual(await p.locator('.abend-wahl__titel').allTextContents(), ['Carmen']);

        await p.click('#saveListBtn');
        await p.waitForFunction(() => window.__lists.some(l => l.type === 'abende'));
        const zeile = await listenZeile(p);
        assert.equal(zeile.name, 'Kosky 2026');
        assert.deepEqual(zeile.items, [K_TOSCA, K_BOHEME]);

        // Die Karte in der Übersicht nennt Werk und Datum.
        await p.waitForSelector('.list-card .list-card__item');
        assert.deepEqual(await p.locator('.list-card__item').allTextContents().then(t => t.map(s => s.trim())),
            ['Tosca, 1. März 2026', `La Bohème, ${await p.evaluate(d => import('/src/utils.js').then(m => m.datumKurz(d)), PLAN_DATUM)}`]);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('eine Liste von Abenden: nach Datum, gesehen mit Sternen, vorgemerkt, Regie – und einen streichen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/list/l-abende', { listen: [liste('l-abende', [K_BOHEME, K_CARMEN, K_TOSCA])] });
    try {
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 3);
        assert.deepEqual(await p.locator('.list-detail-card--abend .list-detail-card__title').allTextContents(), ['Tosca', 'Carmen', 'La Bohème']);
        const erste = p.locator('.list-detail-card--abend').first();
        assert.match(await erste.locator('.list-detail-card__status').innerText(), /gesehen ★★★★☆/);
        assert.match(await erste.innerText(), /Regie: Barrie Kosky/);
        assert.equal(await erste.locator('a[href="#/visit/v-tosca"]').count(), 1);
        // Der vorgemerkte: Regie und Dirigat vom Haus, nachgeladen.
        const letzte = p.locator('.list-detail-card--abend').last();
        assert.equal((await letzte.locator('.list-detail-card__status').innerText()).trim(), 'vorgemerkt');
        await p.waitForFunction(() => /Dirigat: James Gaffigan/.test(document.querySelectorAll('.list-detail-card--abend')[2]?.innerText || ''));
        assert.equal(await letzte.locator('a[href^="#/visit/"]').count(), 0);
        // Nur die drei Abende – keine Karten als Werk oder Haus dazu.
        assert.equal(await p.locator('.list-detail-card').count(), 3);

        await p.locator('.list-detail-card--abend', { hasText: 'Carmen' }).locator('.list-detail-card__remove').click();
        await p.waitForFunction(() => window.__lists[0].items.length === 2);
        assert.deepEqual((await listenZeile(p)).items, [K_BOHEME, K_TOSCA]);
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 2);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Abende hinzufügen: nur was noch fehlt, Knopf zählt mit', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/list/l-abende', { listen: [liste('l-abende', [K_TOSCA])] });
    try {
        await p.waitForSelector('#abendeHinzufuegenBtn');
        await p.click('#abendeHinzufuegenBtn');
        await p.waitForSelector('.modal .abend-wahl');
        await p.waitForFunction(() => document.querySelector('#abendTrefferZahl')?.textContent === '3 Abende');
        assert.deepEqual(await p.locator('.abend-wahl__titel').allTextContents(), ['Carmen', 'Salome', 'La Bohème']);
        assert.equal(await p.locator('#abendeUebernehmenBtn').isDisabled(), true);

        await p.locator('.abend-wahl__zeile', { hasText: 'Salome' }).click();
        assert.equal((await p.locator('#abendeUebernehmenBtn').innerText()).trim(), '1 hinzufügen');
        await p.click('#abendeUebernehmenBtn');
        await p.waitForFunction(() => window.__lists[0].items.length === 2);
        assert.deepEqual((await listenZeile(p)).items, [K_TOSCA, K('salome', 'oper-leipzig', '2026-06-01')]);
        await p.waitForFunction(() => !document.querySelector('.modal .abend-wahl'));
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 2);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('eine fremde Liste von Abenden: lesbar, mit den Bewertungen des Besitzers, ohne Bearbeiten', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const fremdeBesuche = [{ ...besuch('f-tosca', 'tosca', 'semperoper', '2026-03-01', { director: 'Barrie Kosky', rating: 5 }), user_id: FREMD }];
    const { ctx, p, fehler } = await oeffne('#/list/l-fremd', {
        besuche: [...BESUCHE, ...fremdeBesuche],
        listen: [liste('l-fremd', [K_TOSCA, K_BOHEME], { user_id: FREMD, name: 'Fremde Kosky-Liste' })],
    });
    try {
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 2);
        assert.match(await p.locator('.page-header__title').innerText(), /Fremde Kosky-Liste/);
        const erste = p.locator('.list-detail-card--abend').first();
        assert.match(await erste.locator('.list-detail-card__status').innerText(), /gesehen ★★★★★/);
        assert.equal(await p.locator('#abendeHinzufuegenBtn').count(), 0);
        assert.equal(await p.locator('.list-detail-card__remove').count(), 0);
        // Kommentieren geht wie bei jeder Liste.
        assert.equal(await p.locator('#submitCommentBtn').count(), 1);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

// Alle kommenden Abende mit einem Klick in den Kalender (src/listenKalender.js).
const K_SALOME_SPAETER = K('salome', 'oper-leipzig', iso(40));

test('Kalender: eine Datei mit allen kommenden Abenden, gesehene bleiben draußen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/list/l-abende', { listen: [liste('l-abende', [K_TOSCA, K_BOHEME, K_SALOME_SPAETER])] });
    try {
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 3);
        assert.equal((await p.locator('#abendeKalenderBtn').innerText()).trim(), 'Alle 2 in den Kalender');
        // Die Regie des vorgemerkten Abends kommt vom Haus – erst danach klicken.
        await p.waitForFunction(() => /Dirigat: James Gaffigan/.test(document.body.innerText));
        const [download] = await Promise.all([p.waitForEvent('download'), p.click('#abendeKalenderBtn')]);
        assert.equal(download.suggestedFilename(), 'opernlog-kosky.ics');
        const fs = await import('node:fs');
        const ics = fs.readFileSync(await download.path(), 'utf8').replace(/\r\n /g, '');
        assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
        assert.match(ics, new RegExp(`^UID:la-boheme-komische-oper-berlin-${PLAN_DATUM}@`, 'm'));
        assert.match(ics, /^UID:salome-oper-leipzig-/m);
        assert.doesNotMatch(ics, /UID:tosca-/);
        assert.match(ics, /Regie: Barrie Kosky/);
        assert.match(ics, /^X-WR-CALNAME:Kosky/m);
        await p.waitForSelector('.toast', { hasText: 'Kalenderdatei mit 2 Abenden erstellt' });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Kalender auf dem iPhone: die Datei kommt vom Server, sonst landete sie in "Dateien"', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ID = 'dddddddd-1111-4000-8000-000000000001';
    const { ctx, p, fehler } = await oeffne(`#/list/${ID}`, {
        listen: [liste(ID, [K_TOSCA, K_BOHEME])],
        kontext: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
    });
    try {
        await p.waitForSelector('#abendeKalenderBtn');
        assert.equal((await p.locator('#abendeKalenderBtn').innerText()).trim(), 'In den Kalender');
        // 204: der Browser bleibt auf der Seite, wie Safari mit dem Termin darüber.
        const geoeffnet = [];
        await p.route('**/*.ics', r => { geoeffnet.push(r.request().url()); return r.fulfill({ status: 204 }); });
        await p.click('#abendeKalenderBtn');
        await p.waitForTimeout(300);
        assert.equal(geoeffnet.length, 1);
        assert.ok(geoeffnet[0].endsWith(`/liste/${ID}/kalender.ics`), geoeffnet[0]);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Kalender: ohne kommende Abende kein Knopf', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/list/l-abende', { listen: [liste('l-abende', [K_TOSCA, K_CARMEN])] });
    try {
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 2);
        assert.equal(await p.locator('#abendeKalenderBtn').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Kalender auch abgemeldet: eine fremde Liste von Abenden, ohne Konto', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/list/l-fremd', {
        abgemeldet: true,
        listen: [liste('l-fremd', [K_TOSCA, K_SALOME_SPAETER], { user_id: FREMD, name: 'Fremde Liste' })],
    });
    try {
        await p.waitForFunction(() => document.querySelectorAll('.list-detail-card--abend').length === 2);
        assert.equal(await p.locator('#abendeHinzufuegenBtn').count(), 0);
        assert.equal((await p.locator('#abendeKalenderBtn').innerText()).trim(), 'In den Kalender');
        const [download] = await Promise.all([p.waitForEvent('download'), p.click('#abendeKalenderBtn')]);
        assert.equal(download.suggestedFilename(), 'opernlog-fremde-liste.ics');
        const fs = await import('node:fs');
        const ics = fs.readFileSync(await download.path(), 'utf8');
        assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
        assert.match(ics, /^UID:salome-oper-leipzig-/m);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
