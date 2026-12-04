// Personen folgen (src/data/folgen.js, seit 4.12.2026): der Knopf auf der
// Personenseite, "Du folgst" unter Personen, die Zeile auf der Startseite und
// das Nachholen nach der Anmeldung.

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
        { id: 'olena-tokar', name: 'Olena Tokar', abende: [[iso(3), 'carmen', 'oper-leipzig', 'Micaëla'], [iso(8), 'carmen', 'oper-leipzig', 'Micaëla']] },
        { id: 'barrie-kosky', name: 'Barrie Kosky', abende: [[iso(2), 'carmen', 'komische-oper-berlin', 'Regie']] },
    ],
};

const UID = '11111111-1111-1111-1111-111111111111';
const BESUCHE = [
    { id: 'aaaaaaaa-1111-4000-8000-000000000001', user_id: UID, opera_id: 'tosca', house_id: 'semperoper', date: '2026-03-01', rating: 5,
        cast_list: 'Anna Netrebko (Tosca)' },
    { id: 'aaaaaaaa-1111-4000-8000-000000000002', user_id: UID, opera_id: 'aida', house_id: 'semperoper', date: '2026-05-01', rating: 4 },
    // Nur einmal in Berlin: das macht die Komische Oper nicht "nah".
    { id: 'aaaaaaaa-1111-4000-8000-000000000003', user_id: UID, opera_id: 'carmen', house_id: 'komische-oper-berlin', date: '2026-04-01', rating: 4 },
];

// Ein Bild von Anna Netrebko bei Wikipedia, für das runde Bild auf der Startseite.
const NETREBKO_BILD = 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Netrebko.jpg/400px-Netrebko.jpg';
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');

async function oeffne(hash, { gefolgt = [], abgemeldet = false, vorher = null, wikipedia = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([b, g, ab]) => {
        window.__besucheVorgabe = b;
        window.__gefolgtVorgabe = g;
        if (ab) window.__ohneSitzungVorgabe = true;
    }, [BESUCHE, gefolgt, abgemeldet]);
    if (vorher) await p.addInitScript(vorher);
    const termineGeladen = { n: 0 };
    await p.route('**/person/personen.json', (r) => {
        termineGeladen.n++;
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INDEX) });
    });
    await ersetzeSupabase(p);
    // Sonst bricht umgebung.js jede Anfrage an Wikipedia ab; die zuletzt angelegte Route gewinnt.
    if (wikipedia) {
        await p.route('https://*.wikipedia.org/w/api.php**', (r) => {
            const titel = new URL(r.request().url()).searchParams.get('titles');
            const seite = titel === 'Anna Netrebko'
                ? { title: titel, description: 'russisch-österreichische Opernsängerin (Sopran)', pageimage: 'Netrebko.jpg',
                    thumbnail: { source: NETREBKO_BILD, width: 400, height: 600 } }
                : { title: titel, missing: true };
            return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
                body: JSON.stringify({ query: { pages: [{ ns: 0, ...seite }] } }) });
        });
        await p.route('https://upload.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
    }
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler, termineGeladen };
}

const zeile = (name) => ({ user_id: UID, schluessel: name.toLowerCase(), name });
const namen = (p, sel) => p.$$eval(sel, els => els.map(e => e.textContent.trim()));

