// Vierzehn kleine Details vom 24.12.2026 (Jonas: "bau alle 14"): der
// angefangene Eintrag bleibt, der aktive Reiter führt nach oben, der Tab nennt
// die Seite, runde Abende tragen einen Stempel und einiges mehr.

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

const UID = '11111111-1111-1111-1111-111111111111';
const id = n => `aaaaaaaa-1111-4000-8000-0000000000${String(n).padStart(2, '0')}`;
const besuch = (n, opera_id, house_id, date, rating = 4, mehr = {}) => ({ id: id(n), user_id: UID, opera_id, house_id, date, rating, ...mehr });
// Der zehnte Abend ist zugleich die dritte Tosca.
const BESUCHE = [
    besuch(1, 'aida', 'oper-koeln', '2024-09-20'), besuch(2, 'tosca', 'semperoper', '2025-01-10', 4),
    besuch(3, 'la-boheme', 'semperoper', '2025-02-02'), besuch(4, 'carmen', 'oper-leipzig', '2025-03-15'),
    besuch(5, 'tosca', 'oper-leipzig', '2025-04-01', 3.5), besuch(6, 'macbeth', 'oper-koeln', '2025-05-11'),
    besuch(7, 'rigoletto', 'oper-koeln', '2025-06-05'), besuch(8, 'fidelio', 'semperoper', '2025-07-22'),
    besuch(9, 'nabucco', 'oper-koeln', '2025-08-29'), besuch(10, 'tosca', 'oper-koeln', '2025-09-06', 3.5, { review: 'Bravo.' }),
    besuch(11, 'aida', 'semperoper', '2025-10-13'),
];
const heutePlus = tage => { const d = new Date(); d.setDate(d.getDate() + tage); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

async function oeffne(hash, { besuche = BESUCHE, geplant = [], breite = 390, konto = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: breite, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    const fehler = [], fenster = [];
    p.on('pageerror', e => fehler.push(e.message));
    p.on('dialog', d => { fenster.push(d.message()); d.dismiss(); });
    await p.addInitScript(([b, g, k]) => { window.__besucheVorgabe = b; window.__geplantVorgabe = g; if (!k) window.__ohneSitzungVorgabe = true; }, [besuche, geplant, konto]);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await vorhangAuf(p);
    return { ctx, p, fehler, fenster };
}

const gehe = async (p, hash, warteAuf) => {
    await p.evaluate(h => { window.location.hash = h; }, hash);
    await p.waitForSelector(warteAuf);
};
const review = p => p.locator('#reviewText').inputValue();
const entwuerfe = p => p.evaluate(() => JSON.parse(localStorage.getItem('opernlog:entwuerfe') || '[]'));
const wartenAufEntwuerfe = (p, n) => p.waitForFunction(m => JSON.parse(localStorage.getItem('opernlog:entwuerfe') || '[]').length === m, n);

async function anfangen(p, text = 'Schon die ersten Akkorde') {
    await p.waitForSelector('#logForm');
    await p.fill('#houseInput', 'Semper');
    await p.locator('#houseList .autocomplete__item').first().click();
    await p.fill('#operaInput', 'Tosca');
    await p.locator('#operaList .autocomplete__item').first().click();
    await p.fill('#reviewText', text);
    await wartenAufEntwuerfe(p, 1);
}

test('ein angefangener Eintrag übersteht Seitenwechsel und Neuladen', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log');
    try {
        await anfangen(p);
        // Sterne ohne input-Ereignis: sie müssen trotzdem mit.
        await p.locator('#ratingWidget .star').nth(3).click();
        await p.waitForFunction(() => JSON.parse(localStorage.getItem('opernlog:entwuerfe'))[0].felder.sterne > 0);
        const sterne = (await entwuerfe(p))[0].felder.sterne;

        await gehe(p, '#/diary', '.page--diary .diary-entry');
        await gehe(p, '#/log', '.log-entwurf');
        assert.equal(await review(p), 'Schon die ersten Akkorde');
        assert.equal(await p.inputValue('#houseInput'), 'Semperoper (Dresden)');
        assert.match(await p.inputValue('#operaInput'), /^Tosca/);

        await p.reload();
        await vorhangAuf(p);
        await p.waitForSelector('.log-entwurf');
        assert.equal(await review(p), 'Schon die ersten Akkorde');
        assert.equal((await entwuerfe(p))[0].felder.sterne, sterne);

        // Speichern ohne weitere Eingabe: Haus, Werk und Sterne sind wirklich da.
        await p.click('#logForm button[type="submit"]');
        await p.waitForFunction(() => window.__besuchVersuche.length === 1);
        const zeile = await p.evaluate(() => window.__besuchVersuche[0]);
        const v = zeile.zeile || zeile;
        assert.deepEqual([v.opera_id, v.house_id, v.review, Number(v.rating)], ['tosca', 'semperoper', 'Schon die ersten Akkorde', sterne]);
        await wartenAufEntwuerfe(p, 0);
        await gehe(p, '#/diary', '.page--diary .diary-entry');
        await gehe(p, '#/log', '#logForm');
        assert.equal(await review(p), '', 'nach dem Speichern ist das Formular leer');
        assert.equal(await p.locator('.log-entwurf').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('der Entwurf zu Tosca kommt nicht, wer Aida loggen will', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/log');
    try {
        await anfangen(p);
        await gehe(p, '#/log?opera=aida', '#logForm');
        await p.waitForFunction(() => document.querySelector('#operaInput')?.value.startsWith('Aida'));
        assert.equal(await review(p), '');
        await gehe(p, '#/log?opera=tosca', '.log-entwurf');
        assert.equal(await review(p), 'Schon die ersten Akkorde');
    } finally { await ctx.close(); }
});

test('Verwerfen leert das Formular, Abbrechen lässt sich rückgängig machen', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/diary');
    try {
        await gehe(p, '#/log', '#logForm');
        await anfangen(p);
        await p.click('#cancelBtn');
        await p.waitForSelector('.page--diary');
        assert.deepEqual(await entwuerfe(p), []);
        await p.click('.toast__aktion');
        await p.waitForSelector('.log-entwurf');
        assert.equal(await review(p), 'Schon die ersten Akkorde');

        await p.click('.log-entwurf__weg');
        await p.waitForFunction(() => !document.querySelector('.log-entwurf'));
        assert.equal(await review(p), '');
        assert.deepEqual(await entwuerfe(p), []);
        // Danach geht es ganz normal weiter.
        await p.fill('#reviewText', 'Neu');
        await wartenAufEntwuerfe(p, 1);
    } finally { await ctx.close(); }
});

test('beim Bearbeiten: nur Änderungen sind ein Entwurf, und nur für diesen Abend', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne(`#/log?edit=${id(10)}`);
    try {
        await p.waitForSelector('#logForm');
        await p.click('#reviewText');
        await p.waitForTimeout(100);
        assert.deepEqual(await entwuerfe(p), [], 'Ansehen allein ist keine Änderung');
        await p.fill('#reviewText', 'Bravo, bravissimo.');
        await wartenAufEntwuerfe(p, 1);
        await gehe(p, `#/log?edit=${id(5)}`, '#logForm');
        await p.waitForFunction(() => document.querySelector('#houseInput')?.value === 'Oper Leipzig');
        assert.equal(await p.locator('.log-entwurf').count(), 0);
        await gehe(p, '#/log', '#logForm');
        assert.equal(await p.locator('.log-entwurf').count(), 0);
        await gehe(p, `#/log?edit=${id(10)}`, '.log-entwurf');
        assert.equal(await review(p), 'Bravo, bravissimo.');
        await p.fill('#reviewText', 'Bravo.');
        await wartenAufEntwuerfe(p, 0);
    } finally { await ctx.close(); }
});

test('Tipp auf den aktiven Reiter führt nach oben', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/diary');
    try {
        await p.waitForSelector('.diary-entry');
        await p.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }));
        assert.ok(await p.evaluate(() => window.scrollY) > 300);
        await p.locator('[data-nav="#/diary"]:visible').first().click();
        await p.waitForFunction(() => window.scrollY === 0);
        assert.equal(await p.evaluate(() => location.hash), '#/diary');
        await p.locator('[data-nav="#/operas"]:visible').first().click();
        await p.waitForSelector('.page--operas, #operaSearch');
    } finally { await ctx.close(); }
});

