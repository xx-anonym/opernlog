// Eine offene App nach einem Update (seit 23.12.2026).
//
// Kommt eine neue Fassung heraus, während die App offen ist, liegen ihre
// Startmodule noch in der alten im Speicher. Eine Seite, die erst danach zum
// ersten Mal geöffnet wird, kommt dagegen neu vom Server. Braucht sie etwas,
// das es im alten Startmodul nicht gibt, ging sie nicht auf ("Die Seite ließ
// sich nicht laden"), bis man die App ganz schloss. Jetzt lädt main.js einmal
// neu (nachUpdateNeuLaden).
//
// Nachgestellt wird das am Tagebuch: in der "neuen" Fassung braucht Diary.js
// einen Export aus utils.js, den die alte nicht hat.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase, vorhangAuf, WURZEL } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';
const LADEFEHLER = 'Die Seite ließ sich nicht laden';

const quelle = (datei) => fs.readFileSync(path.join(WURZEL, datei), 'utf8');
const js = (body) => ({ status: 200, contentType: 'text/javascript', body });

// Zwei Arten, wie einer neuen Seite im alten Speicher etwas fehlt.
const NEUES_TAGEBUCH = {
    // Der Export fehlt: SyntaxError beim Import.
    export: () => `${quelle('src/pages/Diary.js')}\nimport { erstSeitDemUpdate } from '../utils.js';\nvoid erstSeitDemUpdate;`,
    // Die Seite lädt, scheitert aber beim Bauen.
    aufruf: () => `import * as utils from '../utils.js';
        export function DiaryPage() {
            const d = document.createElement('div');
            d.className = 'page page--diary';
            d.textContent = utils.erstSeitDemUpdate();
            return d;
        }`,
};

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

