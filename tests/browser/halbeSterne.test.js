// Halbe Sterne sehen aus wie halbe: der Umriss, darüber die linke Hälfte
// gefüllt – in der Eingabe und in der Zusammenfassung über dem Diagramm.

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

// Breite der gefüllten Hälfte im Verhältnis zum Umriss – und ob beide an derselben Stelle stehen.
const haelfte = p => p.$eval('.star--half', (s) => {
    const leer = s.querySelector('.star__leer').getBoundingClientRect();
    const halb = s.querySelector('.star__halb').getBoundingClientRect();
    const farbe = getComputedStyle(s.querySelector('.star__halb')).color;
    return { anteil: Math.round((halb.width / leer.width) * 100), oben: Math.round(halb.top - leer.top), links: Math.round(halb.left - leer.left), farbe };
});

test('Eingabe: linke Hälfte des vierten Sterns – ein halber Stern, halb gefüllt, deckungsgleich', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    try {
        await ersetzeSupabase(p);
        await p.goto(`${server.url}/index.html#/log?house=semperoper&opera=tosca`);
        await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
        await vorhangAuf(p);
        await p.waitForSelector('#ratingWidget .star');
        const stern = p.locator('#ratingWidget .star').nth(3);
        const box = await stern.boundingBox();
        await p.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
        await p.mouse.move(0, 0);
        await p.waitForSelector('#ratingWidget .star--half');
        const h = await haelfte(p);
        assert.ok(h.anteil >= 45 && h.anteil <= 55, `Anteil ${h.anteil} %`);
        assert.deepEqual([h.oben, h.links], [0, 0]);
        assert.equal(h.farbe, 'rgb(201, 168, 76)');
        assert.equal(await p.textContent('#ratingWidget .star-rating__number'), '3,5');
    } finally { await ctx.close(); }
});

test('über dem Diagramm im Profil: 3,6 als dreieinhalb, gold, ohne "½"', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const UID = '11111111-1111-1111-1111-111111111111';
    try {
        await p.addInitScript(v => { window.__besucheVorgabe = v; }, [
            { id: 'aaaaaaaa-1111-4000-8000-000000000001', user_id: UID, opera_id: 'tosca', house_id: 'semperoper', date: '2026-05-01', rating: 3.5 },
            { id: 'aaaaaaaa-1111-4000-8000-000000000002', user_id: UID, opera_id: 'tosca', house_id: 'oper-leipzig', date: '2026-04-01', rating: 3.5 },
            { id: 'aaaaaaaa-1111-4000-8000-000000000003', user_id: UID, opera_id: 'tosca', house_id: 'oper-koeln', date: '2026-03-01', rating: 4 },
        ]);
        await ersetzeSupabase(p);
        // Auf Werk- und Hausseiten steht der Schnitt seit 27.12.2026 nur noch im Kopf.
        await p.goto(`${server.url}/index.html#/profile`);
        await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
        await vorhangAuf(p);
        await p.waitForSelector('.ratings-histogram__avg-stars .star');
        const sterne = await p.$$eval('.ratings-histogram__avg-stars .star', ss => ss.map(s => s.className.replace('star star--', '')));
        assert.deepEqual(sterne, ['full', 'full', 'full', 'half', 'empty']);
        assert.ok(!(await p.textContent('.ratings-histogram__avg-stars')).includes('½'));
        assert.equal(await p.$eval('.ratings-histogram__avg-stars .star--full', s => getComputedStyle(s).color), 'rgb(201, 168, 76)');
    } finally { await ctx.close(); }
});

// ── Über die Sterne ziehen (seit 25.12.2026) ─────────────────────────────

async function formular({ iphone = false, touch = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block',
        ...(iphone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1' } : {}) });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(() => {
        window.__vibriert = 0;
        Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: () => { window.__vibriert++; return true; } });
    });
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html#/log?house=semperoper&opera=tosca`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    await p.waitForSelector(iphone ? '#ratingWidget .star > .haptik-flaeche' : '#ratingWidget .star');
    await p.$eval('#ratingWidget', el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const r = await p.$$eval('#ratingWidget .star', ss => ss.map((s) => { const b = s.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, breite: b.width }; }));
    // Stern n (ab 1), Anteil 0..1 seiner Breite.
    const ort = (n, anteil) => ({ x: r[n - 1].x + r[n - 1].breite * anteil, y: r[n - 1].y });
    const cdp = touch ? await ctx.newCDPSession(p) : null;
    const finger = (type, punkt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: punkt ? [punkt] : [] });
    const ziehen = async (von, nach, schritte = 12) => {
        for (let i = 1; i <= schritte; i++) await finger('touchMove', { x: von.x + (nach.x - von.x) * i / schritte, y: von.y + (nach.y - von.y) * i / schritte });
    };
    const zahl = () => p.textContent('#ratingWidget .star-rating__number');
    const arten = () => p.$$eval('#ratingWidget .star', ss => ss.map(s => s.className.match(/star--(\w+)/)[1]).join(' '));
    return { ctx, p, fehler, ort, finger, ziehen, zahl, arten };
}