test('Tagebuch: leere Suche nennt das Gesuchte, der zehnte Abend trägt den Stempel', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/diary');
    try {
        await p.waitForSelector('.diary-entry');
        assert.equal(await p.locator('.abend-stempel').count(), 1);
        const karte = p.locator('.diary-entry', { has: p.locator('.abend-stempel') });
        assert.match(await karte.innerText(), /Tosca/);
        assert.match(await karte.locator('.abend-stempel').innerText(), /10\./);
        // Gefiltert bleibt er der zehnte.
        await p.selectOption('#diaryYear', '2025');
        await p.fill('#diarySearch', 'Tosca');
        await p.waitForFunction(() => document.querySelectorAll('.diary-entry').length === 3);
        assert.equal(await p.locator('.abend-stempel').count(), 1);

        await p.fill('#diarySearch', '<b>Parsifal');
        await p.waitForSelector('.empty-state');
        assert.equal(await p.locator('.empty-state').innerText(), 'Kein Abend aus 2025 passt zu „<b>Parsifal“.');
        await p.selectOption('#diaryYear', '');
        await p.waitForFunction(() => document.querySelector('.empty-state')?.textContent === 'Kein Abend passt zu „<b>Parsifal“.');
    } finally { await ctx.close(); }
});

test('Seite des Abends: "Zum 3. Mal Tosca" führt zum Abend davor, dazu der Stempel', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/visit/${id(10)}`);
    try {
        await p.waitForSelector('.abend-rang');
        assert.equal(await p.locator('.abend-rang strong').innerText(), 'Zum 3. Mal Tosca');
        assert.equal(await p.locator('.abend-rang a').innerText(), '1. April 2025, Oper Leipzig');
        assert.equal(await p.locator('.abend-rang .abend-stempel').count(), 1);
        await p.click('.abend-rang a');
        await p.waitForFunction(() => document.querySelector('.abend-rang strong')?.textContent === 'Zum 2. Mal Tosca');
        assert.equal(await p.locator('.abend-stempel').count(), 0);
        await p.click('.abend-rang a');
        await p.waitForFunction(() => /Semperoper/.test(document.querySelector('.review-card__house')?.textContent || ''));
        assert.equal(await p.locator('.abend-rang').count(), 0, 'beim ersten Mal steht nichts');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('wer ein Werk auch als schon gesehen markiert hat, liest "im Tagebuch"', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne(`#/visit/${id(10)}`);
    try {
        await p.waitForSelector('.abend-rang');
        await p.evaluate(async () => { const { store } = await import('./src/store/store.js'); store.data.seenOperas = ['tosca']; });
        await gehe(p, `#/visit/${id(5)}`, '.abend-rang');
        await p.waitForFunction(() => document.querySelector('.abend-rang strong')?.textContent === 'Zum 2. Mal im Tagebuch');
    } finally { await ctx.close(); }
});

