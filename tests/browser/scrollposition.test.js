// Zurück zu einer Liste soll dort landen, wo man sie verlassen hat.
//
// Der Router sprang bei jedem Wechsel nach oben. Wer sich durch 106 Werke
// gescrollt, eines angesehen und dann "Zurück" gedrückt hat, fing wieder ganz
// oben an – und musste den Weg jedes Mal neu machen.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';

const HANDY = { width: 390, height: 844 };
const RECHNER = { width: 1200, height: 900 };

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

async function oeffne(viewport, hash) {
    const ctx = await browser.newContext({ viewport });
    const p = await ctx.newPage();
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    return { ctx, p };
}

/**
 * Eine Karte, die gerade vollständig im Bild ist.
 *
 * Wichtig: ein Klick auf eine Karte außerhalb des Bildes rollt die Seite erst
 * dorthin. Die App merkt sich dann völlig zu Recht diese neue Position – der
 * Test hätte gegen seinen eigenen Scroll gemessen und Fehler gemeldet, wo
 * keine sind.
 */
async function sichtbareKarte(p, wahl) {
    const karten = p.locator(wahl);
    const hoehe = p.viewportSize().height;
    for (let i = 0; i < await karten.count(); i++) {
        const box = await karten.nth(i).boundingBox();
        if (box && box.y > 40 && box.y + box.height < hoehe - 40) return karten.nth(i);
    }
    return null;
}

async function pruefeRueckkehr(viewport, { liste, wahl, detailPraefix }) {
    const { ctx, p } = await oeffne(viewport, liste);
    try {
        await p.waitForSelector(wahl, { timeout: 15000 });
        await p.waitForTimeout(1800);       // Bilder geben der Seite ihre Höhe

        await p.evaluate(() => window.scrollTo({ top: 1500, left: 0, behavior: 'instant' }));
        await p.waitForTimeout(400);
        const vorher = await p.evaluate(() => window.scrollY);
        assert.ok(vorher > 500, `die Liste ist zu kurz zum Prüfen (${vorher})`);

        const karte = await sichtbareKarte(p, wahl);
        assert.ok(karte, 'keine sichtbare Karte gefunden');
        await karte.click();
        await p.waitForFunction(
            (praefix) => window.location.hash.startsWith(praefix), detailPraefix, { timeout: 5000 });
        await p.waitForTimeout(600);

        // Die Detailseite selbst beginnt oben – sonst landet man mitten im Text.
        assert.equal(await p.evaluate(() => window.scrollY), 0, 'Detailseite startet nicht oben');

        await p.goBack();
        await p.waitForTimeout(1500);

        assert.equal(await p.evaluate(() => window.location.hash), liste);
        const nachher = await p.evaluate(() => window.scrollY);
        assert.ok(Math.abs(nachher - vorher) <= 4,
            `verlassen bei ${vorher}, zurück bei ${nachher}`);
    } finally { await ctx.close(); }
}

const OPERN = { liste: '#/operas', wahl: '.opera-card', detailPraefix: '#/opera/' };
const HAEUSER = { liste: '#/houses', wahl: '.house-card', detailPraefix: '#/house/' };

test('Opern: zurück landet an derselben Stelle (Handy)', { skip: fehltPlaywright }, async () => {
    await pruefeRueckkehr(HANDY, OPERN);
});

test('Opern: zurück landet an derselben Stelle (Rechner)', { skip: fehltPlaywright }, async () => {
    await pruefeRueckkehr(RECHNER, OPERN);
});

test('Opernhäuser: zurück landet an derselben Stelle', { skip: fehltPlaywright }, async () => {
    await pruefeRueckkehr(HANDY, HAEUSER);
});

test('bei der Rückkehr sind die Karten sofort da', { skip: fehltPlaywright }, async () => {
    // Die Karten blenden gestaffelt ein. Ungedeckelt startete bei 106 Werken
    // die letzte nach 3,2 Sekunden – wer weit unten zurückkam, sah dort
    // gemessen 1,9 Sekunden lang nichts und hielt es für Ladezeit. Bei einer
    // Rückkehr entfällt die Einblendung ganz: die Liste war schon da.
    const { ctx, p } = await oeffne(HANDY, '#/operas');
    try {
        await p.waitForSelector('.opera-card', { timeout: 15000 });
        await p.waitForTimeout(2000);
        await p.evaluate(() => window.scrollTo({ top: 12000, left: 0, behavior: 'instant' }));
        await p.waitForTimeout(400);

        const karte = await sichtbareKarte(p, '.opera-card');
        assert.ok(karte, 'keine sichtbare Karte gefunden');
        const titel = (await karte.innerText()).split('\n')[0];
        await karte.click();
        await p.waitForFunction(() => window.location.hash.startsWith('#/opera/'), null, { timeout: 5000 });
        await p.waitForTimeout(600);

        await p.goBack();
        await p.waitForTimeout(150);

        const undurchsichtig = await p.evaluate((titel) => {
            const karte = [...document.querySelectorAll('.opera-card')]
                .find(k => k.innerText.startsWith(titel));
            return karte ? Number(getComputedStyle(karte).opacity) : null;
        }, titel);
        assert.ok(undurchsichtig !== null, 'die Karte ist nach der Rückkehr nicht da');
        assert.ok(undurchsichtig > 0.95,
            `die Karte ist nach 150 ms erst zu ${undurchsichtig} sichtbar`);
    } finally { await ctx.close(); }
});

