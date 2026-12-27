// Was ein Rundgang mit dem iPhone-Simulator am 27.12.2026 fand: Stellen, an
// denen die App stumm blieb, zu viel fragte oder das Wichtige verdeckte.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase, vorhangAuf } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';
const UID = '11111111-1111-1111-1111-111111111111';
const FREUND = '22222222-2222-2222-2222-222222222222';
const HANDY = { width: 390, height: 844 };

let browser, server;
before(async () => {
    if (!pw) return;
    server = await starteServer();
    browser = await starteBrowser(pw.chromium);
}, { timeout: 120000 });
after(async () => { await browser?.close(); await server?.schliessen(); });

const abend = (n, werk, haus, date, mehr = {}) => ({ id: `aaaaaaaa-1111-4000-8000-00000000000${n}`, user_id: UID, opera_id: werk, house_id: haus, date, rating: 4, created_at: `${date}T22:30:00Z`, ...mehr });
const BESUCHE = [abend(1, 'tosca', 'semperoper', '2026-05-19'), abend(2, 'aida', 'semperoper', '2026-04-07'), abend(3, 'carmen', 'oper-leipzig', '2025-11-07')];

async function oeffne(hash, { besuche = BESUCHE, konto = true, viewport = HANDY, uhr = null, vorher = null, kontext = {} } = {}) {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce', ...kontext });
    const p = await ctx.newPage();
    const fehler = [], fragen = [];
    p.on('pageerror', e => fehler.push(e.message));
    p.on('dialog', d => { fragen.push(d.message()); d.dismiss(); });
    if (uhr) await p.clock.install({ time: uhr });
    await ctx.route('https://upload.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
    // Die Ortung über die IP-Adresse ("Besuch loggen") wählte sonst ein Haus vor.
    await ctx.route(/ipwho\.is|geojs\.io/, r => r.abort());
    await p.addInitScript(([b, k]) => { window.__besucheVorgabe = b; if (!k) window.__ohneSitzungVorgabe = true; }, [besuche, konto]);
    if (vorher) await p.addInitScript(vorher);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
    await vorhangAuf(p);
    return { ctx, p, fehler, fragen };
}

// ── Loggen ─────────────────────────────────────────────────

test('Speichern ohne Angaben sagt an jedem Feld, was fehlt, und geht zum ersten', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log', { besuche: [] });
    try {
        await p.waitForSelector('#logForm');
        await p.click('#logForm button[type="submit"]');
        assert.deepEqual(await p.$$eval('.feld-fehler', f => f.map(x => x.id)), ['houseInputFehler', 'operaInputFehler', 'ratingWidgetFehler']);
        assert.equal(await p.evaluate(() => document.activeElement.id), 'houseInput');
        assert.equal(await p.getAttribute('#houseInput', 'aria-describedby'), 'houseInputFehler');
        assert.equal(await p.getAttribute('#houseInput', 'aria-invalid'), 'true');
        // Der erste Fehler steht im Bild, nicht irgendwo darüber.
        const oben = await p.locator('#houseInputFehler').evaluate(e => e.getBoundingClientRect().top);
        assert.ok(oben > 60 && oben < 780, `Fehler bei ${oben}px`);

        // Ausgefüllt verschwindet die Zeile, die anderen bleiben.
        await p.fill('#houseInput', 'Semper');
        await p.locator('#houseList .autocomplete__item').first().click();
        assert.deepEqual(await p.$$eval('.feld-fehler', f => f.map(x => x.id)), ['operaInputFehler', 'ratingWidgetFehler']);
        assert.equal(await p.getAttribute('#houseInput', 'aria-invalid'), null);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ein Name ohne Treffer sagt das, und Enter nimmt den einzigen Treffer', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/log', { besuche: [] });
    try {
        await p.waitForSelector('#logForm');
        await p.fill('#operaInput', 'Tocsa');
        assert.match(await p.textContent('#operaList'), /Nichts zu „Tocsa“ gefunden/);
        assert.equal(await p.getAttribute('#operaInput', 'autocorrect'), 'off');
        await p.fill('#operaInput', 'Tosca');
        await p.press('#operaInput', 'Enter');
        assert.equal(await p.inputValue('#operaId'), 'tosca');
        assert.equal(await p.locator('.feld-fehler').count(), 0, 'Enter hat das Formular abgeschickt');
    } finally { await ctx.close(); }
});

