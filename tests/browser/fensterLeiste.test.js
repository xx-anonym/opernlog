// Fenster und die Leiste unten am Handy.
//
// Das Fenster "Profil bearbeiten" reichte bis an den unteren Rand des
// Bildschirms, die Leiste lag darüber. Ganz nach unten gerollt, verschwanden
// "Datenschutz" und "Bildnachweise" unter ihr und ließen sich nicht mehr
// antippen (Jonas, 17.11.2026). Jetzt endet jedes Fenster über der Leiste.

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

test('Einstellungen ganz unten: Datenschutz und Bildnachweise liegen über der Leiste', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    try {
        await ersetzeSupabase(p);
        await p.goto(`${server.url}/index.html#/einstellungen`);
        await p.waitForSelector('#einstellungen .rechtstext-link', { timeout: 15000 });
        await vorhangAuf(p);
        // Seit 1.12.2026 eine eigene Seite statt des Fensters: ganz nach unten gescrollt.
        await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
        await p.waitForTimeout(200);
        const lage = await p.evaluate(() => {
            const fenster = document.querySelector('#einstellungen');
            const leiste = document.querySelector('.tab-leiste').getBoundingClientRect();
            return {
                leisteOben: leiste.top,
                fensterUnten: fenster.getBoundingClientRect().bottom,
                links: [...fenster.querySelectorAll('.rechtstext-link')].map(a => {
                    const r = a.getBoundingClientRect();
                    const getroffen = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                    return { text: a.textContent, unten: r.bottom, antippbar: getroffen === a || a.contains(getroffen) };
                }),
            };
        });
        assert.ok(lage.fensterUnten <= lage.leisteOben, `Fenster endet bei ${lage.fensterUnten}, Leiste beginnt bei ${lage.leisteOben}`);
        assert.deepEqual(lage.links.map(l => l.text), ['Über OpernLog', 'Feedback', 'Datenschutz', 'Bildnachweise']);
        for (const l of lage.links) {
            assert.ok(l.unten <= lage.leisteOben, `${l.text} liegt unter der Leiste`);
            assert.ok(l.antippbar, `${l.text} lässt sich nicht antippen`);
        }
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