test('die Staffelung der Einblendung ist gedeckelt', { skip: fehltPlaywright }, async () => {
    // Beim ersten Blick blendet die Liste weiterhin ein – aber nicht mehr über
    // Sekunden. Karten unterhalb des Bildschirms haben von der Staffelung
    // ohnehin nichts.
    const { ctx, p } = await oeffne(HANDY, '#/operas');
    try {
        await p.waitForSelector('.opera-card', { timeout: 15000 });
        await p.waitForTimeout(2000);
        const letzte = await p.$$eval('.opera-card',
            k => Math.max(...k.map(e => parseFloat(e.style.animationDelay) || 0)));
        assert.ok(letzte <= 0.5, `letzte Karte startet erst nach ${letzte}s`);
        assert.ok(letzte > 0, 'die Staffelung ist ganz verschwunden');
    } finally { await ctx.close(); }
});

test('eine neue Seite beginnt oben, nicht bei der Position der vorigen', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne(RECHNER, '#/operas');
    try {
        await p.waitForSelector('.opera-card', { timeout: 15000 });
        await p.waitForTimeout(1500);
        await p.evaluate(() => window.scrollTo({ top: 1200, left: 0, behavior: 'instant' }));
        await p.waitForTimeout(300);

        await p.evaluate(() => { window.location.hash = '#/houses'; });
        await p.waitForSelector('.house-card', { timeout: 15000 });
        await p.waitForTimeout(800);
        assert.equal(await p.evaluate(() => window.scrollY), 0);
    } finally { await ctx.close(); }
});

test('die Rückkehr springt sofort, ohne sichtbar durch die Liste zu rollen', { skip: fehltPlaywright }, async () => {
    // Für die Seite gilt scroll-behavior: smooth. Beim Wiederherstellen ist das
    // falsch – der Browser scrollt dann durch die ganze Liste, und weil dabei
    // mehrfach nachgesetzt wird, schaukelt es sich auf: gemessen landete eine
    // Rückkehr statt bei 1396 bei 2691.
    const { ctx, p } = await oeffne(HANDY, '#/operas');
    try {
        await p.waitForSelector('.opera-card', { timeout: 15000 });
        await p.waitForTimeout(1800);
        await p.evaluate(() => window.scrollTo({ top: 1500, left: 0, behavior: 'instant' }));
        await p.waitForTimeout(400);
        const vorher = await p.evaluate(() => window.scrollY);

        const karte = await sichtbareKarte(p, '.opera-card');
        await karte.click();
        await p.waitForFunction(() => window.location.hash.startsWith('#/opera/'), null, { timeout: 5000 });
        await p.waitForTimeout(600);

        await p.goBack();
        await p.waitForTimeout(250);        // kurz nach dem Wechsel …
        const frueh = await p.evaluate(() => window.scrollY);
        assert.ok(Math.abs(frueh - vorher) <= 4,
            `nach 250 ms erst bei ${frueh} statt ${vorher} – da rollt etwas sichtbar`);
    } finally { await ctx.close(); }
});

/** Opernwerke bei 1500, von dort auf eine Werkseite. */
async function gescrolltUndWeiter() {
    const { ctx, p } = await oeffne(HANDY, '#/operas');
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    await p.waitForSelector('.opera-card');
    await p.evaluate(() => window.scrollTo({ top: 1500, left: 0, behavior: 'instant' }));
    await p.waitForFunction(() => window.scrollY === 1500);
    await p.evaluate(() => { window.location.hash = '#/opera/tosca'; });
    await p.waitForSelector('.page--opera-detail');
    await p.waitForFunction(() => history.state?.opernlogTiefe > 0);
    return { ctx, p };
}
const steht = (p, y) => p.waitForFunction(y => Math.abs(window.scrollY - y) <= 4, y, { timeout: 6000 });

test('lädt die App zwischendurch neu, landet Zurück trotzdem an derselben Stelle', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    // Das iPhone wirft die App im Hintergrund gern aus dem Speicher und lädt
    // sie beim Zurückkommen neu (22.12.2026).
    const { ctx, p } = await gescrolltUndWeiter();
    try {
        await p.reload();
        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.goBack();
        await p.waitForSelector('.opera-card');
        await steht(p, 1500);

        // Und auf der Liste selbst neu geladen, bleibt sie stehen.
        await p.reload();
        await p.waitForSelector('.opera-card');
        await steht(p, 1500);
    } finally { await ctx.close(); }
});

test('dieselbe Seite über einen Link neu geöffnet, beginnt oben; Zurück findet die alte Stelle', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await gescrolltUndWeiter();
    try {
        await p.evaluate(() => { window.location.hash = '#/operas'; });
        await p.waitForSelector('.opera-card');
        await p.waitForTimeout(700);
        assert.equal(await p.evaluate(() => window.scrollY), 0);

        await p.goBack();
        await p.waitForSelector('.page--opera-detail');
        await p.goBack();
        await p.waitForSelector('.opera-card');
        await steht(p, 1500);
    } finally { await ctx.close(); }
});

test('wer während des Nachladens selbst scrollt, wird nicht zurückgeholt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    // Die Rückkehr wartet bis zu fünf Sekunden, bis die Seite lang genug ist.
    const { ctx, p } = await gescrolltUndWeiter();
    try {
        // Die Liste ist bei der Rückkehr kürzer als vorher.
        await p.addStyleTag({ content: '.page--operas { max-height: 1600px; overflow: hidden; }' });
        await p.goBack();
        await p.waitForSelector('.opera-card');
        await p.waitForFunction(() => window.scrollY > 300);
        const unten = await p.evaluate(() => window.scrollY);
        assert.ok(unten < 1450, `die Seite ist zu lang zum Prüfen (${unten})`);
        await p.mouse.move(200, 400);
        await p.mouse.wheel(0, -200);
        await p.waitForFunction(u => window.scrollY < u - 100, unten);
        await p.waitForTimeout(300);
        assert.ok(await p.evaluate(() => window.scrollY) < unten - 100, 'die Seite sprang zurück');
    } finally { await ctx.close(); }
});