for (const [name, stunde, tag] of [['nachts der Abend davor', 0, 26], ['tags der Tag selbst', 14, 27]]) {
    test(`Datum im leeren Formular: ${name}`, { skip: fehltPlaywright, timeout: 60000 }, async () => {
        const { ctx, p } = await oeffne('#/log', { uhr: new Date(2026, 11, 27, stunde, 40) });
        try {
            await p.waitForSelector('#logForm');
            assert.equal(await p.inputValue('#visitDate'), `2026-12-${tag}`);
        } finally { await ctx.close(); }
    });
}

// ── Kataloge ───────────────────────────────────────────────

for (const [seite, id, suche, knopf] of [['#/operas', 'operaFilter', '#operaSearch', '#suggestOperaBtn'], ['#/houses', 'houseFilter', '#houseSearch', '#suggestHouseBtn']]) {
    test(`${seite}: am Handy klappt "Filter" auf und bleibt nach Zurück offen; beim Suchen zählt die Liste`, { skip: fehltPlaywright, timeout: 60000 }, async () => {
        const { ctx, p, fehler } = await oeffne(seite);
        try {
            await p.waitForSelector(suche);
            assert.equal(await p.isVisible(`#${id}`), false);
            assert.equal(await p.locator('.treffer-zahl').innerText(), '');
            await p.click(`#${id}Knopf`);
            assert.equal(await p.isVisible(`#${id}`), true);
            await p.locator(`#${id} .chip`).nth(1).click();
            assert.equal(await p.locator('.filter-knopf__zahl').innerText(), '1');
            assert.match(await p.locator('.treffer-zahl').innerText(), /^\d+ Treffer$/);

            await p.locator('.card-grid a, .card-grid [data-id], .card-grid > *').first().click();
            await p.waitForSelector('.detail-hero');
            await p.goBack();
            await p.waitForSelector(suche);
            assert.equal(await p.isVisible(`#${id}`), true, 'die Filter sind wieder zu');

            await p.locator(`#${id} .chip`).first().click();
            await p.fill(suche, 'xyzz');
            assert.equal(await p.locator('.treffer-zahl').innerText(), 'Keine Treffer');
            // Der Knopf zum Vorschlagen steht jetzt gleich unter der leeren Liste.
            const [liste, vorschlag] = await p.evaluate(k => [document.querySelector('.card-grid').getBoundingClientRect().bottom, document.querySelector(k).getBoundingClientRect().top], knopf);
            assert.ok(vorschlag >= liste && vorschlag < liste + 80, `Liste bis ${liste}, Knopf ab ${vorschlag}`);
            assert.deepEqual(fehler, []);
        } finally { await ctx.close(); }
    });

    test(`${seite}: am Rechner stehen die Filter offen, ohne Knopf`, { skip: fehltPlaywright, timeout: 60000 }, async () => {
        const { ctx, p } = await oeffne(seite, { viewport: { width: 1200, height: 900 } });
        try {
            await p.waitForSelector(suche);
            assert.equal(await p.isVisible(`#${id}`), true);
            assert.equal(await p.isVisible(`#${id}Knopf`), false);
            const [vorschlag, feld] = await p.evaluate(([k, s]) => [k, s].map(x => document.querySelector(x).getBoundingClientRect().top), [knopf, suche]);
            assert.ok(vorschlag < feld, 'der Knopf zum Vorschlagen gehört am Rechner nach oben');
        } finally { await ctx.close(); }
    });
}

// ── Anmelden, Stöbern ──────────────────────────────────────

test('ohne Konto steht "Anmelden" im Menü, mit Konto nicht', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    for (const konto of [false, true]) {
        const { ctx, p } = await oeffne('#/operas', { konto });
        try {
            await p.waitForSelector('#operaSearch');
            await p.click('#mobileMenuToggle');
            assert.equal(await p.isVisible('.nav-link--anmelden'), !konto);
            if (konto) continue;
            await p.click('.nav-link--anmelden');
            await p.waitForSelector('#loginForm');
        } finally { await ctx.close(); }
    }
});

