// Die Seite Einstellungen (seit 1.12.2026). Was darauf steht, prüfen die
// Tests der einzelnen Bereiche (Mitteilungen, E-Mails, Passkeys, Daten,
// Konto löschen); hier geht es um den Weg dorthin und die Anfragen-Wahl.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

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

async function oeffne(hash, vorher = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(v => Object.assign(window, v), vorher);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

test('das Zahnrad im eigenen Profil führt hin; "Profil bearbeiten" hat nur noch das Profil', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile/user-me');
    try {
        await p.waitForSelector('#einstellungenBtn');
        assert.equal(await p.locator('#logoutBtn').count(), 0, 'Abmelden steht noch im Profil');
        await p.click('#editProfileBtn');
        await p.waitForSelector('#editProfileModal', { state: 'visible' });
        for (const sel of ['#editPrivacy', '.mitteilungen', '.mail-einstellungen', '#deleteAccountBtn', '#datenExportBtn']) {
            assert.equal(await p.locator(`#editProfileModal ${sel}`).count(), 0, `${sel} steht noch im Fenster`);
        }
        await p.click('#closeModalBtn');

        await p.click('#einstellungenBtn');
        await p.waitForFunction(() => location.hash === '#/einstellungen');
        await p.waitForSelector('#einstellungen #editPrivacy');
        assert.equal((await p.textContent('.page--einstellungen h1')).trim(), 'Einstellungen');
        // Ohne Einblenden, und unten bleibt "Profil" markiert – beides ließ die Seite beim Öffnen ruckeln.
        assert.equal(await p.locator('.page--einstellungen.fade-in').count(), 0);
        assert.equal(await p.getAttribute('.tab-leiste__punkt[data-page="profile"]', 'aria-current'), 'page');
        for (const sel of ['.mail-einstellungen', '#logoutBtn', '#datenExportBtn', '#deleteAccountBtn']) {
            assert.equal(await p.locator(`#einstellungen ${sel}`).count(), 1, `${sel} fehlt`);
        }
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('wer anfragen darf, wird gleich beim Wählen gespeichert', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/einstellungen');
    try {
        await p.waitForSelector('#editPrivacy:not([disabled])');
        await p.selectOption('#editPrivacy', 'link_only');
        await p.waitForFunction(() => window.__profilUpdate.some(u => u.friend_request_privacy === 'link_only'));
        await p.waitForSelector('#editPrivacy:not([disabled])');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
