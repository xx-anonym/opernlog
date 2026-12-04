// Monatsmail (seit 4.12.2026): der Schalter unter Einstellungen, Stammhaus
// und Lieblingskomponist in "Profil bearbeiten", das Abbestellen per Link
// und die einmalige Frage nach dem Folgen. Was in der Mail steht, prüft
// tests/unit/mailMonat.test.js.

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
const TOKEN = '3f1c9a52-7d4e-4b8a-9c1d-2e5f6a7b8c9d';
// Dreimal in Dresden, einmal in Leipzig: errechnet ist die Semperoper das
// meistbesuchte Haus und Puccini der Lieblingskomponist.
const BESUCHE = [
    { id: 'aaaaaaaa-1111-4000-8000-000000000001', user_id: UID, opera_id: 'tosca', house_id: 'semperoper', date: '2026-03-01', rating: 5 },
    { id: 'aaaaaaaa-1111-4000-8000-000000000002', user_id: UID, opera_id: 'la-boheme', house_id: 'semperoper', date: '2026-04-01', rating: 4 },
    { id: 'aaaaaaaa-1111-4000-8000-000000000003', user_id: UID, opera_id: 'turandot', house_id: 'semperoper', date: '2026-05-01', rating: 4 },
    { id: 'aaaaaaaa-1111-4000-8000-000000000004', user_id: UID, opera_id: 'carmen', house_id: 'oper-leipzig', date: '2026-06-01', rating: 3 },
];

const INDEX = {
    stand: '2026-12-01',
    personen: [
        { id: 'olena-tokar', name: 'Olena Tokar', abende: [['2099-01-03', 'carmen', 'oper-leipzig', 'Micaëla']] },
        { id: 'anna-netrebko', name: 'Anna Netrebko', abende: [['2099-01-10', 'tosca', 'semperoper', 'Floria Tosca']] },
    ],
};

async function oeffne(hash, { mail = null, abgemeldet = false, vorher = null } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const fehler = [];
    p.on('pageerror', e => fehler.push(e.message));
    await p.addInitScript(([b, m, ab]) => {
        window.__besucheVorgabe = b;
        if (m) window.__mailEinstellungVorgabe = m;
        if (ab) window.__ohneSitzungVorgabe = true;
    }, [BESUCHE, mail, abgemeldet]);
    if (vorher) await p.addInitScript(vorher);
    await p.route('**/person/personen.json', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INDEX) }));
    await ersetzeSupabase(p);
    await p.goto(`${server.url}/index.html${hash}`);
    await p.waitForSelector('#splash', { state: 'detached', timeout: 15000 });
    return { ctx, p, fehler };
}

