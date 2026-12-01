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
