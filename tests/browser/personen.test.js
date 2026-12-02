// Der Bereich "Personen" (#/personen, seit 1.12.2026) und die kommenden
// Abende auf der Personenseite. Die Termine kommen aus einer festen
// person/personen.json, die eigenen Abende aus dem Supabase-Ersatz.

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

const heute = new Date();
const iso = tage => { const d = new Date(heute); d.setDate(d.getDate() + tage); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const INDEX = {
    stand: iso(0),
    personen: [
        { id: 'anna-netrebko', name: 'Anna Netrebko', abende: [[iso(10), 'tosca', 'semperoper', 'Floria Tosca'], [iso(40), 'aida', 'semperoper', 'Aida']] },
        { id: 'olena-tokar', name: 'Olena Tokar', abende: [[iso(3), 'carmen', 'oper-leipzig', 'Micaëla'], [iso(5), 'carmen', 'oper-leipzig', 'Micaëla'], [iso(8), 'carmen', 'oper-leipzig', 'Micaëla']] },
        { id: 'barrie-kosky', name: 'Barrie Kosky', abende: [[iso(2), 'carmen', 'komische-oper-berlin', 'Regie']] },
    ],
};

const UID = '11111111-1111-1111-1111-111111111111';
const BESUCHE = [
    { id: 'aaaaaaaa-1111-4000-8000-000000000001', user_id: UID, opera_id: 'tosca', house_id: 'semperoper', date: '2026-03-01', rating: 5,
        conductor: 'Christian Thielemann', cast_list: 'Anna Netrebko (Tosca)\nJonas Kaufmann (Cavaradossi)' },
    { id: 'aaaaaaaa-1111-4000-8000-000000000002', user_id: UID, opera_id: 'aida', house_id: 'semperoper', date: '2026-04-01', rating: 4,
        cast_list: 'Anna Netrebko (Aida)' },
];

async function oeffne(hash, { index = INDEX, besuche = BESUCHE } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(b => { window.__besucheVorgabe = b; }, besuche);
    await p.route('**/person/personen.json', r => index
        ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(index) })
        : r.fulfill({ status: 404, body: '' }));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

const namen = (p, sel) => p.$$eval(sel, els => els.map(e => e.textContent.trim()));