test('Einstellungen: Monatsmail ist aus, bis man sie einschaltet; der Stand nennt das Stammhaus', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/einstellungen');
    try {
        const knopf = p.locator('#monatsmailBtn');
        await knopf.waitFor();
        assert.equal((await knopf.textContent()).trim(), 'Einschalten');
        assert.match(await p.textContent('.monatsmail-einstellung__stand'), /Am Monatsanfang eine Mail/);
        // Die Mails bei Anfragen bleiben, wie sie sind: eingeschaltet.
        assert.equal((await p.textContent('#mailAnfrageBtn')).trim(), 'Ausschalten');

        await knopf.click();
        await p.waitForFunction(() => document.querySelector('#monatsmailBtn')?.textContent.trim() === 'Ausschalten');
        assert.match(await p.textContent('.monatsmail-einstellung__stand'), /mit dem Spielplan von Semperoper/);
        const geschrieben = await p.evaluate(() => window.__mailSchreiben);
        assert.equal(geschrieben.length, 1);
        assert.equal(geschrieben[0].monatsmail, true);
        assert.ok(!('bei_anfrage' in geschrieben[0]), 'die andere Einstellung bleibt unberührt');
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Profil bearbeiten: Stammhaus und Lieblingskomponist wählbar, leer heißt automatisch', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/profile/user-me');
    try {
        const kachelHaus = p.locator('.profile-favorites .favorite-item').nth(1);
        await kachelHaus.waitFor();
        assert.match(await kachelHaus.textContent(), /Meistbesuchtes Haus\s*Semperoper/);

        await p.click('#editProfileBtn');
        const haus = p.locator('#editStammhaus');
        const komponist = p.locator('#editKomponist');
        assert.equal(await haus.inputValue(), '');
        assert.equal(await p.locator('#editStammhaus option').first().textContent(), 'Automatisch: Semperoper');
        assert.equal(await p.locator('#editKomponist option').first().textContent(), 'Automatisch: Giacomo Puccini');
        // 16px, sonst zoomt Safari auf dem iPhone beim Antippen hinein.
        assert.equal(await haus.evaluate(e => getComputedStyle(e).fontSize), '16px');

        await haus.selectOption('oper-leipzig');
        await komponist.selectOption('Richard Wagner');
        await p.click('#saveProfileBtn');
        await p.waitForFunction(() => window.__profilUpdate.length === 1);
        const update = await p.evaluate(() => window.__profilUpdate[0]);
        assert.equal(update.stammhaus, 'oper-leipzig');
        assert.equal(update.lieblingskomponist, 'Richard Wagner');

        // Die Kacheln zeigen gleich das Gewählte, das Haus nun als "Stammhaus".
        await p.waitForFunction(() => /Stammhaus\s*Oper Leipzig/.test(document.querySelector('#profilFavoriten')?.textContent || ''));
        assert.match(await p.textContent('#profilFavoriten'), /Lieblingskomponist\s*Richard Wagner/);
        assert.equal(await p.getAttribute('#profilFavoriten a[href^="#/house/"]', 'href'), '#/house/oper-leipzig');

        // Wieder auf "Automatisch": null in der Datenbank, das Errechnete gilt.
        await p.click('#editProfileBtn');
        await haus.selectOption('');
        await komponist.selectOption('');
        await p.click('#saveProfileBtn');
        await p.waitForFunction(() => window.__profilUpdate.length === 2);
        const zurueck = await p.evaluate(() => window.__profilUpdate[1]);
        assert.equal(zurueck.stammhaus, null);
        assert.equal(zurueck.lieblingskomponist, null);
        await p.waitForFunction(() => /Meistbesuchtes Haus\s*Semperoper/.test(document.querySelector('#profilFavoriten')?.textContent || ''));
        assert.match(await p.textContent('#profilFavoriten'), /Lieblingskomponist\s*Giacomo Puccini/);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Abbestellen per Link: ohne Anmeldung, mit Rückgängig, beim Neuaufbau nicht noch einmal', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne(`#/abbestellen?t=${TOKEN}`, { abgemeldet: true });
    try {
        await p.waitForFunction(() => /Abbestellt/.test(document.querySelector('.abbestellen__stand')?.textContent || ''));
        assert.deepEqual(await p.evaluate(() => window.__perLink), [{ p_token: TOKEN, p_an: false }]);
        // Keine Werbeseite, keine Anmeldung davor.
        assert.equal(await p.locator('.landing').count(), 0);

        await p.click('.abbestellen__knoepfe button');
        await p.waitForFunction(() => /Wieder eingeschaltet/.test(document.querySelector('.abbestellen__stand')?.textContent || ''));
        assert.deepEqual(await p.evaluate(() => window.__perLink.at(-1)), { p_token: TOKEN, p_an: true });

        // Neu aufgebaut (etwa nach einer Anmeldung): kein zweites Abbestellen.
        await p.reload();
        await p.waitForFunction(() => /Wieder eingeschaltet/.test(document.querySelector('.abbestellen__stand')?.textContent || ''));
        assert.equal(await p.evaluate(() => (window.__perLink || []).length), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('Abbestellen: ein Link, den es nicht gibt, oder ein kaputter, sagt das', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne(`#/abbestellen?t=${TOKEN}`, { abgemeldet: true, vorher: () => { window.__perLinkAntwort = null; } });
    try {
        await p.waitForFunction(() => /gilt nicht mehr/.test(document.querySelector('.abbestellen__stand')?.textContent || ''));
        await p.evaluate(() => { location.hash = '#/abbestellen?t=kaputt'; });
        await p.waitForFunction(() => /unvollständig/.test(document.querySelector('.abbestellen__stand')?.textContent || ''));
        assert.equal(await p.evaluate(() => window.__perLink.length), 1);
    } finally { await ctx.close(); }
});

test('nach dem Folgen einmal fragen; "Ja, gern" schaltet ein, danach nie wieder', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p, fehler } = await oeffne('#/person/Olena%20Tokar');
    try {
        await p.locator('.person-hero .person-folgen').click();
        const frage = p.locator('.monatsmail-frage');
        await frage.waitFor();
        assert.match(await frage.textContent(), /Am Monatsanfang per Mail/);
        await frage.locator('button[data-antwort="ja"]').click();
        await p.waitForFunction(() => /Monatsmail ist an/.test(document.querySelector('.monatsmail-frage')?.textContent || ''));
        assert.equal(await p.evaluate(() => window.__mailEinstellung?.monatsmail), true);

        // Entfolgen und wieder folgen: keine zweite Frage.
        await p.evaluate(() => { location.hash = '#/person/Anna%20Netrebko'; });
        await p.locator('.person-hero .person-folgen').click();
        await p.waitForFunction(() => window.__gefolgt.length === 2);
        await p.waitForTimeout(300);
        assert.equal(await p.locator('.monatsmail-frage').count(), 0);
        assert.deepEqual(fehler, []);
    } finally { await ctx.close(); }
});

test('nach dem Folgen nicht fragen, wenn die Monatsmail schon an ist', { skip: fehltPlaywright, timeout: 60000 }, async () => {
    const { ctx, p } = await oeffne('#/person/Olena%20Tokar', { mail: { user_id: UID, bei_anfrage: true, monatsmail: true } });
    try {
        await p.locator('.person-hero .person-folgen').click();
        await p.waitForFunction(() => window.__gefolgt.length === 1);
        await p.waitForTimeout(300);
        assert.equal(await p.locator('.monatsmail-frage').count(), 0);
        assert.equal(await p.evaluate(() => localStorage.getItem('opernlog:monatsmail-gefragt')), null);
    } finally { await ctx.close(); }
});
