// Die Auftritte aus src/effekte.js (seit 30.11.2026). In allen anderen
// Browser-Tests sind sie aus (navigator.webdriver); hier schaltet
// window.__effekteAn sie gezielt ein. Geprüft wird, dass sie an der richtigen
// Stelle erscheinen, ohne Fehler laufen und sich wieder wegräumen – und dass
// die Seite danach so dasteht wie ohne sie.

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
const besuch = (n, opera, house, date, felder = {}) => ({ id: `aaaaaaaa-1111-4000-8000-00000000000${n}`, user_id: UID, opera_id: opera, house_id: house, date, rating: 4, ...felder });

async function oeffne(hash, { besuche = [], an = true } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([b, an]) => {
        window.__besucheVorgabe = b;
        if (an) window.__effekteAn = true;
        // Welche Elemente animiert wurden – kurze Animationen sind sonst vorbei, bevor ein Test hinsieht.
        window.__animiert = [];
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...a) { window.__animiert.push(this.className || this.tagName); return animate.apply(this, a); };
    }, [besuche, an]);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    return { ctx, p, fehler };
}

test('fünf Sterne: Bravo und Rosenblätter, danach ist die Ebene wieder weg', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log?house=semperoper&opera=tosca');
    try {
        await p.waitForSelector('#ratingWidget .star');
        // Vier Sterne: noch keine Ovation.
        await p.locator('#ratingWidget .star').nth(3).click({ position: { x: 20, y: 10 } });
        await p.waitForTimeout(300);
        assert.equal(await p.locator('.effekt-bravo').count(), 0);
        await p.locator('#ratingWidget .star').nth(4).click({ position: { x: 20, y: 10 } });
        await p.waitForSelector('.effekt-bravo');
        assert.equal(await p.locator('.effekt-blatt').count(), 22);
        assert.equal(await p.locator('.effekt-ebene').evaluate(e => getComputedStyle(e).pointerEvents), 'none', 'die Ebene darf keine Klicks schlucken');
        await p.waitForFunction(() => !document.querySelector('.effekt-ebene'), null, { timeout: 6000 });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('speichern: Vorhang zu, Tagebuch, Vorhang auf – und die Plakette für die vollständige Sammlung', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    // Zwei der drei Da-Ponte-Opern sind gesehen; Così macht die Sammlung voll.
    const { ctx, p, fehler } = await oeffne('#/log?house=semperoper&opera=cosi-fan-tutte', {
        besuche: [besuch(1, 'nozze-di-figaro', 'semperoper', '2026-03-01'), besuch(2, 'don-giovanni', 'semperoper', '2026-04-01')],
    });
    try {
        await p.waitForSelector('#ratingWidget .star');
        await p.locator('#ratingWidget .star').nth(3).click({ position: { x: 20, y: 10 } });
        await p.click('#logForm button[type="submit"]');
        await p.waitForSelector('.effekt-vorhang', { timeout: 5000 });
        await p.waitForFunction(() => location.hash === '#/diary', null, { timeout: 8000 });
        await p.waitForFunction(() => !document.querySelector('.effekt-vorhang'), null, { timeout: 8000 });
        assert.ok(await p.locator('.page--diary .diary-entry').count() >= 3);
        await p.waitForSelector('.effekt-plakette', { timeout: 5000 });
        assert.match(await p.locator('.effekt-buehne__text').innerText(), /Mozarts Da-Ponte-Opern/);
        // Antippen schließt.
        await p.click('.effekt-buehne');
        assert.equal(await p.locator('.effekt-buehne').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne Effekte (wie in allen anderen Tests): kein Vorhang, keine Plakette, trotzdem ins Tagebuch', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log?house=semperoper&opera=cosi-fan-tutte', {
        an: false, besuche: [besuch(1, 'nozze-di-figaro', 'semperoper', '2026-03-01'), besuch(2, 'don-giovanni', 'semperoper', '2026-04-01')],
    });
    try {
        await p.waitForSelector('#ratingWidget .star');
        await p.locator('#ratingWidget .star').nth(4).click({ position: { x: 20, y: 10 } });
        await p.click('#logForm button[type="submit"]');
        await p.waitForFunction(() => location.hash === '#/diary', null, { timeout: 8000 });
        await p.waitForTimeout(1500);
        assert.equal(await p.locator('.effekt-ebene').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Profil: die Zahlen rattern hoch und stehen danach unverändert da', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile', {
        besuche: Array.from({ length: 7 }, (_, i) => besuch(i + 1, ['tosca', 'aida', 'carmen', 'rigoletto', 'norma', 'otello', 'fidelio'][i], 'semperoper', `2026-0${i + 1}-10`)),
    });
    try {
        await p.waitForSelector('.profile-stats .stat-card__number');
        await p.waitForFunction(() => window.__animiert.includes('fallblatt'), null, { timeout: 5000 });
        await p.waitForFunction(() => !document.querySelector('.profile-stats .fallblatt'), null, { timeout: 6000 });
        assert.equal((await p.locator('.profile-stats .stat-card__number').first().textContent()).trim(), '7');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('leeres Tagebuch: der Souffleur, und der Knopf zum Loggen bleibt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/diary');
    try {
        await p.waitForSelector('.souffleur');
        assert.match(await p.locator('.souffleur__blase').innerText(), /Psst/);
        assert.equal(await p.locator('.empty-state a[href="#/log"]').count(), 1);
    } finally { await ctx.close(); }
});

test('Abend, Werkseite, 404: Besetzung gedruckt, Lichtreflex, Scheinwerfer', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/visit/${besuch(1).id}`, {
        besuche: [besuch(1, 'tosca', 'semperoper', '2026-03-01', { conductor: 'Christian Thielemann', cast_list: 'Anna Netrebko (Tosca)\nJonas Kaufmann (Cavaradossi)' })],
    });
    try {
        await p.waitForSelector('.review-card__credits .besetzung-liste__name');
        // Die Effekte kommen per import() nach; auf die Druck-Animation der Namen warten.
        await p.waitForFunction(() => window.__animiert.includes('besetzung-liste__name'), null, { timeout: 3000 });

        await p.evaluate(() => { location.hash = '#/opera/tosca'; });
        await p.waitForSelector('.detail-hero .effekt-reflex', { timeout: 10000 });
        assert.equal(await p.locator('.effekt-reflex').evaluate(e => getComputedStyle(e).pointerEvents), 'none');

        await p.evaluate(() => { location.hash = '#/gibtsnicht'; });
        await p.waitForSelector('.nicht-gefunden .effekt-kegel', { timeout: 10000 });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Eintrittskarte und Pausensekt laufen ohne Fehler und räumen sich weg', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/');
    try {
        await p.evaluate(async () => {
            const fx = await import('/src/effekte.js');
            const knopf = document.createElement('button');
            knopf.textContent = 'Vormerken';
            knopf.style.cssText = 'position:fixed;left:150px;top:300px';
            document.body.appendChild(knopf);
            window.__karte = fx.ticketAbriss(knopf);
            fx.pausensekt('Ihr seid jetzt befreundet');
        });
        await p.waitForSelector('.effekt-ticket');
        await p.waitForSelector('.effekt-glas');
        await p.evaluate(() => window.__karte);
        assert.equal(await p.locator('.effekt-ticket').count(), 0);
        await p.waitForFunction(() => !document.querySelector('.effekt-buehne'), null, { timeout: 6000 });
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
