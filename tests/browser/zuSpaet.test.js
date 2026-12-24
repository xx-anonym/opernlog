// Das versteckte Laufspiel „Zu spät!“ (src/spiel/ZuSpaet.js, seit 24.12.2026):
// die beiden Wege hinein, Springen und Stürzen, Pause, Rekord, Ton-Knopf und
// dass man wieder dort landet, wo man war. Die Regeln selbst prüft
// tests/unit/zuSpaet.test.js.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase, offlineBereit } from './umgebung.js';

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

async function oeffne(hash, optionen = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...optionen });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

/** Öffnet das Spiel direkt und hält seinen Stand unter window.__spiel bereit. */
const direkt = (p) => p.evaluate(() => import('/src/spiel/ZuSpaet.js').then(m => { window.__spiel = m.zuSpaetOeffnen(); }));
const stand = (p) => p.evaluate(() => { const { phase, y, weg, gong } = window.__spiel.spiel(); return { phase, y, weg, gong }; });
/** Räumt den Weg frei, damit kein Hindernis in die Prüfung läuft. */
const freieBahn = (p) => p.evaluate(() => { const s = window.__spiel.spiel(); s.hindernisse.length = 0; s.naechstes = 999; });

test('fünfmal auf die Versionsnummer öffnet das Spiel; zurück führt in die Einstellungen', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile/user-me');
    try {
        await p.evaluate(() => { location.hash = '#/einstellungen'; });
        const version = p.locator('.einstellungen__version');
        await version.waitFor({ state: 'visible' });
        assert.match(await version.innerText(), /^Version \d{4}\.\d{2}\.\d{2}$/);
        // Fünf Tipps zählen nur innerhalb von drei Sekunden. Unter Last braucht
        // Playwright für einen Klick fast eine Sekunde (es wartet auf ruhige
        // Bilder) und war damit zu langsam. Deshalb prüft es nur, dass die Zeile
        // frei liegt; getippt wird in der Seite selbst.
        await version.click({ trial: true });
        const tippen = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) document.querySelector('.einstellungen__version').click(); }, n);
        await tippen(4);
        await p.waitForTimeout(300);
        assert.equal(await p.locator('.zuspaet').count(), 0, 'schon nach viermal offen');
        await tippen(1);
        await p.waitForSelector('.zuspaet__los');
        assert.equal(await p.locator('.zuspaet h2').innerText(), 'Zu spät!');
        await p.waitForFunction(() => history.state?.opernlogFenster === 1);
        await p.goBack();
        await p.waitForSelector('.zuspaet', { state: 'detached' });
        assert.equal(await p.evaluate(() => location.hash), '#/einstellungen');
        assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden'), false, 'die Seite rollt nicht mehr');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne Netz: ein Tipp auf den Globus startet das Spiel aus dem Service Worker', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/', { serviceWorkers: 'allow' });
    try {
        await p.waitForFunction(() => import('/src/store/store.js').then(m => m.store.isCloud && m.store.data.currentUser.id !== 'user-me'));
        await offlineBereit(p);
        await ctx.setOffline(true);
        await p.evaluate(() => { location.hash = '#/community'; });
        await p.click('.offline-hinweis__titel .icon');
        await p.click('.zuspaet__los');
        await p.waitForFunction(() => parseInt(document.querySelector('.zuspaet__meter').textContent, 10) >= 2);
        await p.click('.zuspaet__zu');
        await p.waitForSelector('.zuspaet', { state: 'detached' });
        assert.ok(await p.isVisible('.offline-hinweis'));
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Leertaste und Tippen springen, die Seite dahinter rollt nicht', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/operas', { viewport: { width: 1280, height: 800 } });
    try {
        await direkt(p);
        await p.keyboard.press('Space');
        assert.equal((await stand(p)).phase, 'laeuft');
        await freieBahn(p);
        await p.keyboard.down('Space');
        await p.waitForFunction(() => window.__spiel.spiel().y > 80);
        await p.keyboard.up('Space');
        await p.waitForFunction(() => window.__spiel.spiel().y === 0);
        await p.mouse.move(600, 500);
        await p.mouse.down();
        await p.waitForFunction(() => window.__spiel.spiel().y > 30);
        await p.mouse.up();
        assert.equal(await p.evaluate(() => scrollY), 0);

        // Verliert das Fenster den Fokus, steht das Spiel, bis man weiterspielt.
        await p.evaluate(() => window.dispatchEvent(new Event('blur')));
        const a = await stand(p);
        assert.equal(a.phase, 'pause');
        await p.waitForTimeout(200);
        assert.equal((await stand(p)).weg, a.weg);
        await p.keyboard.press('ArrowUp');
        assert.equal((await stand(p)).phase, 'laeuft');

        await p.keyboard.press('Escape');
        await p.waitForSelector('.zuspaet', { state: 'detached' });
        assert.equal(await p.evaluate(() => location.hash), '#/operas');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('nach dem Sturz: Türen zu, Rekord gemerkt, Nochmal läuft von vorn', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/');
    try {
        await direkt(p);
        await p.click('.zuspaet__los');
        await p.waitForSelector('.zuspaet__schild--aus:not([hidden])', { timeout: 20000 });
        assert.match(await p.locator('.zuspaet__schild').innerText(), /Die Türen sind geschlossen\.\s+Einlass erst nach der Pause\./);
        const meter = await p.locator('.zuspaet__ergebnis strong').innerText();
        assert.equal(`${await p.evaluate(() => localStorage.getItem('opernlog:zuSpaetRekord'))} m`, meter);
        assert.equal(await p.locator('.zuspaet__ergebnis span').innerText(), 'Neuer Rekord');
        assert.equal(await p.evaluate(() => document.activeElement.className), 'zuspaet__los');
        // Kurz gesperrt, damit hektisches Tippen das Ergebnis nicht wegwischt.
        await p.waitForTimeout(500);
        await p.click('.zuspaet__los');
        assert.equal((await stand(p)).phase, 'laeuft');
        assert.equal(await p.locator('.zuspaet__rekord').innerText(), `Rekord ${meter}`);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('der Ton ist anfangs aus; der Knopf schaltet ihn um, und das Gerät merkt es sich', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/');
    try {
        await p.evaluate(() => {
            const Echt = window.AudioContext;
            window.__kontexte = [];
            window.AudioContext = class extends Echt { constructor(...a) { super(...a); window.__kontexte.push(this); this.toene = 0; } createOscillator() { this.toene++; return super.createOscillator(); } };
        });
        await direkt(p);
        assert.equal(await p.getAttribute('.zuspaet__ton', 'aria-pressed'), 'false');
        await p.click('.zuspaet__los');
        await freieBahn(p);
        await p.waitForTimeout(200);
        assert.equal(await p.evaluate(() => window.__kontexte.length), 0, 'ohne Ton entsteht kein AudioContext');

        await p.click('.zuspaet__ton');
        assert.equal(await p.getAttribute('.zuspaet__ton', 'aria-pressed'), 'true');
        await p.waitForFunction(() => window.__kontexte[0]?.toene > 10);
        // Die Leertaste springt danach wieder, statt den Ton umzuschalten.
        await p.keyboard.down('Space');
        await p.waitForFunction(() => window.__spiel.spiel().y > 20);
        await p.keyboard.up('Space');
        assert.equal(await p.getAttribute('.zuspaet__ton', 'aria-pressed'), 'true');

        await p.click('.zuspaet__zu');
        await p.waitForFunction(() => window.__kontexte[0].state === 'closed');
        await direkt(p);
        assert.equal(await p.getAttribute('.zuspaet__ton', 'aria-pressed'), 'true', 'nicht gemerkt');
        await p.click('.zuspaet__ton');
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog:zuSpaetTon')), null);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
