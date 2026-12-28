// Vom Suchtreffer in die App (seit 23.12.2026, Jonas nach Vorschau): auf den
// öffentlichen Seiten der Kasten für Leute ohne Konto und "Vormerken" an jedem
// Termin. Wer sich danach anmeldet, findet den Abend auf der Startseite.
//
// Die Hausseite wird hier mit eigenen Terminen gebaut (hausSeite), sonst hinge
// der Test am Spielplan der Woche.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase } from './umgebung.js';
import { hausSeite, termineAb } from '../werkzeug/seiten-erzeugen.mjs';
import { operas } from '../../src/data/operas.js';
import { operaHouses } from '../../src/data/operaHouses.js';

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
const SITZUNG = 'sb-gqdblqymteclmdlushox-auth-token';

const SEITE = hausSeite(operaHouses.find(h => h.id === 'semperoper'), {
    termine: termineAb(iso(0), [{
        werk: 'tosca', haus: 'semperoper', url: 'https://example.org/tosca',
        termine: Array.from({ length: 12 }, (_, i) => iso(5 + i * 3)), zeiten: { [iso(5)]: '19:00-22:30' },
    }]),
    werke: new Map(operas.map(w => [w.id, w])), stand: iso(-1),
});

async function hausseite({ angemeldet = false, breite = 390 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: breite, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await ersetzeSupabase(p);
    await p.route('**/haus/semperoper/', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: SEITE }));
    await p.route('https://upload.wikimedia.org/**', r => r.abort());
    await p.addInitScript(([an, schluessel]) => {
        if (an) localStorage.setItem(schluessel, JSON.stringify({ user: { id: '11111111-1111-1111-1111-111111111111' } }));
        else window.__ohneSitzungVorgabe = true;
    }, [angemeldet, SITZUNG]);
    await p.goto(`${server.url}/haus/semperoper/`);
    return { ctx, p, fehler };
}

const kopfKnopf = p => p.$$eval('.kopf .knopf', els => els.filter(e => e.getClientRects().length).map(e => e.textContent.trim()));