test('Folgen auf der Personenseite, dann unter Personen; Entfolgen nimmt es zurück', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/person/Olena%20Tokar');
    try {
        const knopf = p.locator('.person-hero .person-folgen');
        await knopf.waitFor();
        assert.equal((await knopf.textContent()).trim(), 'Folgen');
        await knopf.click();
        await p.waitForFunction(() => window.__gefolgt.length === 1);
        assert.deepEqual(await p.evaluate(() => window.__gefolgt.map(z => z.name)), ['Olena Tokar']);
        assert.equal(await knopf.getAttribute('aria-pressed'), 'true');
        assert.match(await knopf.textContent(), /Du folgst/);

        await p.evaluate(() => { location.hash = '#/personen'; });
        await p.waitForSelector('#duFolgst');
        assert.deepEqual(await namen(p, '#duFolgst .personen-zeile__name'), ['Olena Tokar']);
        assert.match(await p.textContent('#duFolgst .personen-zeile__unter'), /Carmen · Oper Leipzig · .* und 1 weitere/);

        await p.evaluate(() => { location.hash = '#/person/Olena%20Tokar'; });
        await p.locator('.person-folgen--an').click();
        await p.waitForFunction(() => window.__gefolgt.length === 0);
        assert.equal(await p.locator('.person-folgen').getAttribute('aria-pressed'), 'false');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Personen: wem man folgt, steht oben und nicht noch einmal unter "wieder zu hören"', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/personen', { gefolgt: [zeile('Anna Netrebko'), zeile('Niemand Bekanntes')] });
    try {
        await p.waitForSelector('#vielAufDerBuehne');
        assert.deepEqual(await namen(p, '#duFolgst .personen-zeile__name'), ['Anna Netrebko', 'Niemand Bekanntes']);
        assert.match(await p.textContent('#duFolgst .personen-zeile:last-child'), /derzeit kein Abend bekannt/);
        assert.equal(await p.locator('#wiederZuHoeren').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Startseite: eine Zeile, wenn eine gefolgte Person bald an einem bekannten Haus auftritt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    // Anna singt an der Semperoper, wo man zweimal war; Kosky inszeniert in
    // Berlin, wo man nur einmal war – ohne Standort ist das nicht "nah".
    const { ctx, p, fehler } = await oeffne('#/', { gefolgt: [zeile('Anna Netrebko'), zeile('Barrie Kosky')] });
    try {
        await p.waitForSelector('.folge-bald:not([hidden]) .folge-bald__zeile');
        assert.equal(await p.locator('.folge-bald__zeile').count(), 1);
        assert.match(await p.textContent('.folge-bald__zeile'), /Anna Netrebko als Floria Tosca[\s\S]*Tosca · Semperoper/);
        assert.match(await p.getAttribute('.folge-bald__zeile', 'href'), /#\/person\/Anna/);
        // Ohne Antwort von Wikipedia stehen die Initialen im Kreis.
        assert.equal((await p.textContent('.folge-bald__bild')).trim(), 'AN');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Startseite: in der Zeile ein rundes Bild der Person von Wikipedia, statt der Initialen', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/', { gefolgt: [zeile('Anna Netrebko')], wikipedia: true });
    try {
        const bild = p.locator('.folge-bald__zeile .folge-bald__bild img.person-bild__klein');
        await bild.waitFor();
        assert.equal(await bild.getAttribute('src'), NETREBKO_BILD);
        assert.equal(await p.locator('.folge-bald__bild').evaluate(e => getComputedStyle(e).borderRadius), '50%');
        // Links neben dem Text, so hoch wie die Zeile es braucht – nicht darüber.
        const kreis = await p.locator('.folge-bald__bild').boundingBox();
        const text = await p.locator('.folge-bald__text').boundingBox();
        assert.ok(kreis.x + kreis.width <= text.x, 'Bild steht links vom Text');
        assert.ok(Math.abs(kreis.width - 44) < 1 && Math.abs(kreis.height - 44) < 1, 'Kreis 44 × 44');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Startseite ohne gefolgte Personen lädt die Termine gar nicht erst', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler, termineGeladen } = await oeffne('#/');
    try {
        await p.waitForSelector('.page--home');
        await p.waitForTimeout(500);
        assert.equal(await p.locator('.folge-bald').count(), 0);
        assert.equal(termineGeladen.n, 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('ohne Konto: Folgen führt zur Anmeldung und wird danach nachgeholt', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/person/Olena%20Tokar', { abgemeldet: true });
    try {
        await p.locator('.person-folgen').click();
        await p.waitForSelector('#loginForm');
        assert.match(await p.evaluate(() => localStorage.getItem('opernlog:folgen')), /Olena Tokar/);
        await p.fill('#loginEmail', 'neu@opernlog.de');
        await p.click('#loginSubmitBtn');
        await p.waitForSelector('#codeForm', { state: 'visible' });
        await p.type('#codeInput', '123456');
        await p.waitForFunction(() => window.__gefolgt.length === 1, null, { timeout: 15000 });
        assert.deepEqual(await p.evaluate(() => window.__gefolgt.map(z => z.name)), ['Olena Tokar']);
        await p.waitForFunction(() => /Du folgst jetzt Olena Tokar/.test(document.body.textContent));
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog:folgen')), null);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});
