// Il trittico und seine drei Teile (seit 23.12.2026): was zusammen gesehen
// wurde, gilt überall als gesehen, und drei Einakter an einem Abend sind ein
// Abend – auf der Startseite, im Profil, im Tagebuch, auf der Personenseite
// und im Rückblick dieselbe Zahl.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';
import { STUB } from './supabaseStub.js';

const ICH = '11111111-1111-1111-1111-111111111111';
const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';

// Il trittico steht in der Datenbank, nicht in operas.js.
const TRITTICO = {
    id: 'il-trittico', title: 'Il trittico', composer: 'Giacomo Puccini', year_composed: 1918, acts: 3,
    genre: 'Opernzyklus', language: 'Italienisch', librettist: '', description: '', andere_titel: [], image: null,
};
const MIT_TRITTICO = STUB.replace('catalog_operas: []', `catalog_operas: [${JSON.stringify(TRITTICO)}]`);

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

const abend = (i, werk, haus, datum, besetzung = '') => ({
    id: `aaaaaaaa-1111-4000-8000-00000000000${i}`, user_id: ICH, opera_id: werk, house_id: haus,
    date: datum, rating: 4, conductor: '', director: '', cast_list: besetzung,
});
const DREI_TEILE = [
    abend(1, 'il-tabarro', 'semperoper', '2026-12-13', 'Stimme Drei (Giorgetta)'),
    abend(2, 'suor-angelica', 'semperoper', '2026-12-13', 'Stimme Drei (Angelica)'),
    abend(3, 'gianni-schicchi', 'semperoper', '2026-12-13', 'Stimme Vier (Lauretta)'),
];
const GANZES = [abend(1, 'il-trittico', 'semperoper', '2026-12-13')];

async function oeffne(besuche, hash) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(v => { window.__besucheVorgabe = v; }, besuche);
    await ersetzeSupabase(p);
    await p.route('**/vendor/supabase-js.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: MIT_TRITTICO }));
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler, geh: h => p.evaluate(ziel => { window.location.hash = ziel; }, h) };
}

/** Wartet, bis der Text der Stelle passt; sagt sonst, was dort steht. */
async function zeigt(p, stelle, muster) {
    const ort = p.locator(stelle).first();
    await ort.waitFor({ timeout: 10000 });
    let text = '';
    for (let i = 0; i < 50; i++) {
        text = (await ort.innerText()).replace(/\s+/g, ' ').trim();
        if (muster.test(text)) return;
        await p.waitForTimeout(100);
    }
    assert.match(text, muster, stelle);
}

test('der Stub kennt Il trittico', () => {
    assert.notEqual(MIT_TRITTICO, STUB);
});

test('drei Teile geloggt: Il trittico gilt als gesehen', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler, geh } = await oeffne(DREI_TEILE, '#/opera/il-trittico');
    await zeigt(p, '.btn--seen-static', /^Alle Teile gesehen$/);

    await geh('#/profile');
    await p.locator('#seenOperasCard').click();
    await zeigt(p, '.modal--active', /Gesehene Werke \(4\).*Il trittico.*alle Teile/);
    assert.deepEqual(fehler, []);
    await ctx.close();
});

test('Il trittico geloggt: jeder Teil gilt als gesehen', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler, geh } = await oeffne(GANZES, '#/opera/il-tabarro');
    await zeigt(p, '.btn--seen-static', /^Gesehen mit Il trittico$/);
    // Ein Werk, das nichts damit zu tun hat, behält seinen Knopf.
    await geh('#/opera/tosca');
    await p.waitForFunction(() => document.querySelector('.page--opera-detail, .page')?.textContent.includes('Tosca'));
    await p.waitForFunction(() => !document.querySelector('.btn--seen-static'));
    assert.deepEqual(fehler, []);
    await ctx.close();
});

test('drei Einakter an einem Abend: überall ein Abend, im Tagebuch drei Einträge', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler, geh } = await oeffne(DREI_TEILE, '#/');
    await zeigt(p, '.feedkopf', /1 Abend 1 Abend insgesamt/);

    await geh('#/diary');
    await zeigt(p, '#diarySubtitle', /^1 Besuch geloggt · 3 Einträge$/);
    assert.equal(await p.locator('.diary-entry').count(), 3);

    await geh('#/profile');
    await zeigt(p, '.stat-card__number', /^1$/);

    await geh('#/person/Stimme%20Drei');
    await zeigt(p, '.person-abende__unter', /^1 Abend an 1 Haus$/);
    assert.equal(await p.locator('.person-abende > li').count(), 2);

    await geh('#/season/2026');
    await zeigt(p, '.page--season, .page', /Abende in der Oper 1 3 Werke · 1 Haus/i);
    assert.deepEqual(fehler, []);
    await ctx.close();
});