for (const breite of [390, 1280]) {
    test(`ohne Konto (${breite} px): oben der Kasten, beim Scrollen "Kostenlos starten" in der Leiste`, { skip: fehltPlaywright, timeout: 60000 }, async () => {
        const { ctx, p, fehler } = await hausseite({ breite });
        try {
            assert.equal(await p.isVisible('.einstieg .knopf'), true);
            assert.deepEqual(await kopfKnopf(p), ['Anmelden']);
            // Nur ein großer Knopf: gold im Kasten, "Anmelden" bloß als Wort.
            const stil = await p.evaluate(() => {
                const g = s => getComputedStyle(document.querySelector(s));
                return { gold: g('.knopf--gold').color, still: g('.knopf--still').backgroundImage, rand: g('.knopf--still').borderTopColor };
            });
            assert.deepEqual(stil, { gold: 'rgb(42, 10, 16)', still: 'none', rand: 'rgba(0, 0, 0, 0)' });
            const hoehe = await p.evaluate(() => document.querySelector('.kopf').offsetHeight);
            await p.evaluate(() => document.querySelector('.termine').scrollIntoView());
            await p.waitForSelector('.kopf:not(.kopf--oben)');
            assert.deepEqual(await kopfKnopf(p), ['Kostenlos starten']);
            assert.equal(await p.evaluate(() => document.querySelector('.kopf').offsetHeight), hoehe, 'die Leiste springt');
            await p.evaluate(() => window.scrollTo(0, 0));
            await p.waitForSelector('.kopf--oben');

            // "Vormerken" steht neben dem Datum und groß genug für einen Finger.
            const lage = await p.evaluate(() => {
                const r = s => document.querySelector(`.termine li ${s}`).getBoundingClientRect();
                const k = r('.vormerken'), d = r('time');
                return { hoehe: k.height, daneben: k.top < d.bottom, breiter: document.documentElement.scrollWidth - innerWidth };
            });
            assert.ok(lage.hoehe >= 32 && lage.daneben && lage.breiter <= 0, JSON.stringify(lage));
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    });
}

test('ohne Konto: Vormerken führt zum Registrieren, danach steht der Abend auf der Startseite', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await hausseite();
    try {
        await p.click('.termine li:first-child .vormerken');
        await p.waitForSelector('#registerForm', { state: 'visible', timeout: 15000 });
        assert.equal(await p.evaluate(() => location.hash), '#/auth');
        assert.match(await p.textContent('#authVorhaben'), /Tosca[\s\S]*Semperoper[\s\S]*19:00–22:30 Uhr/);

        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.fill('#regUsername', 'Opernfan42');
        await p.fill('#regEmail', 'neu@opernlog.de');
        await p.click('#registerForm button[type="submit"]');
        await p.waitForSelector('#codeForm', { state: 'visible' });
        assert.equal(await p.isVisible('#authVorhaben'), true, 'auch beim Code noch zu sehen');
        await p.type('#codeInput', '123456');

        await p.waitForFunction(() => window.__geplant.length === 1, null, { timeout: 15000 });
        const [z] = await p.evaluate(() => window.__geplant);
        assert.deepEqual([z.opera_id, z.house_id, z.datum, z.zeit], ['tosca', 'semperoper', iso(5), '19:00-22:30']);
        await p.waitForSelector('.demnaechst__titel');
        await p.waitForFunction(() => /Vorgemerkt: Tosca/.test(document.body.textContent));
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog:vormerken')), null);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('angemeldet: kein Kasten; Vormerken trägt den Abend gleich ein, beim zweiten Mal nicht doppelt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await hausseite({ angemeldet: true });
    try {
        assert.equal(await p.isVisible('.einstieg'), false);
        assert.deepEqual(await kopfKnopf(p), ['In OpernLog öffnen']);
        await p.click('.termine li:first-child .vormerken');
        await p.waitForFunction(() => window.__geplant?.length === 1, null, { timeout: 15000 });
        await p.waitForSelector('.demnaechst__titel');
        assert.equal(await p.evaluate(() => location.hash), '#/');

        // Zurück führt auf die Hausseite, nicht noch einmal ans Vormerken.
        await p.goBack();
        await p.waitForSelector('.termine .vormerken');
        await p.addInitScript(v => { window.__geplantVorgabe = v; }, [{ id: 'p1', user_id: '11111111-1111-1111-1111-111111111111', opera_id: 'tosca', house_id: 'semperoper', datum: iso(5), zeit: null }]);
        await p.click('.termine li:first-child .vormerken');
        // Der Klick lädt die App neu: solange ihr <head> noch lädt, gibt es kein body.
        await p.waitForFunction(() => /Schon vorgemerkt: Tosca/.test(document.body?.textContent), null, { timeout: 15000 });
        assert.equal(await p.evaluate(() => window.__geplant.length), 1);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('"Operntagebuch starten": Registrieren ist offen und bleibt es, wenn der Katalogzusatz nachkommt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await hausseite();
    try {
        // Ein erster Besuch: der Zusatz aus der Datenbank kommt erst, wenn die
        // Anmeldung schon steht und jemand tippt.
        await p.addInitScript(() => {
            window.__anhaltenVorgabe = { catalog_operas: 'lesen' };
            window.__katalogVorgabe = { catalog_operas: [{ id: 'testwerk', title: 'Testwerk', composer: 'Giuseppe Verdi' }] };
        });
        await p.click('.einstieg .knopf');
        await p.waitForSelector('#registerForm', { state: 'visible', timeout: 15000 });
        assert.equal(await p.locator('#authVorhaben').count(), 0);
        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.fill('#regUsername', 'Opernfan42');
        assert.equal(await p.evaluate(() => window.__angehalten), 1, 'der Katalogzusatz ist noch unterwegs');
        await p.evaluate(() => window.__freigeben());
        await p.waitForFunction(async () => (await import('/src/data/operas.js')).operas.some(o => o.id === 'testwerk'));
        await p.waitForTimeout(200);
        assert.equal(await p.isVisible('#registerForm'), true);
        assert.equal(await p.inputValue('#regUsername'), 'Opernfan42');
        // Der offene Reiter ist zu lesen: Weiß auf Rot.
        assert.equal(await p.$eval('.auth-tab--active', e => getComputedStyle(e).color), 'rgb(255, 255, 255)');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ein Verweis, der kein Abend ist, führt nur auf die Startseite', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await hausseite();
    try {
        await p.goto(`${server.url}/index.html#/vormerken/tosca/semperoper/morgen`);
        await p.waitForSelector('.landing', { timeout: 15000 });
        assert.equal(await p.evaluate(() => location.hash), '#/');
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog:vormerken')), null);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

// Auf 320 px ragte "Kostenlos starten" 8 px über den Rand, "In OpernLog
// öffnen" 19 px (gefunden am 25.12.2026).
test('sehr schmale Handys: "Über OpernLog" und eine Hausseite passen in die Breite', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    for (const angemeldet of [false, true]) {
        const { ctx, p, fehler } = await hausseite({ angemeldet, breite: 320 });
        try {
            const zuBreit = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            await p.evaluate(() => document.fonts.ready);
            assert.ok(await zuBreit() <= 0, `Hausseite, angemeldet: ${angemeldet}`);
            // Bis die Schriften geladen sind, stehen breitere da. Verdana ist
            // breiter als alles, was Geräte dafür nehmen.
            await p.route('**/fonts/**', r => r.abort());
            await p.reload();
            assert.ok(await zuBreit() <= 0, `Hausseite ohne eigene Schriften, angemeldet: ${angemeldet}`);
            await p.addStyleTag({ content: '.kopf > * { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
            assert.ok(await zuBreit() <= 0, `Hausseite mit breiter Schrift, angemeldet: ${angemeldet}`);
            await p.goto(`${server.url}/ueber/index.html`);
            assert.equal(await p.textContent('h1'), 'Über OpernLog');
            assert.ok(await zuBreit() <= 0, `Über OpernLog, angemeldet: ${angemeldet}`);
            assert.deepEqual(await kopfKnopf(p), [angemeldet ? 'In OpernLog öffnen' : 'Kostenlos starten']);
            assert.equal(await p.isVisible('.weiter [data-registrieren]'), !angemeldet);
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    }
});
