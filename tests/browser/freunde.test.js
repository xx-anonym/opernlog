// Die Seite Freunde (seit 1.12.2026 ohne Reiter): oben die offenen Anfragen,
// erhaltene wie gesendete, darunter die Freunde.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

const ICH = '11111111-1111-1111-1111-111111111111';
const ANNA = '22222222-2222-2222-2222-222222222222';
const BERT = '33333333-3333-3333-3333-333333333333';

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

const profil = (id, name) => ({ id, username: name, avatar_initials: name.slice(0, 2).toUpperCase(), avatar_icon: null });
const ANFRAGEN = [
    { id: 'aaaaaaaa-0000-4000-8000-000000000001', sender_id: ANNA, receiver_id: ICH, status: 'pending',
        created_at: new Date(Date.now() - 3 * 3600e3).toISOString(), profiles: profil(ANNA, 'Anna') },
    { id: 'aaaaaaaa-0000-4000-8000-000000000002', sender_id: ICH, receiver_id: BERT, status: 'pending',
        created_at: new Date(Date.now() - 2 * 86400e3).toISOString(), profiles: profil(BERT, 'Bert') },
];

async function freunde({ anfragen = ANFRAGEN, vorher = {} } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([a, v]) => { window.__anfragenVorgabe = a; Object.assign(window, v); }, [anfragen, vorher]);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html#/community`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    await p.waitForSelector('.page--community .community-actions', { timeout: 15000 });
    return { ctx, p, fehler };
}

test('ohne Reiter; erhaltene und gesendete Anfragen stehen oben', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await freunde();
    try {
        assert.equal(await p.locator('.community-tabs').count(), 0, 'die Reiter Feed und Einladen sind weg');
        await p.waitForSelector('.friend-requests-section--erhalten:not([hidden]) .friend-request-card');
        await p.waitForSelector('.friend-requests-section--gesendet:not([hidden]) .friend-request-card');
        assert.equal(await p.textContent('.friend-requests-section--erhalten .friend-request-card__name'), 'Anna');
        assert.equal(await p.textContent('.friend-requests-section--gesendet .friend-request-card__name'), 'Bert');
        assert.equal(await p.textContent('.friend-requests-section--gesendet .friend-requests-section__badge'), '1');
        // Reihenfolge: Anfragen, dann der Einladen-Knopf.
        const oben = await p.$eval('.friend-requests-section--gesendet', el =>
            !!(el.compareDocumentPosition(document.querySelector('.community-actions')) & Node.DOCUMENT_POSITION_FOLLOWING));
        assert.ok(oben, 'die Anfragen stehen über dem Einladen-Knopf');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('eine gesendete Anfrage lässt sich zurückziehen', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await freunde();
    try {
        await p.click('.friend-requests-section--gesendet [data-zurueck]');
        await p.waitForSelector('.friend-requests-section--gesendet', { state: 'hidden' });
        assert.equal(await p.evaluate(() => window.__anfragen.some(a => a.sender_id === '11111111-1111-1111-1111-111111111111')), false);
        // Die erhaltene bleibt.
        assert.equal(await p.isVisible('.friend-requests-section--erhalten'), true);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('scheitert das Zurückziehen, bleibt die Anfrage stehen und es gibt eine Meldung', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await freunde({ vorher: { __anfrageFehler: 'kaputt' } });
    try {
        await p.click('.friend-requests-section--gesendet [data-zurueck]');
        await p.waitForSelector('.toast', { timeout: 5000 });
        assert.match(await p.locator('.toast').first().innerText(), /nicht zurückziehen/);
        assert.equal(await p.locator('.friend-requests-section--gesendet .friend-request-card').count(), 1);
        assert.equal(await p.isEnabled('.friend-requests-section--gesendet [data-zurueck]'), true);
    } finally { await ctx.close(); }
});

test('ohne offene Anfragen bleiben beide Abschnitte unsichtbar', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await freunde({ anfragen: [] });
    try {
        await p.waitForTimeout(500);
        assert.equal(await p.isHidden('.friend-requests-section--erhalten'), true);
        assert.equal(await p.isHidden('.friend-requests-section--gesendet'), true);
    } finally { await ctx.close(); }
});

test('die Startseite zeigt erhaltene Anfragen weiter, gesendete nicht', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await freunde();
    try {
        await p.evaluate(() => { location.hash = '#/'; });
        await p.waitForSelector('.page--home .friend-requests-section--erhalten:not([hidden]) .friend-request-card');
        assert.equal(await p.locator('.page--home .friend-requests-section--gesendet').count(), 0);
    } finally { await ctx.close(); }
});

test('der QR-Knopf zeigt die Einladung bildschirmfüllend; Antippen schließt', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await freunde({ anfragen: [] });
    try {
        await p.click('#einladungQrBtn');
        await p.waitForSelector('.qr-fenster svg');
        const lage = await p.$eval('.qr-fenster', el => {
            const r = el.getBoundingClientRect();
            return { breit: r.width, hoch: r.height, farbe: getComputedStyle(el).backgroundColor, link: el.dataset.link };
        });
        assert.deepEqual({ breit: lage.breit, hoch: lage.hoch }, { breit: 390, hoch: 844 }, 'nicht bildschirmfüllend');
        assert.equal(lage.farbe, 'rgb(26, 5, 10)');
        assert.match(lage.link, /#\/invite\/[A-Za-z0-9]+$/);
        // Über der Leiste unten.
        assert.equal(await p.evaluate(() => {
            const r = document.querySelector('.tab-leiste')?.getBoundingClientRect();
            return !r || document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest('.qr-fenster') !== null;
        }), true, 'die Leiste liegt über dem Code');

        // Nach dem Drehen passt das Bühnenbild wieder genau ins Fenster.
        const buehne = () => p.$eval('.qr-fenster svg', el => { const r = el.getBoundingClientRect(); return [r.width, r.height]; });
        assert.deepEqual(await buehne(), [390, 844]);
        await p.setViewportSize({ width: 844, height: 390 });
        await p.waitForFunction(() => document.querySelector('.qr-fenster svg').getBoundingClientRect().height === 390);
        assert.deepEqual(await buehne(), [844, 390]);
        await p.setViewportSize({ width: 390, height: 844 });
        await p.waitForFunction(() => document.querySelector('.qr-fenster svg').getBoundingClientRect().height === 844);

        await p.click('.qr-fenster__code');
        assert.equal(await p.locator('.qr-fenster').count(), 0);

        // Noch einmal: derselbe Link, keine zweite Einladung.
        await p.click('#einladungQrBtn');
        await p.waitForSelector('.qr-fenster svg');
        assert.equal(await p.getAttribute('.qr-fenster', 'data-link'), lage.link);
        assert.equal(await p.evaluate(() => window.__einladungen.length), 1);
        await p.keyboard.press('Escape');
        assert.equal(await p.locator('.qr-fenster').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
