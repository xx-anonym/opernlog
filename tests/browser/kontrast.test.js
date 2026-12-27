// Lesbarkeit: jede Schrift auf den Hauptseiten hebt sich mit mindestens 4,5:1
// vom Grund ab (WCAG AA), große ab 24 px mit 3:1. Bis 27.12.2026 lag das
// Grau der Nebentexte bei 3,1 bis 3,9 – im Foyer kaum zu lesen.
//
// Gemessen wird die gerechnete Farbe samt opacity aller Eltern. Schrift auf
// Bildern und Verläufen bleibt außen vor, dort entscheidet das Bild.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

import { starteServer, ladePlaywright, starteBrowser, ersetzeSupabase, vorhangAuf } from './umgebung.js';

const pw = await ladePlaywright();
const fehltPlaywright = pw ? false : 'Playwright ist nicht installiert';
const UID = '11111111-1111-1111-1111-111111111111';

let browser, server;
before(async () => {
    if (!pw) return;
    server = await starteServer();
    browser = await starteBrowser(pw.chromium);
}, { timeout: 120000 });
after(async () => { await browser?.close(); await server?.schliessen(); });

const abend = (n, werk, haus, date, mehr = {}) => ({ id: `aaaaaaaa-1111-4000-8000-00000000000${n}`, user_id: UID, opera_id: werk, house_id: haus, date, rating: 4, created_at: `${date}T22:30:00Z`, ...mehr });
const BESUCHE = [
    abend(1, 'la-boheme', 'semperoper', '2026-05-19', { conductor: 'Mona Muster', director: 'Rita Regie', cast_list: 'Mimì: Anna Beispiel\nRodolfo: Max Tenor\nMusetta: Eva Sopran', review: 'Ein langer Abend.' }),
    abend(2, 'tosca', 'staatsoper-berlin', '2026-04-07'),
    abend(3, 'la-boheme', 'oper-leipzig', '2025-11-07'),
];
const SEITEN = ['#/', '#/operas', '#/houses', '#/log', '#/diary', '#/profile', '#/lists', '#/naehe', '#/personen', '#/einstellungen',
    '#/opera/la-boheme', '#/house/semperoper', `#/visit/${BESUCHE[0].id}`, '#/community', '#/season', '#/datenschutz'];

/** Läuft im Browser: alle Texte unter der Grenze, einmal je Klasse. */
function zuSchwach() {
    const zahlen = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lesen = (c) => {
        const z = zahlen(c);
        if (c.startsWith('color(')) return [z[0] * 255, z[1] * 255, z[2] * 255, z[3] ?? 1];
        return [z[0], z[1], z[2], z[3] ?? 1];
    };
    const mischen = (oben, unten) => [0, 1, 2].map(i => oben[i] * oben[3] + unten[i] * (1 - oben[3]));
    const hell = (c) => {
        const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    // Karten blenden beim Seitenwechsel ein. Auf GitHub war das nach der
    // Wartezeit noch nicht fertig, und halb durchsichtige Schrift galt als zu
    // schwach (27.12.2026). Gemessen wird deshalb der Endzustand; endlose
    // Animationen haben keinen und werfen.
    for (const a of document.getAnimations()) { try { a.finish(); } catch { /* endlos */ } }
    const funde = new Map();
    let geprueft = 0;
    const lauf = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
        const text = n.nodeValue.trim();
        const el = n.parentElement;
        if (!text || !el || el.closest('script,style,svg,noscript,option,[hidden],[disabled],[aria-hidden="true"],.star')) continue;
        if (!el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
        const stil = getComputedStyle(el);
        const kette = [];
        let aufBild = false, deckung = 1;
        for (let e = el; e; e = e.parentElement) {
            const s = getComputedStyle(e);
            deckung *= Number(s.opacity);
            if (s.backgroundImage !== 'none' || s.position === 'absolute' && e !== el && s.backgroundColor === 'rgba(0, 0, 0, 0)') { aufBild = true; break; }
            const f = lesen(s.backgroundColor);
            if (f[3] > 0) kette.push(f);
            if (f[3] >= 1) break;
        }
        if (aufBild) continue;
        geprueft++;
        const grund = kette.reduceRight((unten, f) => mischen(f, unten), [20, 24, 28]);
        const farbe = lesen(stil.color);
        const schrift = mischen([farbe[0], farbe[1], farbe[2], farbe[3] * deckung], grund);
        const [a, b] = [hell(schrift), hell(grund)].sort((x, y) => y - x);
        const k = (a + 0.05) / (b + 0.05);
        const px = parseFloat(stil.fontSize);
        const gross = px >= 24 || (px >= 18.66 && Number(stil.fontWeight) >= 700);
        if (k >= (gross ? 3 : 4.5) - 0.005) continue;
        const wer = `${el.tagName.toLowerCase()}.${el.className || el.parentElement.className}`;
        if (!funde.has(wer)) funde.set(wer, `${k.toFixed(2)} ${wer} „${text.slice(0, 40)}“`);
    }
    return { geprueft, funde: [...funde.values()] };
}

async function messen(seiten, { abgemeldet = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    try {
        const p = await ctx.newPage();
        await ctx.route('https://upload.wikimedia.org/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.alloc(0) }));
        await p.addInitScript(([b, ohne]) => { window.__besucheVorgabe = b; if (ohne) window.__ohneSitzungVorgabe = true; }, [BESUCHE, abgemeldet]);
        await ersetzeSupabase(p);
        await p.goto(`${server.url}/index.html#/`);
        await p.waitForFunction(() => !!window.supabase, null, { timeout: 15000 });
        await vorhangAuf(p);
        const alle = [];
        for (const seite of seiten) {
            await p.evaluate(h => { location.hash = h; }, seite);
            await p.waitForTimeout(700);
            const { geprueft, funde } = await p.evaluate(zuSchwach);
            assert.ok(geprueft >= 5, `${seite}: nur ${geprueft} Texte gemessen`);
            for (const fund of funde) alle.push(`${seite}: ${fund}`);
        }
        assert.deepEqual(alle, []);
    } finally { await ctx.close(); }
}

test('auf jeder Hauptseite hebt sich die Schrift genug vom Grund ab', { skip: fehltPlaywright, timeout: 180000 }, () => messen(SEITEN));

test('ohne Konto ebenso: Anmeldung, Startseite, Katalog', { skip: fehltPlaywright, timeout: 120000 }, () => messen(['#/auth', '#/operas', '#/house/semperoper'], { abgemeldet: true }));