/** Die App in der alten Fassung, offen auf dem angegebenen Weg. */
async function offeneApp(weg) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.addInitScript(() => sessionStorage.setItem('starts', Number(sessionStorage.getItem('starts') || 0) + 1));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${weg}`);
    await p.waitForSelector('.main-content .page', { timeout: 15000 });
    await vorhangAuf(p);
    return { ctx, p };
}

/** Ab jetzt liefert der Server die neue Fassung. */
async function update(p, { art = 'export', vollstaendig = true } = {}) {
    await p.route('**/src/pages/Diary.js', r => r.fulfill(js(NEUES_TAGEBUCH[art]())));
    if (!vollstaendig) return;
    await p.route('**/src/utils.js', r => r.fulfill(js(`${quelle('src/utils.js')}\nexport const erstSeitDemUpdate = () => 'neu';`)));
}

const gehe = (p, weg) => p.evaluate((w) => { location.hash = w; }, weg);
const starts = (p) => p.evaluate(() => Number(sessionStorage.getItem('starts')));
const weg = (p) => p.evaluate(() => location.hash);

for (const art of ['export', 'aufruf']) {
    test(`fehlt der neuen Seite etwas im alten Speicher (${art}), lädt die App einmal neu und zeigt sie`, { skip: fehltPlaywright }, async () => {
        const { ctx, p } = await offeneApp('#/operas');
        try {
            await update(p, { art });
            await gehe(p, '#/diary');
            await p.waitForSelector('.page--diary', { timeout: 15000 });
            assert.equal(await starts(p), 2);
            assert.equal(await weg(p), '#/diary');
            assert.equal(await p.locator('.toast', { hasText: LADEFEHLER }).count(), 0);
        } finally { await ctx.close(); }
    });
}

test('nach dem Neuladen führt "Zurück" an die alte Stelle, ein Suchtext hält es nicht auf', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/operas');
    try {
        await p.fill('#operaSearch', 'a');
        await p.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
        await p.waitForFunction(() => Math.abs(window.scrollY - 900) <= 2);
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.page--diary', { timeout: 15000 });
        assert.equal(await starts(p), 2);
        await vorhangAuf(p);
        await p.goBack();
        await p.waitForSelector('#operaSearch');
        assert.equal(await p.inputValue('#operaSearch'), 'a');
        await p.waitForFunction(() => Math.abs(window.scrollY - 900) <= 2, null, { timeout: 8000 });
    } finally { await ctx.close(); }
});

test('mit angefangenem Text bleibt die Seite stehen, und ein Hinweis bietet das Neuladen an', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/log');
    try {
        await p.fill('#reviewText', 'Noch nicht gespeichert');
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.toast__aktion');
        assert.match(await p.locator('.toast').innerText(), /OpernLog wurde aktualisiert/);
        assert.equal(await p.inputValue('#reviewText'), 'Noch nicht gespeichert');
        assert.equal(await weg(p), '#/log');
        assert.equal(await starts(p), 1);

        // Der Knopf führt dorthin, wo es hingehen sollte.
        await p.click('.toast__aktion');
        await p.waitForSelector('.page--diary', { timeout: 15000 });
        assert.equal(await weg(p), '#/diary');
        assert.equal(await starts(p), 2);
    } finally { await ctx.close(); }
});

test('auch ein eingetippter Dirigent ist angefangener Text, trotz ×', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/log');
    try {
        await p.click('#mitwirkendeBlock > summary');
        await p.fill('#conductorInput', 'Anna Muster');
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.toast__aktion');
        assert.equal(await p.inputValue('#conductorInput'), 'Anna Muster');
        assert.equal(await starts(p), 1);
    } finally { await ctx.close(); }
});

test('ein Haus, das die App beim Loggen selbst vorschlägt, ist kein angefangener Text', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/log');
    try {
        await p.fill('#houseInput', 'Semperoper');
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.page--diary', { timeout: 15000 });
        assert.equal(await starts(p), 2);
    } finally { await ctx.close(); }
});

test('solange noch etwas hochgeladen wird, lädt die App nicht von selbst neu – beim nächsten Tippen schon', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/operas');
    try {
        await p.evaluate(async () => {
            const { store } = await import('/src/store/store.js');
            store._schreiben('andenken', () => new Promise((r) => { window.__fertig = r; }));
        });
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.toast__aktion');
        assert.equal(await starts(p), 1);

        await p.evaluate(() => window.__fertig());
        await gehe(p, '#/diary');
        await p.waitForSelector('.page--diary', { timeout: 15000 });
        assert.equal(await starts(p), 2);
    } finally { await ctx.close(); }
});

test('nach dem Speichern zählt das abgeschickte Formular nicht als offener Text', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/log');
    try {
        await p.fill('#reviewText', 'Gespeichert');
        // So steht das Formular da, wenn LogVisit.js zum Tagebuch weitergeht.
        await p.evaluate(() => { document.querySelector('#logForm [type="submit"]').disabled = true; });
        await update(p);
        await gehe(p, '#/diary');
        await p.waitForSelector('.page--diary', { timeout: 15000 });
        assert.equal(await starts(p), 2);
    } finally { await ctx.close(); }
});

test('hilft das Neuladen nicht, bleibt es bei einem Mal und der Meldung', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/operas');
    try {
        await update(p, { vollstaendig: false });
        await gehe(p, '#/diary');
        await p.waitForSelector('.toast--error', { timeout: 15000 });
        assert.match(await p.locator('.toast--error').innerText(), new RegExp(LADEFEHLER));
        assert.equal(await starts(p), 2);
        // Auch ein zweiter Versuch lädt nicht noch einmal neu.
        await gehe(p, '#/operas');
        await p.waitForSelector('#operaSearch');
        await gehe(p, '#/diary');
        await p.waitForFunction(() => document.querySelectorAll('.toast--error').length > 1);
        assert.equal(await starts(p), 2);
    } finally { await ctx.close(); }
});

test('ein Netzfehler lädt nicht neu, sondern sagt es', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await offeneApp('#/operas');
    try {
        await p.route('**/src/pages/Diary.js', r => r.abort());
        await gehe(p, '#/diary');
        await p.waitForSelector('.toast--error');
        assert.match(await p.locator('.toast--error').innerText(), new RegExp(LADEFEHLER));
        assert.equal(await starts(p), 1);
    } finally { await ctx.close(); }
});