test('drei Abschnitte: deine Stimmen, wieder zu hören, viel auf der Bühne', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen');
    try {
        await p.waitForSelector('#vielAufDerBuehne');
        assert.deepEqual((await namen(p, '#deineStimmen .personen-karte__name')).slice(0, 1), ['Anna Netrebko'], 'mit zwei Abenden vorn');
        assert.deepEqual(await namen(p, '#wiederZuHoeren .personen-zeile__name'), ['Anna Netrebko']);
        assert.match(await p.textContent('#wiederZuHoeren .personen-zeile__unter'), /Tosca · Semperoper · .* und 1 weitere/);
        // Regie allein zählt nicht als "auf der Bühne".
        assert.deepEqual(await namen(p, '#vielAufDerBuehne .personen-zeile__name'), ['Olena Tokar', 'Anna Netrebko']);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('die Suche findet eigene und fremde Namen und führt auf die Personenseite', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen');
    try {
        await p.waitForSelector('#vielAufDerBuehne');
        await p.fill('#personenSuche', 'tok');
        await p.waitForSelector('#personenTreffer:not([hidden]) .personen-zeile');
        assert.deepEqual(await namen(p, '#personenTreffer .personen-zeile__name'), ['Olena Tokar']);
        assert.equal(await p.isHidden('#personenAbschnitte'), true);
        // Die Suche wartet seit 2.12.2026 kurz aufs Weitertippen: erst auf
        // die neuen Treffer warten, dann lesen.
        const trefferNamen = async (erwartet) => p.waitForFunction(n =>
            [...document.querySelectorAll('#personenTreffer .personen-zeile__name')].map(e => e.textContent.trim()).join('|') === n, erwartet);
        await p.fill('#personenSuche', 'kaufmann');
        await trefferNamen('Jonas Kaufmann');
        assert.match(await p.textContent('#personenTreffer .personen-zeile__unter'), /1 Abend mit dir/);
        await p.fill('#personenSuche', 'niemandda');
        await p.waitForFunction(() => /Niemand gefunden/.test(document.querySelector('#personenTreffer').textContent));
        await p.fill('#personenSuche', 'tokar');
        await trefferNamen('Olena Tokar');
        await p.click('#personenTreffer .personen-zeile');
        await p.waitForFunction(() => location.hash === '#/person/Olena%20Tokar');
        // Auf der Personenseite: die kommenden Abende.
        await p.waitForSelector('#personTermine:not([hidden]) .person-abende__eintrag');
        assert.equal(await p.locator('#personTermine .person-abende__eintrag').count(), 3);
        assert.match(await p.textContent('#personTermine'), /Demnächst auf der Bühne[\s\S]*Carmen[\s\S]*Oper Leipzig/);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Rollenfilter, Trefferzahl und Tastatur machen die Suche bedienbar', { skip: fehltPlaywright }, async () => {
    const rollen = { stand: iso(0), personen: [
        { id: 'sopran', name: 'Sopran Beispiel', abende: [[iso(2), 'tosca', 'semperoper', 'Floria Tosca']] },
        { id: 'dirigent', name: 'Dirigent Beispiel', abende: [[iso(3), 'tosca', 'semperoper', 'Dirigat']] },
        { id: 'regie', name: 'Regie Beispiel', abende: [[iso(4), 'tosca', 'semperoper', 'Regie']] },
    ] };
    const { ctx, p, fehler } = await oeffne('#/personen', { index: rollen, besuche: [] });
    try {
        await p.waitForSelector('#vielAufDerBuehne');
        assert.equal(await p.getAttribute('[data-rolle="alle"]', 'aria-pressed'), 'true');

        await p.click('[data-rolle="dirigat"]');
        await p.waitForFunction(() => document.querySelector('#vielAufDerBuehne')?.textContent.includes('Dirigent Beispiel'));
        assert.deepEqual(await namen(p, '#vielAufDerBuehne .personen-zeile__name'), ['Dirigent Beispiel']);
        assert.equal(await p.getAttribute('[data-rolle="dirigat"]', 'aria-pressed'), 'true');
        assert.equal(await p.getAttribute('[data-rolle="alle"]', 'aria-pressed'), 'false');

        // Ein Blick auf die Person und Zurück lässt den gefilterten Überblick
        // stehen, statt ihn wieder auf "Alle" zu setzen.
        await p.evaluate(() => { location.hash = '#/person/Dirigent%20Beispiel'; });
        await p.waitForSelector('.page--person-detail');
        await p.goBack();
        await p.waitForSelector('.page--personen');
        await p.waitForFunction(() => document.querySelector('#vielAufDerBuehne')?.textContent.includes('Dirigent Beispiel'));
        assert.equal(await p.getAttribute('[data-rolle="dirigat"]', 'aria-pressed'), 'true');

        await p.click('[data-rolle="alle"]');
        await p.click('[data-rolle="regie"]');
        await p.waitForFunction(() => document.querySelector('#vielAufDerBuehne')?.textContent.includes('Regie Beispiel'));
        assert.deepEqual(await namen(p, '#vielAufDerBuehne .personen-zeile__name'), ['Regie Beispiel']);

        await p.click('[data-rolle="alle"]');
        await p.fill('#personenSuche', 'beispiel');
        await p.waitForSelector('#personenTreffer .personen-zeile');
        assert.match(await p.textContent('.personen-treffer__anzahl'), /3 Treffer/);
        await p.press('#personenSuche', 'ArrowDown');
        assert.equal(await p.evaluate(() => document.activeElement?.classList.contains('personen-zeile')), true);
        await p.keyboard.press('Escape');
        assert.equal(await p.inputValue('#personenSuche'), '');
        assert.equal(await p.isHidden('#personenAbschnitte'), false);
        assert.equal(await p.evaluate(() => document.activeElement?.id), 'personenSuche');

        await p.fill('#personenSuche', 'sopran');
        await p.waitForSelector('#personenSucheLoeschen:not([hidden])');
        await p.click('#personenSucheLoeschen');
        assert.equal(await p.inputValue('#personenSuche'), '');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne Termine-Datei bleibt "Deine Stimmen", der Rest fehlt ohne Fehler', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen', { index: null });
    try {
        await p.waitForSelector('#deineStimmen');
        assert.equal(await p.locator('#wiederZuHoeren, #vielAufDerBuehne').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('im Menü, #/person ohne Namen führt zur Übersicht, und die Personenseite markiert "Personen"', { skip: fehltPlaywright }, async () => {
    const { ctx, p } = await oeffne('#/person');
    try {
        await p.waitForSelector('.page--personen');
        assert.equal(await p.locator('.nav-link[data-nav="#/personen"]').count(), 1);
        await p.evaluate(() => { location.hash = '#/person/Anna%20Netrebko'; });
        await p.waitForSelector('.page--person-detail');
        assert.equal(await p.getAttribute('.nav-link[data-page="personen"]', 'class').then(c => c.includes('nav-link--active')), true);
    } finally { await ctx.close(); }
});

test('mehr als sechs kommende Abende: der Rest lässt sich aufklappen', { skip: fehltPlaywright }, async () => {
    const viele = { stand: iso(0), personen: [{ id: 'olena-tokar', name: 'Olena Tokar',
        abende: Array.from({ length: 9 }, (_, i) => [iso(i + 2), 'carmen', 'oper-leipzig', 'Micaëla']) }] };
    const { ctx, p, fehler } = await oeffne('#/person/Olena%20Tokar', { index: viele });
    try {
        await p.waitForSelector('#personTermine:not([hidden]) .person-termine__mehr');
        assert.equal(await p.locator('#personTermine .person-abende__eintrag:visible').count(), 6);
        assert.match(await p.textContent('.person-termine__mehr'), /3 weitere Abende zeigen/);
        await p.click('.person-termine__mehr');
        assert.equal(await p.locator('#personTermine .person-abende__eintrag:visible').count(), 9);
        assert.equal(await p.locator('.person-termine__mehr').count(), 0);
        // Die geöffneten Abende bleiben auch nach einem Blick auf ein Werk offen.
        await p.evaluate(() => { location.hash = '#/opera/carmen'; });
        await p.waitForFunction(() => location.hash === '#/opera/carmen');
        await p.goBack();
        await p.waitForSelector('#personTermine:not([hidden]) .person-abende__eintrag');
        assert.equal(await p.locator('#personTermine .person-abende__eintrag:visible').count(), 9);
        assert.equal(await p.locator('.person-termine__mehr').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ein kommender Abend führt zur Seite des Hauses, die Rolle zur Werkseite', { skip: fehltPlaywright }, async () => {
    const { ctx, p, fehler } = await oeffne('#/person/Olena%20Tokar');
    try {
        await p.route('**/src/data/spielplan.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body:
            `export const SPIELPLAN_STAND = '${iso(0)}'; export const SPIELPLAN_ZUSATZWERKE = [];
             export const spielplan = [{ werk: 'carmen', haus: 'oper-leipzig', url: 'https://www.oper-leipzig.de/carmen', termine: ['${iso(3)}'] }];` }));
        await p.reload();
        await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
        await p.waitForSelector('#personTermine:not([hidden]) .person-abende__eintrag');
        const erste = p.locator('#personTermine .person-abende__eintrag').first();
        assert.equal(await erste.locator('.person-abende__ganz').getAttribute('href'), 'https://www.oper-leipzig.de/carmen');
        assert.equal(await erste.locator('.person-abende__ganz').getAttribute('target'), '_blank');
        assert.equal(await erste.locator('.person-abende__als').getAttribute('href'), '#/opera/carmen');
        // Ein Klick mitten auf die Karte (nicht auf den Titel) geht zum Haus.
        // Per Maus an die Stelle, wie ein Finger: Playwright selbst sähe dort
        // den Link über dem Datum und wartete auf das Datum.
        const box = await erste.locator('.person-abende__datum').boundingBox();
        const oben = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [box.x + box.width / 2, box.y + box.height / 2]);
        assert.match(oben, /person-abende__ganz/, 'über dem Datum liegt der Link zum Haus');
        // Die Seite des Hauses nicht wirklich laden.
        await ctx.route('https://www.oper-leipzig.de/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<p>Haus</p>' }));
        const [neu] = await Promise.all([ctx.waitForEvent('page'), p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)]);
        await neu.waitForLoadState('domcontentloaded');
        assert.equal(neu.url(), 'https://www.oper-leipzig.de/carmen');
        await neu.close();
        // Die Rolle führt zur Werkseite, in diesem Fenster.
        await erste.locator('.person-abende__als').click();
        await p.waitForFunction(() => location.hash === '#/opera/carmen');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
