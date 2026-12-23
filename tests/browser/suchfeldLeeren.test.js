// Das × in den Suchfeldern (seit 23.12.2026): löscht alles Getippte auf
// einmal, und Trefferliste, Auswahl und gemerkter Stand gehen mit.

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

const UID = '11111111-1111-1111-1111-111111111111';
const BESUCHE = [
    { id: 'aaaaaaaa-1111-4000-8000-000000000001', user_id: UID, opera_id: 'tosca', house_id: 'semperoper', date: '2026-03-01', rating: 5, conductor: 'Kirill Petrenko', director: 'Barrie Kosky' },
    { id: 'aaaaaaaa-1111-4000-8000-000000000002', user_id: UID, opera_id: 'aida', house_id: 'semperoper', date: '2026-04-01', rating: 4 },
];

async function oeffne(hash, { breite = 390 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: breite, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(b => { window.__besucheVorgabe = b; }, BESUCHE);
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

const kreuz = feld => `${feld} + .leerbar__knopf`;

/** Tippen, × antippen, und das Feld ist leer, hat den Fokus und kein × mehr. */
async function leeren(p, feld, text) {
    await p.waitForSelector(feld);
    if (await p.inputValue(feld)) await p.fill(feld, '');
    assert.equal(await p.isVisible(kreuz(feld)), false, `${feld}: × im leeren Feld`);
    await p.fill(feld, text);
    const [f, k] = [await p.locator(feld).boundingBox(), await p.locator(kreuz(feld)).boundingBox()];
    assert.ok(k.width >= 44 && k.height >= 38, `${feld}: × zu klein (${k.width} × ${k.height})`);
    assert.ok(k.x + k.width <= f.x + f.width + 1 && k.y >= f.y - 1 && k.y + k.height <= f.y + f.height + 1, `${feld}: × ragt aus dem Feld`);
    await p.click(kreuz(feld));
    assert.equal(await p.inputValue(feld), '', `${feld}: nicht geleert`);
    assert.equal(await p.isVisible(kreuz(feld)), false, `${feld}: × bleibt stehen`);
    assert.equal(await p.evaluate(() => `#${document.activeElement?.id}`), feld, `${feld}: Fokus weg`);
}

test('Opern, Häuser, Tagebuch: das × zeigt wieder alles und vergisst die Suche', { skip: fehltPlaywright, timeout: 90000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/operas');
    try {
        for (const [hash, feld, karten, speicher] of [
            ['#/operas', '#operaSearch', '#operasGrid > *', 'operas_search'],
            ['#/houses', '#houseSearch', '#housesGrid > *', 'houses_search'],
        ]) {
            await p.evaluate(h => { location.hash = h; }, hash);
            await p.waitForSelector(karten);
            const alle = await p.locator(karten).count();
            await p.fill(feld, 'xyzxyz');
            assert.notEqual(await p.locator(karten).count(), alle);
            await leeren(p, feld, 'dresden');
            assert.equal(await p.locator(karten).count(), alle, `${hash}: nicht wieder alles da`);
            assert.equal(await p.evaluate(s => sessionStorage.getItem(s), speicher), '');
        }
        await p.evaluate(() => { location.hash = '#/diary'; });
        await p.waitForSelector('#diarySearch', { state: 'visible' });
        await p.fill('#diarySearch', 'tosca');
        await p.waitForFunction(() => !document.querySelector('#diaryContent').textContent.includes('Aida'));
        await leeren(p, '#diarySearch', 'tosca');
        await p.waitForFunction(() => /Aida[\s\S]*Tosca/.test(document.querySelector('#diaryContent').textContent));
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Loggen: das × nimmt auch das gewählte Haus und Werk zurück', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log');
    try {
        for (const [feld, id, liste, text] of [
            ['#houseInput', '#houseId', '#houseList', 'semper'],
            ['#operaInput', '#operaId', '#operaList', 'tosca'],
        ]) {
            await leeren(p, feld, text);
            assert.equal(await p.isVisible(liste), false, `${feld}: Vorschläge bleiben offen`);

            await p.fill(feld, text);
            await p.locator(`${liste} .autocomplete__item`).first().click();
            assert.notEqual(await p.inputValue(id), '');
            // Die App hat das Feld selbst gefüllt – auch dann steht das × da.
            await p.click(kreuz(feld));
            assert.deepEqual([await p.inputValue(feld), await p.inputValue(id)], ['', '']);
        }
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Loggen: das × leert Dirigent und Regie und bringt die eigenen Vorschläge zurück', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/log');
    try {
        await p.click('#mitwirkendeBlock > summary');
        for (const [feld, liste, name] of [
            ['#conductorInput', '#conductorList', 'Kirill Petrenko'],
            ['#directorInput', '#directorList', 'Barrie Kosky'],
        ]) {
            await leeren(p, feld, 'xyz');
            // Wie beim Antippen des leeren Felds: die Namen aus dem Tagebuch.
            assert.equal(await p.locator(`${liste} .autocomplete__item`).allInnerTexts().then(t => t.join()), name);
            await p.locator(`${liste} .autocomplete__item`).click();
            assert.equal(await p.inputValue(feld), name);
            assert.equal(await p.isVisible(kreuz(feld)), true, `${feld}: kein × nach der Auswahl`);
        }
        // Das eine × rührt das andere Feld nicht an.
        await p.click(kreuz('#conductorInput'));
        assert.deepEqual([await p.inputValue('#conductorInput'), await p.inputValue('#directorInput')], ['', 'Barrie Kosky']);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Bearbeiten: ein mit × geleerter Dirigent ist nach dem Speichern weg, die Regie bleibt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/log?edit=${BESUCHE[0].id}`);
    try {
        await p.waitForSelector('#conductorInput');
        assert.equal(await p.inputValue('#conductorInput'), 'Kirill Petrenko');
        await p.click(kreuz('#conductorInput'));
        await p.click('#logForm [type="submit"]');
        await p.waitForFunction(() => !location.hash.startsWith('#/log'));
        const gespeichert = await p.evaluate(async (id) => {
            const { store } = await import('/src/store/store.js');
            const { visitCredits } = await import('/src/utils.js');
            const c = visitCredits(store.getVisitsByUser('user-me').find(v => v.id === id));
            return [c.conductor, c.director];
        }, BESUCHE[0].id);
        assert.deepEqual(gespeichert, ['', 'Barrie Kosky']);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('In der Nähe: das × nimmt den Ort zurück, auch einen unbekannten', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/naehe');
    try {
        await p.fill('#naeheOrt', 'Wien');
        await p.waitForFunction(() => /ab Wien/.test(document.querySelector('#naeheStandort').textContent));
        await p.click(kreuz('#naeheOrt'));
        assert.match(await p.textContent('#naeheStandort'), /Ohne Ort/);

        await p.fill('#naeheOrt', 'Atlantis');
        await p.press('#naeheOrt', 'Enter');
        assert.equal(await p.getAttribute('#naeheOrt', 'aria-invalid'), '');
        await p.click(kreuz('#naeheOrt'));
        assert.equal(await p.getAttribute('#naeheOrt', 'aria-invalid'), null);
        await leeren(p, '#naeheOrt', 'Leip');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Personen und Listen: jedes Suchfeld hat das ×', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen', { breite: 1280 });
    try {
        await leeren(p, '#personenSuche', 'anna');
        assert.equal(await p.isHidden('#personenTreffer'), true);

        await p.evaluate(() => { location.hash = '#/lists'; });
        await p.click('.create-list-btn');
        await leeren(p, '#listItemSearch', 'tosca');
        assert.equal(await p.isVisible('#listItemResults'), false);
        await p.selectOption('#listType', 'abende');
        await leeren(p, '#abendSuche', 'tosca');
        assert.match(await p.textContent('#abendTrefferZahl'), /2 Abende/);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
