// Googles eigener Anmeldeknopf (src/googleKnopf.js, seit 20.11.2026): das
// Fenster sagt "In opernlog.de anmelden" statt der Supabase-Adresse.
//
// Das echte Skript von accounts.google.com lädt kein Test. umgebung.js
// liefert mit { google: true } einen Nachbau, sonst bricht es den Abruf ab –
// dann muss der alte Knopf stehen bleiben.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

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

/** Die Anmeldeseite, direkt eingehängt (wie in anmeldung.test.js). */
async function anmeldeseite({ google, standalone = false }) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    if (standalone) await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await ersetzeSupabase(p, { google });
    await p.goto(`${server.url}/index.html`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await p.evaluate(async () => {
        window.__erfolg = 0;
        const m = await import('/src/pages/Auth.js');
        document.body.innerHTML = '';
        document.body.appendChild(m.AuthPage(() => { window.__erfolg++; }));
    });
    return { ctx, p, fehler };
}

test('Googles Knopf ersetzt den alten und meldet mit Token und Nonce an', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await anmeldeseite({ google: true });
    try {
        await p.waitForSelector('#googleKnopf .gis-nachbau', { timeout: 10000 });
        assert.equal(await p.isVisible('#googleSignInBtn'), false, 'der alte Knopf blieb stehen');

        const gis = await p.evaluate(() => ({ init: window.__gis.at(-1), knopf: window.__gisKnopf }));
        assert.equal(gis.init.client_id, '756834185649-k8pe270rs7bg6ja5fupq1afg84ms8s89.apps.googleusercontent.com');
        assert.equal(gis.init.auto_select, false);
        // Hell und rund (Jonas, 20.11.2026), so breit wie der alte Knopf.
        assert.equal(gis.knopf.theme, 'outline');
        assert.equal(gis.knopf.shape, 'pill');
        assert.equal(gis.knopf.locale, 'de');
        assert.ok(gis.knopf.width >= 200 && gis.knopf.width <= 400);

        await p.click('#googleKnopf .gis-nachbau');
        await p.waitForFunction(() => window.__erfolg === 1);
        const [eingeloest] = await p.evaluate(() => window.__idToken);
        assert.equal(eingeloest.provider, 'google');
        assert.equal(eingeloest.token, 'google-id-token');
        // Google bekam den SHA-256 der Nonce, Supabase die Nonce selbst.
        assert.equal(crypto.createHash('sha256').update(eingeloest.nonce).digest('hex'), gis.init.nonce);

        // Für den nächsten Versuch eine neue Nonce.
        await p.waitForFunction(n => window.__gis.at(-1).nonce !== n, gis.init.nonce);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne Googles Skript bleibt der alte Knopf', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await anmeldeseite({ google: false });
    try {
        await p.waitForTimeout(800);
        assert.equal(await p.isVisible('#googleSignInBtn'), true);
        assert.equal(await p.isVisible('#googleKnopf'), false);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('auf dem iPhone-Home-Bildschirm bleibt der alte Knopf', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await anmeldeseite({ google: true, standalone: true });
    try {
        await p.waitForTimeout(800);
        assert.equal(await p.isVisible('#googleSignInBtn'), true);
        assert.equal(await p.evaluate(() => window.__gis), undefined, 'Googles Skript wurde trotzdem benutzt');
    } finally { await ctx.close(); }
});

// ── Neue Konten: erst der Name, dann die App ─────────────────────────────
//
// Der Knopf meldet ohne Neuladen an, und nach dem Namen fragte nur der Start.
// Im Dezember 2026 trugen zwei neue Konten deshalb den Namen aus ihrem
// Google-Konto, ohne je gefragt worden zu sein.

/** Die ganze App, abgemeldet, mit Googles Knopf. */
async function app(hash, { unfertig = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(u => {
        window.__ohneSitzungVorgabe = true;
        window.__profilUnfertigVorgabe = u;
        window.__einladerVorgabe = '22222222-2222-2222-2222-222222222222';
        window.__fremderNameVorgabe = 'Jonas';
        // Das Karussell gehört nicht hierher.
        localStorage.setItem('opernlog:willkommenGesehen:11111111-1111-1111-1111-111111111111', '1');
    }, unfertig);
    await ersetzeSupabase(p, { google: true });
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    await p.click('#googleKnopf .gis-nachbau', { timeout: 15000 });
    return { ctx, p, fehler };
}

async function nameWaehlen(p) {
    await p.waitForSelector('.profile-setup-page', { timeout: 10000 });
    await p.fill('#setupUsername', 'Opernfan42');
    await p.click('#profileSetupForm button[type="submit"]');
    await p.waitForSelector('.profile-setup-page', { state: 'detached', timeout: 10000 });
    assert.equal(await p.evaluate(() => window.__profilGespeichert?.username), 'Opernfan42');
}

test('neu mit Google: erst den Namen wählen, dann die Startseite – Zurück überspringt das nicht', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await app('#/auth');
    try {
        await p.waitForSelector('.profile-setup-page', { timeout: 10000 });
        assert.equal(await p.locator('.tab-leiste').count(), 0, 'die Leiste führt an der Frage vorbei');
        assert.equal(await p.evaluate(() => document.activeElement?.tagName), 'H1', 'der neue Schritt hat den Fokus nicht');

        // Ein Seitenwechsel im Hintergrund (Zurück) nimmt die Frage nicht weg.
        await p.evaluate(() => { location.hash = '#/operas'; });
        await p.waitForTimeout(300);
        assert.equal(await p.isVisible('.profile-setup-page'), true);
        await p.evaluate(() => { location.hash = '#/auth'; });

        await nameWaehlen(p);
        await p.waitForSelector('.tab-leiste');
        assert.equal(await p.evaluate(() => location.hash), '#/');
        assert.equal(await p.evaluate(async () => (await import('/src/store/store.js')).store.data.currentUser.name), 'Opernfan42');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('neu mit Google auf einer geschützten Seite: nach dem Namen geht es dort weiter', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await app('#/diary');
    try {
        await nameWaehlen(p);
        await p.waitForSelector('.tab-leiste__punkt--aktiv[data-page="diary"]');
        assert.equal(await p.evaluate(() => location.hash), '#/diary');
        assert.equal(await p.locator('.auth-page').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('neu mit Google über eine Einladung: erst der Name, dann wird sie angenommen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await app('#/invite/AB3K9Z');
    try {
        await p.waitForSelector('.profile-setup-page', { timeout: 10000 });
        // Auch nicht im Hintergrund, wenn jemand währenddessen "Zurück" tippt:
        // auf jeder anderen Seite löst main.js die gemerkte Einladung ein.
        await p.evaluate(() => { location.hash = '#/operas'; });
        await p.waitForTimeout(600);
        assert.deepEqual(await p.evaluate(() => window.__einladungAngenommen), [], 'angenommen, bevor der Name steht');
        await p.evaluate(() => { location.hash = '#/invite/AB3K9Z'; });
        await nameWaehlen(p);
        await p.waitForSelector('.invite-success', { timeout: 15000 });
        assert.deepEqual(await p.evaluate(() => window.__einladungAngenommen), ['AB3K9Z']);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('wer schon einen Namen hat, wird nach Google nicht gefragt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await app('#/auth', { unfertig: false });
    try {
        await p.waitForFunction(() => location.hash === '#/' && document.querySelector('.tab-leiste:not([hidden])'), null, { timeout: 10000 });
        assert.equal(await p.locator('.profile-setup-page').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
