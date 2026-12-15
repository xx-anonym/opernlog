// Eine Liste teilen (seit 15.12.2026): der Knopf auf der Listenseite teilt
// opernlog.de/liste/<id> (api/liste.mjs) – über das Teilen-Menü oder, wo es
// keins gibt, über die Zwischenablage. Private und nur im Gerät gespeicherte
// Listen haben keinen Knopf: den Link könnte niemand öffnen.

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
const LISTE = 'cccccccc-1111-4000-8000-000000000001';

const liste = (mehr = {}) => ({
    id: LISTE, user_id: UID, name: 'Puccini komplett', description: '', type: 'operas', items: ['tosca', 'la-boheme'],
    is_public: true, created_at: '2026-12-15T10:00:00Z', ...mehr,
});

/** @param {'teilen'|'ohne'} menue  mit Teilen-Menü (merkt sich, was es bekam) oder ohne */
async function oeffne(listen, menue = 'teilen') {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    if (menue === 'ohne') await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([l, menue]) => {
        window.__listsVorgabe = l;
        if (menue === 'teilen') {
            window.__geteilt = [];
            Object.defineProperty(navigator, 'share', {
                configurable: true,
                value: async (d) => { window.__geteilt.push({ titel: d.title, url: d.url ?? null, text: d.text ?? null }); },
            });
        } else {
            Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
        }
    }, [listen, menue]);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html#/list/${listen[0].id}`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    await p.waitForSelector('.list-detail-card');
    return { ctx, p, fehler };
}

test('Teilen-Knopf: das Teilen-Menü bekommt Name und Link der Liste', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne([liste()]);
    try {
        await p.click('#listTeilenBtn');
        await p.waitForFunction(() => window.__geteilt.length === 1);
        const [g] = await p.evaluate(() => window.__geteilt);
        assert.deepEqual(g, { titel: 'Puccini komplett', url: `https://opernlog.de/liste/${LISTE}`, text: null });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Teilen-Knopf ohne Teilen-Menü: der Link landet in der Zwischenablage', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne([liste({ type: 'abende', items: ['tosca|semperoper|2026-03-01'] })], 'ohne');
    try {
        await p.click('#listTeilenBtn');
        await p.waitForSelector('.toast', { hasText: 'Link zur Liste kopiert' });
        assert.match(await p.locator('.toast').first().innerText(), /Link zur Liste kopiert/);
        assert.equal(await p.evaluate(() => navigator.clipboard.readText()), `https://opernlog.de/liste/${LISTE}`);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('private Listen und solche nur im Gerät haben keinen Teilen-Knopf', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    for (const l of [liste({ is_public: false }), liste({ id: 'nur-im-geraet' })]) {
        const { ctx, p, fehler } = await oeffne([l]);
        try {
            assert.equal(await p.locator('#listTeilenBtn').count(), 0, l.id);
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    }
});
