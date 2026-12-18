// "Aktuelle Termine" auf der Seite eines Werks.
//
// Wie in wunschlisteSpielplan.test.js ersetzt der Test die erzeugte Datei
// src/data/spielplan.js durch feste Daten. Geprüft wird, dass die Termine
// erst auf Klick erscheinen, dass der Knopf nur da ist, wo es welche gibt,
// und dass das Aufklappen nach dem Standort ordnet.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';

const HANDY = { width: 390, height: 900 };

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

const heute = new Date();
const iso = tage => { const d = new Date(heute); d.setDate(d.getDate() + tage); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const SPIELPLAN = `
export const SPIELPLAN_STAND = '${iso(-1)}';
export const SPIELPLAN_ZUSATZWERKE = [];
export const spielplan = [
  { werk: 'tosca', haus: 'wiener-staatsoper', url: 'https://www.wiener-staatsoper.at/tosca', termine: ['${iso(2)}'] },
  { werk: 'tosca', haus: 'hamburgische-staatsoper', url: 'https://www.staatsoper-hamburg.de/tosca', termine: ['${iso(50)}'] },
  { werk: 'carmen', haus: 'semperoper', url: 'https://www.semperoper.de/carmen', termine: ['${iso(-2)}'] },
];`;

async function werkseite(werk, { geraet = null, ohneServiceWorker = false, plan = SPIELPLAN } = {}) {
    // Ohne Service Worker sieht page.route auch die Besetzungsdateien.
    const ctx = await browser.newContext({
        viewport: HANDY,
        ...(geraet ? { geolocation: geraet, permissions: ['geolocation'] } : {}),
        ...(ohneServiceWorker ? { serviceWorkers: 'block' } : {}),
    });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.route('**/src/data/spielplan.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: plan }));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html#/opera/${werk}`);
    await p.waitForSelector('.detail-actions', { timeout: 15000 });
    return { ctx, p, fehler };
}

test('die Termine stehen erst nach dem Klick da, ein zweiter klappt sie zu', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await werkseite('tosca');
    try {
        const knopf = p.locator('#termineToggle');
        assert.equal(await knopf.getAttribute('aria-expanded'), 'false');
        assert.equal(await p.locator('#operaTermine .spielplan-zeile').count(), 0);
        await knopf.click();
        await p.locator('#operaTermine .spielplan-zeile').first().waitFor();
        assert.equal(await knopf.getAttribute('aria-expanded'), 'true');
        const links = await p.locator('#operaTermine a.spielplan-zeile').evaluateAll(a => a.map(x => [x.href, x.target]));
        assert.deepEqual(links.map(l => l[1]), ['_blank', '_blank']);
        assert.match(await p.locator('#operaTermine .spielplan-quelle').innerText(), /maßgeblich ist die Seite des Hauses/);
        await knopf.click();
        assert.equal(await p.locator('#operaTermine').isVisible(), false);
        assert.equal(await knopf.getAttribute('aria-expanded'), 'false');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne kommende Termine gibt es keinen Knopf', { skip: fehltPlaywright }, async () => {
    // Carmen hat nur einen vergangenen Termin, Aida gar keinen.
    for (const werk of ['carmen', 'aida']) {
        const { ctx, p } = await werkseite(werk);
        try {
            assert.equal(await p.locator('#termineToggle').count(), 0, werk);
        } finally { await ctx.close(); }
    }
});

test('beim Aufklappen wird nach dem Standort gefragt und danach geordnet', { skip: fehltPlaywright }, async () => {
    // Das Gerät steht in Hamburg: nach Datum stünde Wien vorn.
    const { ctx, p } = await werkseite('tosca', { geraet: { latitude: 53.55, longitude: 9.99 } });
    try {
        await p.locator('#termineToggle').click();
        const erste = p.locator('#operaTermine .spielplan-block > .spielplan-eintrag > .spielplan-zeile').first();
        await erste.filter({ hasText: 'Hamburg' }).waitFor({ timeout: 5000 });
        assert.match(await erste.innerText(), /km/);
    } finally { await ctx.close(); }
});

// Jonas, 18.12.2026: Aktuelle Termine → Kalender-Knopf eines Hauses →
// Besetzung → Name antippen → Zurück, und "Aktuelle Termine" war zu. Im
// Speicher blieb es offen; das iPhone lädt die App aber neu, wenn es sie im
// Hintergrund beendet hat, und dann war das Gedächtnis leer. Daher hier mit
// Neuladen auf der Personenseite.
test('Aktuelle Termine bleiben nach Besetzung, Name antippen, Neuladen und Zurück offen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await werkseite('tosca', { ohneServiceWorker: true });
    try {
        const datei = { haus: 'wiener-staatsoper', stand: iso(-1), quelle: 'https://www.wiener-staatsoper.at/',
            abende: { [`tosca|${iso(2)}`]: { zeit: '19:00', dirigent: 'Bertrand de Billy', besetzung: [{ rolle: 'Floria Tosca', name: 'Anna Netrebko' }] } } };
        await p.route('**/daten/besetzung/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(datei) }));
        await p.click('#termineToggle');
        await p.locator('#operaTermine .spielplan-zeile__kalender[data-haus="wiener-staatsoper"]').click();
        const knopf = p.locator('.kalender-wahl .naehe-abend__besetzung');
        await knopf.waitFor({ state: 'visible' });
        await knopf.click();
        await p.locator('.kalender-wahl .abend-besetzung a', { hasText: 'Anna Netrebko' }).click();
        await p.waitForFunction(() => location.hash.startsWith('#/person/'));
        // Erst wenn der Eintrag seine Tiefe hat, kennt der Pfeil ein "davor".
        await p.waitForFunction(() => history.state?.opernlogTiefe > 0);
        await p.reload();
        await p.locator('a[data-zurueck]').first().waitFor();
        // Der Pfeil der App, wie in der installierten App ohne Browserknopf.
        await p.locator('a[data-zurueck]').first().click();
        await p.waitForFunction(() => location.hash === '#/opera/tosca');
        await p.waitForSelector('#termineToggle');
        assert.equal(await p.locator('#termineToggle').getAttribute('aria-expanded'), 'true');
        assert.equal(await p.locator('#operaTermine').isVisible(), true);
        assert.equal(await p.locator('#operaTermine .spielplan-zeile__haus', { hasText: 'Wiener Staatsoper' }).count(), 1);
        // Zugeklappt bleibt nach dem Neuladen zu.
        await p.click('#termineToggle');
        await p.reload();
        await p.waitForSelector('#termineToggle');
        assert.equal(await p.locator('#termineToggle').getAttribute('aria-expanded'), 'false');
        assert.equal(await p.locator('#operaTermine').isHidden(), true);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('"weitere Häuser" in Aktuelle Termine bleibt nach Wegklicken und Zurück offen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const haeuser = ['bayerische-staatsoper', 'gaertnerplatztheater', 'staatstheater-nuernberg', 'theater-augsburg', 'theater-regensburg'];
    const plan = `
export const SPIELPLAN_STAND = '${iso(-1)}';
export const SPIELPLAN_ZUSATZWERKE = [];
export const spielplan = [${haeuser.map((h, i) => `{ werk: 'tosca', haus: '${h}', url: 'https://example.org/${h}', termine: ['${iso(3 + i)}'] }`).join(', ')}];`;
    const { ctx, p, fehler } = await werkseite('tosca', { plan });
    try {
        await p.click('#termineToggle');
        const weitere = p.locator('#operaTermine .spielplan-block__weitere');
        await weitere.locator('summary').click();
        assert.equal(await weitere.evaluate(d => d.open), true);
        await p.evaluate(() => { location.hash = '#/operas'; });
        await p.waitForSelector('#operaSearch');
        await p.goBack();
        await p.waitForFunction(() => location.hash === '#/opera/tosca');
        await weitere.waitFor();
        assert.equal(await weitere.evaluate(d => d.open), true);
        // Zugeklappt bleibt zu ("toggle" kommt erst nach dem Klick).
        await weitere.locator('summary').click();
        await p.waitForFunction(() => !(sessionStorage.getItem('opernlog:weitereHaeuser') || '').includes('tosca'));
        await p.reload();
        await weitere.waitFor();
        assert.equal(await weitere.evaluate(d => d.open), false);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
