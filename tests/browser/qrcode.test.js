// Der selbst erzeugte QR-Code (src/qrcode.js) muss sich lesen lassen. Geprüft
// mit dem BarcodeDetector des Browsers – den hat Chrome auf dem Mac; wo er
// fehlt (etwa unter Linux in der CI), wird der Test übersprungen.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser } from './umgebung.js';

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

test('jeder erzeugte Code liest sich wieder als derselbe Text', { skip: fehltPlaywright, timeout: 60000 }, async (t) => {
    const p = await browser.newPage();
    try {
        await p.goto(`${server.url}/404.html`);
        const texte = [
            'https://opernlog.de/#/invite/AB12CD34',    // so sieht eine Einladung aus
            'HELLO WORLD',
            'x'.repeat(150),                            // Version 6 und mehrere Blöcke
            'Ümlaut äöü – ß',                           // UTF-8 im Byte-Modus
            'https://opernlog.de/#/invite/' + 'Z'.repeat(400),   // ab Version 7 mit Versionsfeld
        ];
        const gelesen = await p.evaluate(async (texte) => {
            if (!('BarcodeDetector' in window)) return null;
            const { qrSvg } = await import('/src/qrcode.js');
            const leser = new BarcodeDetector({ formats: ['qr_code'] });
            const aus = [];
            for (const text of texte) {
                const bild = new Image();
                bild.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrSvg(text));
                await bild.decode();
                const c = document.createElement('canvas');
                c.width = c.height = 600;
                c.getContext('2d').drawImage(bild, 0, 0, 600, 600);
                aus.push((await leser.detect(c))[0]?.rawValue ?? null);
            }
            return aus;
        }, texte);
        if (gelesen === null) { t.skip('Dieser Browser hat keinen BarcodeDetector'); return; }
        assert.deepEqual(gelesen, texte);
    } finally { await p.close(); }
});

test('auch als Bühnenbild liest sich der Einladungs-Code, in jeder Fenstergröße', { skip: fehltPlaywright, timeout: 60000 }, async (t) => {
    // Vorhang, Masken und runde Felder dürfen ihn nicht unlesbar machen
    // (src/components/QrBuehne.js). Klein gerechnet, als stünde das andere
    // Handy eine Armlänge entfernt.
    const link = 'https://opernlog.de/#/invite/AB12CD34';
    const groessen = [[390, 844], [375, 600], [320, 568], [844, 390], [820, 1180], [1024, 768], [1280, 720], [1440, 800], [1920, 960]];
    const p = await browser.newPage();
    try {
        await p.goto(`${server.url}/404.html`);
        const gelesen = await p.evaluate(async ({ link, groessen }) => {
            if (!('BarcodeDetector' in window)) return null;
            const { qrBuehne } = await import('/src/components/QrBuehne.js');
            const leser = new BarcodeDetector({ formats: ['qr_code'] });
            const aus = [];
            for (const [breite, hoehe] of groessen) for (const massstab of [2, .8]) {
                const bild = new Image();
                bild.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrBuehne(link, { breite, hoehe }));
                await bild.decode();
                const c = document.createElement('canvas');
                c.width = breite * massstab;
                c.height = hoehe * massstab;
                c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
                aus.push(`${breite}×${hoehe} ×${massstab}: ${(await leser.detect(c))[0]?.rawValue ?? 'nicht gelesen'}`);
            }
            return aus;
        }, { link, groessen });
        if (gelesen === null) { t.skip('Dieser Browser hat keinen BarcodeDetector'); return; }
        assert.deepEqual(gelesen, groessen.flatMap(([b, h]) => [2, .8].map(m => `${b}×${h} ×${m}: ${link}`)));
    } finally { await p.close(); }
});
