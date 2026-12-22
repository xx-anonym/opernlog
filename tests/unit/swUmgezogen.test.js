// Der Service Worker unter der alten Adresse opernlog.vercel.app: seit der
// festen Umleitung (22.12.2026) räumt er nur noch auf. Hielte er seinen Cache,
// zeigte eine alte App vom Home-Bildschirm ohne Netz für immer den alten Stand.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const QUELLE = fs.readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');

function worker(host) {
    const zuhoerer = {};
    const log = { geloescht: [], geoeffnet: 0, uebernommen: 0, beantwortet: 0 };
    const namen = ['opernlog-2026.11.18', 'opernlog-images-v2', /const CACHE_NAME = '([^']+)'/.exec(QUELLE)[1]];
    const self = {
        location: new URL(`https://${host}/sw.js`),
        registration: { scope: `https://${host}/` },
        clients: { claim: () => {} },
        addEventListener: (art, f) => { zuhoerer[art] = f; },
        skipWaiting: () => { log.uebernommen++; },
    };
    vm.runInNewContext(QUELLE, {
        self, console, URL, Response: class {}, fetch: async () => ({ ok: false }),
        caches: {
            open: async () => { log.geoeffnet++; return { addAll: async () => {}, put: async () => {}, match: async () => undefined }; },
            keys: async () => namen,
            delete: async (n) => { log.geloescht.push(n); return true; },
            match: async () => undefined,
        },
    });
    return {
        log, namen,
        async ausloesen(art, ereignis = {}) {
            let warten;
            zuhoerer[art]({ ...ereignis, waitUntil: (p) => { warten = p; }, respondWith: () => { log.beantwortet++; } });
            await warten;
        },
    };
}
const anfrage = (host) => ({ request: { url: `https://${host}/index.html`, method: 'GET', mode: 'navigate' } });

test('alte Adresse: nichts zwischenspeichern, alles löschen, jede Anfrage durchlassen', async () => {
    const w = worker('opernlog.vercel.app');
    await w.ausloesen('install');
    assert.equal(w.log.geoeffnet, 0, 'legt einen Cache an');
    assert.equal(w.log.uebernommen, 1, 'wartet auf das Ende des alten Workers');
    await w.ausloesen('activate');
    assert.deepEqual(w.log.geloescht, w.namen);
    await w.ausloesen('fetch', anfrage('opernlog.vercel.app'));
    assert.equal(w.log.beantwortet, 0);
});

test('opernlog.de: Cache wie immer, nur alte Versionen weg', async () => {
    const w = worker('opernlog.de');
    await w.ausloesen('install');
    assert.equal(w.log.geoeffnet, 1);
    await w.ausloesen('activate');
    assert.deepEqual(w.log.geloescht, ['opernlog-2026.11.18']);
    await w.ausloesen('fetch', anfrage('opernlog.de'));
    assert.equal(w.log.beantwortet, 1);
});