test('der Browser-Tab nennt die Seite, die Startseite behält ihren Titel', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/');
    try {
        const START = 'OpernLog – Dein Operntagebuch';
        assert.equal(await p.title(), START);
        for (const [hash, titel] of [
            ['#/opera/tosca', 'Tosca – OpernLog'], ['#/house/semperoper', 'Semperoper – OpernLog'],
            ['#/diary', 'Mein Tagebuch – OpernLog'], [`#/visit/${id(6)}`, 'Macbeth – OpernLog'],
            ['#/season/2024', 'Spielzeit 2024/25 – OpernLog'], ['#/', START],
        ]) {
            await p.evaluate(h => { window.location.hash = h; }, hash);
            await p.waitForFunction(t => document.title === t, titel, { timeout: 10000 });
        }
    } finally { await ctx.close(); }
});

test('Vorgemerkt: "Heute Abend", "Morgen", "In 7 Tagen"', { skip: fehltPlaywright }, async () => {
    const plan = (n, tage, zeit) => ({ id: id(n), user_id: UID, opera_id: 'tosca', house_id: 'oper-koeln', datum: heutePlus(tage), zeit });
    const { ctx, p } = await oeffne('#/', { geplant: [plan(50, 0, '23:59'), plan(51, 1, '18:00'), plan(52, 7, '19:00'), plan(53, 40, '19:00')] });
    try {
        await p.waitForSelector('.demnaechst__wann');
        const texte = (await p.locator('.demnaechst__wann').allTextContents()).map(t => t.trim());
        assert.equal(texte[0], 'Heute Abend · 23:59');
        const alle = texte.join('\n');
        if (texte.length > 1) assert.match(alle, /Morgen · .+ · 18:00/);
        if (texte.length > 2) assert.match(alle, /In 7 Tagen · .+ · 19:00/);
        assert.doesNotMatch(alle, /In 40 Tagen/);
    } finally { await ctx.close(); }
});