for (const iphone of [false, true]) {
    test(`${iphone ? 'iPhone' : 'Android'}: ziehen füllt die Sterne in halben Schritten, auch zurück; Tippen geht weiter`, { skip: fehltPlaywright, timeout: 60000 }, async () => {
        const { ctx, p, fehler, ort, finger, ziehen, zahl, arten } = await formular({ iphone });
        try {
            await finger('touchStart', ort(1, 0.25));
            await ziehen(ort(1, 0.25), ort(3, 0.25));
            // Noch liegt der Finger auf dem Glas.
            assert.equal(await zahl(), '2,5');
            assert.equal(await arten(), 'full full half empty empty');
            await ziehen(ort(3, 0.25), ort(5, 0.9));
            assert.equal(await zahl(), '5,0');
            // Unterwegs auf fünf ist noch kein Grund zu feiern.
            assert.equal(await p.locator('.effekt-bravo').count(), 0);
            // Neben den Sternen zählt nur, wie weit links oder rechts der Finger ist.
            await ziehen(ort(5, 0.9), { x: ort(4, 0.8).x, y: ort(4, 0.8).y + 60 });
            assert.equal(await zahl(), '4,0');
            await finger('touchEnd');
            assert.equal(await arten(), 'full full full full empty');
            assert.equal(await p.locator('.star-rating--zieht').count(), 0);
            // Der Entwurf kennt die Sterne, auch ohne Klick.
            await p.waitForFunction(() => Object.values(localStorage).some(v => /"sterne":4\b/.test(v)));
            // Tippen wie bisher: linke Hälfte halber, rechte ganzer Stern.
            await p.waitForTimeout(450);
            const { x, y } = ort(2, 0.25);
            await p.touchscreen.tap(x, y);
            await p.waitForFunction(() => document.querySelector('#ratingWidget .star-rating__number').textContent === '1,5');
            await p.touchscreen.tap(ort(3, 0.75).x, y);
            await p.waitForFunction(() => document.querySelector('#ratingWidget .star-rating__number').textContent === '3,0');
            const vibriert = await p.evaluate(() => window.__vibriert);
            if (iphone) assert.equal(vibriert, 0); else assert.ok(vibriert >= 8, `${vibriert}`);
            await p.click('#logForm button[type="submit"]');
            await p.waitForFunction(() => window.__besuchVersuche?.length === 1);
            assert.equal(await p.evaluate(() => window.__besuchVersuche[0].rating), 3);
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    });
}

test('senkrecht wischen auf den Sternen scrollt die Seite und bewertet nicht', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, ort, finger, ziehen, zahl } = await formular();
    try {
        const vorher = await p.evaluate(() => window.scrollY);
        const von = ort(3, 0.5);
        await finger('touchStart', von);
        await ziehen(von, { x: von.x + 3, y: von.y - 160 });
        await finger('touchEnd');
        await p.waitForFunction(v => window.scrollY > v + 60, vorher);
        assert.equal(await zahl(), '');
    } finally { await ctx.close(); }
});

test('am Laptop: mit gedrückter Maus ziehen, Schweben zeigt nur die Zahl', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler, ort, zahl, arten } = await formular({ touch: false });
    try {
        const geh = (o, steps = 6) => p.mouse.move(o.x, o.y, { steps });
        await geh(ort(4, 0.25));
        assert.equal(await zahl(), '3,5');
        assert.equal(await arten(), 'empty empty empty empty empty');
        await geh(ort(2, 0.75));
        await p.mouse.down();
        await geh(ort(5, 0.25));
        assert.equal(await arten(), 'full full full full half');
        // Außerhalb losgelassen: die Maus zieht danach nicht weiter.
        await p.mouse.move(5, 5);
        await p.mouse.up();
        assert.equal(await zahl(), '0,5');
        await geh(ort(4, 0.75));
        await p.mouse.move(5, 5);
        assert.equal(await zahl(), '0,5');
        // Ziehen und Loslassen auf fünf: einmal Bravo, nicht zweimal.
        await geh(ort(5, 0.6));
        await p.mouse.down();
        await geh(ort(5, 0.95), 4);
        await p.mouse.up();
        assert.equal(await arten(), 'full full full full full');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('der Text neben den Sternen bleibt im Kasten, und beim Ziehen springt nichts', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await formular();
    try {
        for (const width of [320, 375, 390, 412]) {
            await p.setViewportSize({ width, height: 844 });
            const mass = [];
            for (const [n, anteil] of [[0, 0.25], [1, 0.25], [2, 0.75], [4, 0.75]]) {
                const b = await p.locator('#ratingWidget .star').nth(n).boundingBox();
                await p.touchscreen.tap(b.x + b.width * anteil, b.y + b.height / 2);
                mass.push(await p.evaluate(() => {
                    const r = s => document.querySelector(s).getBoundingClientRect();
                    return { text: document.querySelector('.star-rating__hint').textContent, hoehe: r('#ratingWidget').height, zuBreit: r('.star-rating__hint').right > r('#reviewText').right + 0.5 };
                }));
            }
            assert.deepEqual(mass.map(m => m.text), ['Sehr schwach', 'Unterdurchschnittlich', 'Gut', 'Meisterwerk'], `${width}`);
            assert.deepEqual(mass.map(m => m.zuBreit), [false, false, false, false], `${width}`);
            assert.equal(new Set(mass.map(m => m.hoehe)).size, 1, `${width}: ${mass.map(m => m.hoehe)}`);
        }
    } finally { await ctx.close(); }
});