test('"Erst mal stöbern": Termine und Werke zuerst, der leere Feed am Ende', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/', { besuche: [], konto: false });
    try {
        await p.click('.landing [data-stoebern]');
        await p.waitForSelector('.start-werke__werk');
        await p.waitForFunction(() => document.querySelector('.page--home .section:last-child .feed-leer'));
        const titel = await p.$$eval('.page--home .section__title', hs => hs.map(h => h.textContent.trim()));
        assert.deepEqual(titel.slice(0, 2), ['Demnächst auf der Bühne', 'Viel gespielt']);
        assert.equal(titel.at(-1), 'Von deinen Freunden');
        const ziele = await p.$$eval('.start-werke__werk', as => as.map(a => a.getAttribute('href')));
        assert.equal(ziele.length, 12);
        for (const z of ziele) assert.match(z, /^#\/opera\/[a-z0-9-]+$/);
        // Jedes Werk und jedes Haus nur einmal.
        const abende = await p.$$eval('.start-naehe__abend', as => as.map(a => [a.getAttribute('href'), a.querySelector('.start-naehe__wo').textContent]));
        assert.equal(new Set(abende.map(a => a[0])).size, abende.length);
        assert.equal(new Set(abende.map(a => a[1])).size, abende.length);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

// ── Standort ───────────────────────────────────────────────

test('nach dem Standort fragt "In der Nähe" gleich, "Aktuelle Termine" erst auf Antippen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const mitschreiben = () => {
        window.__standortFragen = 0;
        navigator.geolocation.getCurrentPosition = (ja) => { window.__standortFragen++; ja({ coords: { latitude: 51.34, longitude: 12.37 } }); };
        navigator.permissions.query = async () => ({ state: 'prompt' });
    };
    const { ctx, p } = await oeffne('#/opera/la-boheme', { vorher: mitschreiben });
    try {
        await p.click('#termineToggle');
        await p.waitForSelector('#operaTermine .spielplan-block');
        await p.waitForTimeout(300);
        assert.equal(await p.evaluate(() => window.__standortFragen), 0);
        const knopf = p.locator('.spielplan-naechste');
        if (await p.locator('#operaTermine .spielplan-eintrag').count() > 1) {
            await knopf.click();
            await p.waitForFunction(() => !document.querySelector('.spielplan-naechste'));
            assert.equal(await p.evaluate(() => window.__standortFragen), 1);
            assert.match(await p.locator('#operaTermine').innerText(), /\d+ km/);
        }
        await p.evaluate(() => { localStorage.removeItem('opernlog:position'); window.__standortFragen = 0; location.hash = '#/naehe'; });
        await p.waitForFunction(() => window.__standortFragen === 1);
        await p.waitForFunction(() => /ab deinem Standort/.test(document.querySelector('#naeheStandort')?.textContent));

        // Wer ihn dort gegeben hat, bekommt auch die Termine gleich geordnet, ohne Knopf.
        await p.evaluate(() => { window.__standortFragen = 0; location.hash = '#/opera/tosca'; });
        await p.waitForFunction(() => document.querySelector('#termineToggle') && location.hash === '#/opera/tosca');
        await p.locator('#termineToggle').click();
        await p.waitForFunction(() => window.__standortFragen === 1);
        assert.equal(await p.locator('.spielplan-naechste').count(), 0);
    } finally { await ctx.close(); }
});

// ── Kleineres ──────────────────────────────────────────────

test('ein Kommentar, der nicht ankommt, steht wieder im Feld', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const fremd = { ...abend(4, 'la-traviata', 'semperoper', '2026-05-20', { user_id: FREUND }), profiles: { id: FREUND, username: 'Freundin', avatar_initials: 'FR', avatar_icon: null } };
    const { ctx, p } = await oeffne('#/', { besuche: [...BESUCHE, fremd], vorher: `window.__followsVorgabe = [{ follower_id: '${UID}', following_id: '${FREUND}' }];` });
    try {
        const karte = p.locator('.feed-list .review-card').first();
        await karte.locator('[data-action="comment"]').click();
        await karte.locator('.comment-input').fill('Was für ein zweiter Akt!');
        await p.evaluate(() => { window.__insertFehler = { message: 'Failed to fetch' }; });
        await karte.locator('.submit-comment').click();
        await p.waitForSelector('.toast--error');
        assert.equal(await karte.locator('.comment-input').inputValue(), 'Was für ein zweiter Akt!');
        assert.equal(await karte.locator('.review-card__comment-input').isVisible(), true);
    } finally { await ctx.close(); }
});

test('die Löschfrage nennt den Abend, und Stift und Papierkorb liegen auseinander', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fragen } = await oeffne('#/diary');
    try {
        const zeile = p.locator('.diary-entry').first();
        await zeile.waitFor();
        await zeile.locator('.diary-entry__delete').click();
        assert.match(fragen[0], /„Tosca“ \(Semperoper, .*2026\) wirklich löschen\? Das lässt sich nicht rückgängig machen\./);
        const luecke = await zeile.locator('.diary-entry__actions').evaluate(e => {
            const k = [...e.children].slice(-2).map(x => x.getBoundingClientRect());
            return k[1].left - k[0].right;
        });
        assert.ok(luecke >= 16, `nur ${luecke}px Abstand`);
    } finally { await ctx.close(); }
});