test('In der Nähe: der gewählte Zeitraum steht beim Öffnen im Bild', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/naehe');
    try {
        await p.waitForSelector('.naehe-zeitraum__knopf');
        await p.locator('.naehe-zeitraum__knopf').last().click();
        await p.reload();
        await vorhangAuf(p);
        await p.waitForFunction(() => {
            const k = document.querySelector('.naehe-zeitraum__knopf:has(input:checked)')?.getBoundingClientRect();
            return k && k.left >= 0 && k.right <= window.innerWidth;
        });
        assert.equal(await p.evaluate(() => window.scrollY), 0, 'die Seite selbst rollt nicht');
        assert.ok(await p.evaluate(() => document.querySelector('.naehe-zeitraum__knoepfe').scrollLeft) > 0);
    } finally { await ctx.close(); }
});

test('Vorschlag ohne Konto: ein Hinweis der App, kein Fenster des Browsers', { skip: fehltPlaywright }, async () => {
    for (const [hash, knopf] of [['#/operas', 'Fehlendes Werk vorschlagen'], ['#/houses', 'vorschlagen']]) {
        const { ctx, p, fenster } = await oeffne(hash, { konto: false });
        try {
            await p.getByRole('button', { name: knopf }).first().click();
            await p.waitForSelector('.toast');
            assert.match(await p.locator('.toast').innerText(), /brauchst du ein Konto/);
            await p.waitForFunction(() => window.location.hash === '#/auth');
            assert.deepEqual(fenster, []);
        } finally { await ctx.close(); }
    }
});

test('Schnitt 3,75: oben und im Kasten vier Sterne, die Zahl bleibt genau', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/opera/tosca', { besuche: [besuch(1, 'tosca', 'semperoper', '2025-01-10', 3.5), besuch(2, 'tosca', 'oper-koeln', '2025-02-10', 4)] });
    try {
        await p.waitForSelector('.detail-hero .star-rating');
        const breiten = await p.evaluate(async () => {
            const { StarRating } = await import('./src/components/StarRating.js');
            const zeichne = (n, aktiv) => StarRating(n, aktiv, () => {}, 'sm').innerHTML;
            return { gleich: zeichne(3.75).replace(/3,[78]\d?/g, '') === zeichne(4).replace(/4,0/g, ''), halb: zeichne(3.7).replace(/3,7/g, '') === zeichne(3.5).replace(/3,5/g, '') };
        });
        assert.deepEqual(breiten, { gleich: true, halb: true });
    } finally { await ctx.close(); }
});

test('Auswahlfelder zeigen einen Pfeil, haben einen Namen und sagen, wovon "alle"', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/operas');
    try {
        for (const [hash, feld, erste] of [['#/operas', '#seenFilter', 'Alle Werke'], ['#/houses', '#besuchtFilter', 'Alle Häuser'], ['#/diary', '#diaryYear', 'Alle Jahre']]) {
            await p.evaluate(h => { window.location.hash = h; }, hash);
            await p.waitForSelector(feld, { state: 'attached' });
            // In den Katalogen liegen die Felder am Handy hinter "Filter".
            if (!await p.isVisible(feld)) await p.click('.filter-knopf');
            await p.waitForSelector(feld);
            const stand = await p.locator(feld).evaluate(s => ({ text: s.options[0].textContent, bild: getComputedStyle(s).backgroundImage, name: s.getAttribute('aria-label') }));
            assert.equal(stand.text, erste);
            assert.match(stand.bild, /svg/);
            assert.ok(stand.name);
        }
    } finally { await ctx.close(); }
});
