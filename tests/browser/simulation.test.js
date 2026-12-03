// Simulation (src/simulation.js): ein Admin sieht OpernLog aus Sicht eines
// Nutzers – nur lesend, nur in diesem Tab, mit Leiste ganz oben.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

const ICH = '11111111-1111-1111-1111-111111111111';
const ANNA = '22222222-2222-2222-2222-222222222222';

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

const BESUCHE = [
    { id: 'aaaaaaaa-0000-4000-8000-000000000001', user_id: ICH, opera_id: 'carmen', house_id: 'semperoper',
        date: '2026-10-01', rating: 3, created_at: '2026-10-01T20:00:00Z' },
    { id: 'aaaaaaaa-0000-4000-8000-000000000002', user_id: ANNA, opera_id: 'tosca', house_id: 'semperoper',
        date: '2026-09-01', rating: 4, created_at: '2026-09-01T20:00:00Z' },
];

async function oeffne(hash, { admin = true, vorher = null, andenken = [] } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([admin, besuche, andenken]) => {
        window.__istAdminVorgabe = admin;
        window.__fremderNameVorgabe = 'Anna';
        window.__besucheVorgabe = besuche;
        window.__andenkenVorgabe = andenken;
    }, [admin, BESUCHE, andenken]);
    if (vorher) await p.addInitScript(vorher);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

const protokoll = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('stub_simulation') || '[]'));

test('ohne Adminrecht gibt es keinen Knopf "Simulation"', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/profile/${ANNA}`, { admin: false });
    try {
        await p.waitForSelector('#relationshipArea .btn--send-request', { timeout: 15000 });
        await p.waitForFunction(() => window.__adminAbfragen > 0);
        await p.waitForTimeout(200);
        assert.equal(await p.locator('#simulationBtn').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Admin: Simulation zeigt die App aus Sicht des Nutzers, nur lesend, und endet über die Leiste', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/profile/${ANNA}`);
    try {
        // Der Knopf steht neben der Freundschaftsanfrage.
        await p.waitForSelector('.profil-aktionen #simulationBtn', { timeout: 15000 });
        const vorher = await p.evaluate(() => localStorage.getItem('opernlog_data'));
        assert.match(vorher, /Testnutzer/);

        await Promise.all([p.waitForNavigation(), p.click('#simulationBtn')]);
        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.waitForSelector('.simulations-leiste', { timeout: 15000 });
        assert.match(await p.textContent('.simulations-leiste'), /Simulation: Anna/);
        assert.deepEqual(await protokoll(p), [['simulation_beginnen', ANNA]]);
        // Die Leiste steht über der Navigation, nicht darauf.
        const [leiste, nav] = await Promise.all(['.simulations-leiste', '.main-nav'].map(s => p.$eval(s, el => el.getBoundingClientRect())));
        assert.ok(nav.top >= leiste.bottom - 1, `Navigation beginnt bei ${nav.top}, Leiste endet bei ${leiste.bottom}`);

        // Das eigene Profil ist jetzt Annas, das Tagebuch hat ihre Abende.
        await p.evaluate(() => { window.location.hash = '#/profile/user-me'; });
        await p.waitForFunction(() => document.querySelector('.profile-hero__name')?.textContent.trim() === 'Anna', null, { timeout: 15000 });
        await p.evaluate(() => { window.location.hash = '#/diary'; });
        await p.waitForFunction(() => /Tosca/.test(document.querySelector('.main-content')?.textContent || ''), null, { timeout: 15000 });
        assert.doesNotMatch(await p.textContent('.main-content'), /Carmen/);

        // Schreiben ist gesperrt, mit klarer Meldung; Admin ist man in der Simulation nicht.
        const ergebnis = await p.evaluate(async () => {
            const sb = await import('/src/store/supabase.js');
            let meldung = null;
            try { await sb.updateProfile({ bio: 'von der Simulation' }); } catch (e) { meldung = e.userMessage; }
            return { meldung, admin: await sb.istAdmin(), updates: window.__profilUpdate.length };
        });
        assert.deepEqual(ergebnis, { meldung: 'In der Simulation wird nichts gespeichert.', admin: false, updates: 0 });
        // Der lokale Stand des Admins bleibt unangetastet.
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog_data')), vorher);

        // Beenden: zurück auf Annas Profil, als Admin.
        await Promise.all([p.waitForNavigation(), p.click('.simulations-leiste__knopf')]);
        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.waitForSelector('.profil-aktionen #simulationBtn', { timeout: 15000 });
        assert.equal(await p.locator('.simulations-leiste').count(), 0);
        assert.equal(await p.evaluate(() => sessionStorage.getItem('opernlog_simulation')), null);
        assert.deepEqual(await protokoll(p), [['simulation_beginnen', ANNA], ['simulation_beenden', ANNA]]);
        assert.match(p.url(), new RegExp(`#/profile/${ANNA}$`));
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ein selbst gesetzter Eintrag ohne Adminrecht startet keine Simulation', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile/user-me', {
        admin: false,
        vorher: () => sessionStorage.setItem('opernlog_simulation', JSON.stringify({ id: '22222222-2222-2222-2222-222222222222', name: 'Anna' })),
    });
    try {
        await p.waitForFunction(() => document.querySelector('.profile-hero__name')?.textContent.trim() === 'Testnutzer', null, { timeout: 15000 });
        await p.waitForTimeout(300);
        assert.equal(await p.locator('.simulations-leiste').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Momentaufnahmen: der Admin sieht sie wie der Nutzer, aber ohne Hochladen, Freigeben, Löschen', { skip: fehltPlaywright }, async () => {
    const abend = BESUCHE[1].id;
    const privat = { id: 'f1', user_id: ANNA, visit_id: abend, pfad: `${ANNA}/${abend}/f1.jpg`, oeffentlich: false };
    const { ctx, p, fehler } = await oeffne(`#/visit/${abend}`, {
        andenken: [privat],
        vorher: () => {
            sessionStorage.setItem('opernlog_simulation', JSON.stringify({ id: '22222222-2222-2222-2222-222222222222', name: 'Anna' }));
            sessionStorage.setItem('stub_simulation', JSON.stringify([['simulation_beginnen', '22222222-2222-2222-2222-222222222222']]));
        },
    });
    try {
        await p.waitForSelector('.simulations-leiste', { timeout: 15000 });
        await p.waitForSelector('.andenken:not([hidden]) .andenken__foto img', { timeout: 15000 });
        assert.equal(await p.locator('.andenken__neu').count(), 0, 'kein Knopf zum Hochladen');
        assert.equal(await p.evaluate(() => window.__kontingentGefragt || 0), 0, 'die Jahresgrenze des Admins zählt hier nicht');
        // Groß ansehen geht, Freigeben und Löschen gibt es dort nicht.
        await p.click('.andenken__oeffnen');
        await p.waitForSelector('.andenken-gross', { timeout: 5000 });
        assert.equal(await p.locator('.andenken-gross__weg, .andenken-gross__sicht').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
