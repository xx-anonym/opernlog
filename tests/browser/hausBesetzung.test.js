// Mitwirkende, wie das Haus sie angibt, als Vorschlag beim Loggen (Beta,
// src/data/hausBesetzung.js; bisher nur die Oper Leipzig). Die Datei
// daten/besetzung/oper-leipzig.json liefert hier ein Nachbau – je Termin
// eine andere Tatjana, wie in Wirklichkeit.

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

const DATEI = {
    haus: 'oper-leipzig', stand: '2026-11-23', quelle: 'https://www.oper-leipzig.de/de/programm',
    abende: {
        'eugen-onegin|2026-11-28': { zeit: '19:00', dirigent: 'Ivan Repušić', regie: 'Vasily Barkhatov',
            besetzung: [{ rolle: 'Tatjana', name: 'Olesya Golovneva' }, { rolle: 'Eugen Onegin', name: 'Franz Xaver Schlecht' }] },
        'eugen-onegin|2026-12-06': { zeit: '18:00', dirigent: 'Ivan Repušić', regie: 'Vasily Barkhatov',
            besetzung: [{ rolle: 'Tatjana', name: 'Olena Tokar' }, { rolle: 'Eugen Onegin', name: 'Franz Xaver Schlecht' }] },
    },
};

async function formular(hash) {
    // Ohne Service Worker: sonst holt er die Datei, und page.route sieht es nicht.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    const abrufe = [];
    p.on('pageerror', e => fehler.push(e.message));
    await ersetzeSupabase(p);
    // Nach ersetzeSupabase: die spätere Regel gewinnt über deren 404.
    await p.route('**/daten/besetzung/**', r => { abrufe.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEI) }); });
    await p.goto(`${server.url}/index.html`);
    await p.waitForSelector('.main-content', { timeout: 15000 });
    await p.evaluate(h => { location.hash = h; }, hash);
    await p.waitForSelector('#logForm');
    return { ctx, p, fehler, abrufe };
}

const datumSetzen = (p, datum) => p.evaluate((d) => {
    const feld = document.querySelector('#visitDate');
    feld.value = d;
    feld.dispatchEvent(new Event('input', { bubbles: true }));
}, datum);
const knoepfe = p => p.locator('#mitwirkendeVorschlag .chip').allInnerTexts();

test('Oper Leipzig: Dirigat, Regie und die Besetzung genau dieses Termins als Vorschlag', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await formular('#/log?house=oper-leipzig&opera=eugen-onegin');
    try {
        await datumSetzen(p, '2026-12-06');
        await p.locator('#mitwirkendeVorschlag .chip').first().waitFor();
        assert.match(await p.locator('#mitwirkendeVorschlag').innerText(), /Laut Spielplan des Hauses \(Beta\)/);
        assert.deepEqual(await knoepfe(p), ['Dirigent: Ivan Repušić', 'Regie: Vasily Barkhatov', 'Besetzung: 2 Namen', 'Alle übernehmen']);
        // Erst der Klick trägt ein.
        assert.equal(await p.inputValue('#conductorInput'), '');
        await p.click('#mitwirkendeVorschlag .chip:has-text("Alle übernehmen")');
        assert.equal(await p.inputValue('#conductorInput'), 'Ivan Repušić');
        assert.equal(await p.inputValue('#directorInput'), 'Vasily Barkhatov');
        assert.equal(await p.inputValue('#castInput'), 'Olena Tokar (Tatjana)\nFranz Xaver Schlecht (Eugen Onegin)');
        assert.equal(await p.locator('#mitwirkendeVorschlag .chip').count(), 0, 'nach dem Übernehmen bleibt nichts vorzuschlagen');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ein anderer Termin bringt seine eigene Besetzung, ein Tag ohne Vorstellung keine', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await formular('#/log?house=oper-leipzig&opera=eugen-onegin');
    try {
        await datumSetzen(p, '2026-11-28');
        await p.locator('#mitwirkendeVorschlag .chip').first().waitFor();
        await p.click('#mitwirkendeVorschlag .chip:has-text("Besetzung")');
        assert.match(await p.inputValue('#castInput'), /^Olesya Golovneva \(Tatjana\)/);
        await p.fill('#castInput', '');
        await datumSetzen(p, '2026-11-29');
        await p.waitForTimeout(400);
        assert.equal(await p.locator('#mitwirkendeVorschlag .chip').count(), 0);
    } finally { await ctx.close(); }
});

test('andere Häuser fragen gar nicht erst nach einer Datei', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, abrufe } = await formular('#/log?house=staatstheater-nuernberg&opera=tosca');
    try {
        await datumSetzen(p, '2026-10-10');
        await p.waitForTimeout(500);
        assert.deepEqual(abrufe, []);
    } finally { await ctx.close(); }
});