test('Knöpfe eines hohen Fensters sind ohne Scrollen zu sehen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/lists', { viewport: { width: 390, height: 560 } });
    try {
        await p.click('.create-list-btn, #createListBtn');
        const m = await p.locator('#createListModal .form-actions').evaluate(e => ({ unten: e.getBoundingClientRect().bottom, hoehe: innerHeight, scroll: e.parentElement.scrollTop, ueber: e.parentElement.scrollHeight - e.parentElement.clientHeight }));
        assert.ok(m.ueber > 0, 'das Fenster passt ganz ins Bild, der Test prüft nichts');
        assert.equal(m.scroll, 0);
        assert.ok(m.unten <= m.hoehe, `Knöpfe enden bei ${m.unten} von ${m.hoehe}`);
    } finally { await ctx.close(); }
});

test('Terminfenster mit vielen Terminen: der Hinweis steht über der Liste, frei von den Knöpfen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/opera/tosca', { viewport: { width: 390, height: 600 } });
    try {
        await p.evaluate(async () => {
            const { spielplan } = await import('/src/data/spielplan.js');
            const heute = new Date().toISOString().slice(0, 10);
            const viele = spielplan.map(e => ({ ...e, n: e.termine.filter(t => t > heute).length })).sort((a, b) => b.n - a.n)[0];
            const { kalenderWahl } = await import('/src/components/KalenderWahl.js');
            kalenderWahl(viele.werk, viele.haus, {});
        });
        await p.waitForSelector('.kalender-wahl__hinweis');
        const m = await p.evaluate(() => {
            const r = s => document.querySelector(s).getBoundingClientRect();
            return { hinweis: r('.kalender-wahl__hinweis').bottom, liste: r('.kalender-wahl__liste').top, knoepfe: r('.kalender-wahl .form-actions').top, zeilen: document.querySelectorAll('.kalender-wahl__zeile').length };
        });
        assert.ok(m.zeilen >= 5, `nur ${m.zeilen} Termine, der Test prüft nichts`);
        assert.ok(m.hinweis <= m.liste && m.hinweis < m.knoepfe, JSON.stringify(m));
    } finally { await ctx.close(); }
});

test('quer gehalten liegt nichts unter der Kamera, und die Tagebuchzeile zeigt den Titel ganz', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/diary', { viewport: { width: 844, height: 390 } });
    try {
        const cdp = await ctx.newCDPSession(p);
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 59, right: 59, bottom: 21 } });
        await p.waitForSelector('.diary-entry');
        const m = await p.evaluate(() => {
            const r = s => document.querySelector(s).getBoundingClientRect();
            const t = document.querySelector('.diary-entry__title');
            return { menue: r('.nav-link').left, rand: r('.main-nav').right, inhalt: r('.page').left, rechts: r('.page').right, titel: t.scrollWidth - t.clientWidth, breite: t.clientWidth };
        });
        assert.ok(m.menue >= 59, `Menü beginnt bei ${m.menue}`);
        assert.ok(m.inhalt >= m.rand - 1, `Inhalt ab ${m.inhalt}, Leiste bis ${m.rand}`);
        assert.ok(m.rechts <= 844 - 59 + 1, `Inhalt bis ${m.rechts}`);
        assert.ok(m.titel <= 0 && m.breite > 40, 'der Titel ist abgeschnitten');
    } finally { await ctx.close(); }
});

test('eine kurze Meldung bricht am Handy nicht um und steht in der Mitte', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/operas');
    try {
        await p.evaluate(async () => { (await import('/src/components/Toast.js')).showToast('Tosca steht jetzt auf deiner Wunschliste.'); });
        const m = await p.locator('.toast').evaluate(e => { const r = e.getBoundingClientRect(); return { h: r.height, l: r.left, r: innerWidth - r.right }; });
        assert.ok(m.h < 50, `${m.h}px hoch`);
        assert.ok(Math.abs(m.l - m.r) <= 1 && m.l >= 16, `links ${m.l}, rechts ${m.r}`);
    } finally { await ctx.close(); }
});

test('Hausseite: Schnitt und Zahl der Bewertungen stehen nur einmal da', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/house/semperoper');
    try {
        await p.waitForSelector('.detail-hero__rating-count');
        // Die 4,0 an den einzelnen Besprechungen sind deren eigene Wertung.
        const ausserhalb = await p.$$eval('.star-rating__number', zs => zs.filter(z => !z.closest('.review-card')).map(z => z.textContent.trim()));
        assert.deepEqual(ausserhalb, ['4,0']);
        assert.equal((await p.locator('.page').innerText()).match(/\d+ Bewertung/g)?.length ?? 0, 1);
    } finally { await ctx.close(); }
});
