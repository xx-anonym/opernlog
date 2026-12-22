// .vercelignore sagt, was NICHT ausgeliefert wird. APP_SHELL in sw.js sagt,
// was die App braucht. Widersprechen die beiden sich, ist die App kaputt –
// und zwar nicht beim Testlauf, sondern erst nach dem Deploy.
//
// Der Anlass: ohne .vercelignore lag das ganze Repo im Netz, das
// Datenbankschema samt RLS-Regeln eingeschlossen. Die Datei behebt das, und
// genau deshalb ist sie gefährlich: ein Eintrag zu viel, und eine Datei, die
// die App lädt, ist weg.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lies = (datei) => fs.readFileSync(path.join(WURZEL, datei), 'utf8');

/** Die Muster aus .vercelignore, ohne Kommentare und Leerzeilen. */
function ausgeschlossen() {
    return lies('.vercelignore')
        .split('\n')
        .map(z => z.trim())
        .filter(z => z && !z.startsWith('#'));
}

/** Alles, was die App laut sw.js zum Laufen braucht. */
function appShell() {
    const sw = lies('sw.js');
    const anfang = sw.indexOf('const APP_SHELL = [');
    const ende = sw.indexOf('];', anfang);
    return [...sw.slice(anfang, ende).matchAll(/'([^']+)'/g)]
        .map(m => m[1].replace(/^\.\//, ''))
        .filter(p => p && p !== '/');
}

test('nichts aus dem APP_SHELL wird von der Auslieferung ausgeschlossen', () => {
    const muster = ausgeschlossen();
    const getroffen = appShell().filter(datei =>
        muster.some(m => datei === m.replace(/\/$/, '') || datei.startsWith(m.replace(/\/$/, '') + '/')));

    assert.deepEqual(getroffen, [],
        'Diese Dateien braucht die App, .vercelignore schließt sie aber aus – '
        + `nach dem nächsten Deploy wären sie 404:\n  ${getroffen.join('\n  ')}`);
});

test('die Symbole werden ausgeliefert', () => {
    // icons/ steht nicht im APP_SHELL, wird aber von index.html und
    // manifest.json referenziert. Ohne sie kein Symbol auf dem Startbildschirm.
    const muster = ausgeschlossen();
    assert.ok(!muster.some(m => m.replace(/\/$/, '') === 'icons'),
        'icons/ ist ausgeschlossen, wird aber gebraucht');
});

test('die Kalenderdateien werden ausgeliefert', () => {
    // kalender/ steht ebenfalls nicht im APP_SHELL. iPhone und iPad öffnen
    // die Dateien von dort; fehlen sie, bleibt nach "In den Kalender" nur
    // ein leeres Fenster.
    const muster = ausgeschlossen();
    assert.ok(!muster.some(m => m.replace(/\/$/, '') === 'kalender'),
        'kalender/ ist ausgeschlossen, wird aber gebraucht');
});

test('was nicht zur App gehört, ist auch wirklich ausgeschlossen', () => {
    // Andersherum: wer ein Verzeichnis anlegt und es hier vergisst, legt es
    // ins Netz. supabase/ enthält das Schema samt aller RLS-Regeln.
    const muster = ausgeschlossen().map(m => m.replace(/\/$/, ''));
    for (const verzeichnis of ['tests', 'supabase', '.github', 'scripts']) {
        assert.ok(muster.includes(verzeichnis),
            `${verzeichnis}/ fehlt in .vercelignore und läge damit öffentlich im Netz`);
    }
});

test('vercel.json setzt die Sicherheits-Header, leitet auf die Funktionen und sonst nichts', () => {
    // Sonst nichts, und das ist der Punkt: sobald dort ein buildCommand oder
    // ein framework stünde, behandelte Vercel das Projekt nicht mehr als die
    // statische Seite, die es ist. Seit 18.11.2026 kommen Weiterleitungen auf
    // die beiden Funktionen in api/ dazu (geteilte Abende und Rückblicke) –
    // nur dorthin. Seit 2.12.2026 außerdem dauerhafte Weiterleitungen alter
    // Personenseiten auf ihre neue Adresse (Titel oder ł/ø im Namen) – nur
    // von /person/ nach /person/. Und seit 22.12.2026 die ganze alte Adresse
    // opernlog.vercel.app auf opernlog.de (eigener Test unten).
    const config = JSON.parse(lies('vercel.json'));
    assert.deepEqual(Object.keys(config).filter(k => k !== '$schema'), ['redirects', 'headers', 'rewrites']);
    for (const r of config.rewrites) assert.match(r.destination, /^\/api\/[a-z]+\?/, r.destination);
    for (const r of config.redirects.slice(1)) {
        assert.match(r.source, /^\/person\/[a-z0-9-]+\/?$/, r.source);
        assert.match(r.destination, /^\/person\/[a-z0-9-]+\/$/, r.destination);
    }

    const gesetzt = config.headers[0].headers.map(h => h.key);
    for (const kopf of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options']) {
        assert.ok(gesetzt.includes(kopf), `${kopf} fehlt`);
    }
    assert.equal(config.headers[0].source, '/(.*)', 'die Header gelten nicht für alle Pfade');
});

test('opernlog.vercel.app leitet fest auf opernlog.de um, bis auf den Service Worker und das Mail-Logo', () => {
    // Zuerst, damit auch eine umbenannte Personenseite gleich dort landet.
    const [r] = JSON.parse(lies('vercel.json')).redirects;
    assert.deepEqual(r.has, [{ type: 'host', value: 'opernlog.vercel.app' }], 'ohne Host leitete opernlog.de auf sich selbst um');
    assert.equal(r.destination, 'https://opernlog.de/:path*');
    assert.equal(r.permanent, true);
    const trifft = new RegExp(`^${r.source.replace('/:path', '/')}$`);
    for (const p of ['/', '/index.html', '/oper/tosca/', '/liste/abc/kalender.ics', '/icons/icon-any-192.png', '/src/main.js', '/sw.js.map']) {
        assert.match(p, trifft);
    }
    // sw.js: umgeleitet ließe er sich nie mehr aktualisieren. bimi.svg: der
    // DNS-Eintrag default._bimi.opernlog.de nennt noch die alte Adresse.
    for (const p of ['/sw.js', '/icons/bimi.svg']) assert.doesNotMatch(p, trifft);
});

test('umbenannte Personenseiten leiten auf die neue Adresse weiter, und die gibt es', () => {
    // Hier und nicht in seiten.test.js: der Wochenlauf prüft jene Datei, und
    // eine zurückkehrende Adresse soll ihn nicht anhalten, nur den nächsten Push.
    const v = JSON.parse(lies('vercel.json'));
    const umzuege = (v.redirects || []).filter(r => r.source.startsWith('/person/'));
    assert.ok(umzuege.length);
    for (const r of umzuege) {
        assert.equal(r.permanent, true);
        assert.match(r.destination, /^\/person\/[a-z0-9-]+\/$/);
        assert.ok(fs.existsSync(path.join(WURZEL, r.destination, 'index.html')), r.destination);
        assert.ok(!fs.existsSync(path.join(WURZEL, r.source, 'index.html')), r.source);
    }
});