test('Demnächst hier: der Besetzungs-Knopf klappt unter dem Abend auf, wer dirigiert und singt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    // Am 27.11.: die ersten beiden Abende sind Onegin (28.11., in der Datei)
    // und Figaro (29.11., nicht in der Datei).
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    try {
        await p.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'));
        await ersetzeSupabase(p);
        await p.route('**/daten/besetzung/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEI) }));
        await p.goto(`${server.url}/index.html`);
        await p.waitForSelector('.main-content', { timeout: 15000 });
        await p.evaluate(() => { location.hash = '#/house/oper-leipzig'; });
        const knopf = p.locator('#hausSpielplan .naehe-abend__besetzung');
        await knopf.first().waitFor({ state: 'visible' });
        // Nur der Abend, für den das Haus etwas angibt, behält den Knopf.
        assert.equal(await knopf.count(), 1);
        const zeile = p.locator('#hausSpielplan .naehe-abend', { has: p.locator('.naehe-abend__besetzung') });
        assert.match(await zeile.innerText(), /Eugen Onegin/);
        assert.equal(await knopf.getAttribute('aria-expanded'), 'false');

        await knopf.click();
        const tafel = p.locator('#hausSpielplan .abend-besetzung');
        await tafel.waitFor();
        const text = await tafel.innerText();
        assert.match(text, /Dirigat\s+Ivan Repušić/);
        assert.match(text, /Regie\s+Vasily Barkhatov/);
        assert.match(text, /Tatjana\s+Olesya Golovneva/);
        assert.equal(await knopf.getAttribute('aria-expanded'), 'true');
        assert.equal(await tafel.locator('a', { hasText: 'Olesya Golovneva' }).getAttribute('href'), '#/person/Olesya%20Golovneva');

        await knopf.click();
        assert.equal(await tafel.count(), 0);
        assert.equal(await knopf.getAttribute('aria-expanded'), 'false');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Demnächst hier: die aufgeklappte Besetzung ist nach Name antippen und "Zurück" noch offen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    try {
        await p.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'));
        await ersetzeSupabase(p);
        await p.route('**/daten/besetzung/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEI) }));
        await p.goto(`${server.url}/index.html`);
        await p.waitForSelector('.main-content', { timeout: 15000 });
        await p.evaluate(() => { location.hash = '#/house/oper-leipzig'; });
        const knopf = p.locator('#hausSpielplan .naehe-abend__besetzung');
        await knopf.first().waitFor({ state: 'visible' });
        await knopf.click();
        await p.locator('#hausSpielplan .abend-besetzung a', { hasText: 'Olesya Golovneva' }).click();
        await p.waitForFunction(() => location.hash.startsWith('#/person/'));
        await p.goBack();
        await p.waitForFunction(() => location.hash === '#/house/oper-leipzig');
        const tafel = p.locator('#hausSpielplan .abend-besetzung');
        await tafel.waitFor();
        assert.match(await tafel.innerText(), /Tatjana\s+Olesya Golovneva/);
        assert.equal(await tafel.count(), 1);
        assert.equal(await knopf.getAttribute('aria-expanded'), 'true');
        // Zugeklappt bleibt auch zugeklappt.
        await knopf.click();
        await p.evaluate(() => { location.hash = '#/operas'; });
        await p.waitForSelector('#operaSearch');
        await p.goBack();
        await p.waitForFunction(() => location.hash === '#/house/oper-leipzig');
        await knopf.first().waitFor({ state: 'visible' });
        await p.waitForTimeout(300);
        assert.equal(await tafel.count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Fenster "Termine": neben Vormerken derselbe Besetzungs-Knopf, nur bei Abenden aus der Datei', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    try {
        await p.clock.setFixedTime(new Date('2026-11-27T10:00:00Z'));
        await ersetzeSupabase(p);
        await p.route('**/daten/besetzung/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DATEI) }));
        await p.goto(`${server.url}/index.html`);
        await p.waitForSelector('.main-content', { timeout: 15000 });
        await p.evaluate(() => import('/src/components/KalenderWahl.js').then(m => m.kalenderWahl('eugen-onegin', 'oper-leipzig', { heute: '2026-11-27' })));
        const knopf = p.locator('.kalender-wahl .naehe-abend__besetzung');
        await knopf.first().waitFor({ state: 'visible' });
        // Von den Terminen im Spielplan steht nur der 28.11. in der Datei.
        assert.equal(await knopf.count(), 1);
        await knopf.click();
        const tafel = p.locator('.kalender-wahl .abend-besetzung');
        await tafel.waitFor();
        assert.match(await tafel.innerText(), /Tatjana\s+Olesya Golovneva/);
        // Der Klick lädt keine Kalenderdatei und schließt das Fenster nicht.
        assert.equal(await p.locator('.kalender-wahl').count(), 1);
        await knopf.click();
        assert.equal(await tafel.count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
