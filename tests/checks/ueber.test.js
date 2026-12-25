// Die Seite "Über OpernLog" (/ueber/, seit 25.12.2026, ueberSeite() in
// tests/werkzeug/seiten-erzeugen.mjs). Was sie behauptet, muss stimmen: die
// Zahlen stehen als runde Angabe im Text und altern sonst unbemerkt.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { spielplan } from '../../src/data/spielplan.js';
import { HAEUSER_MIT_BESETZUNG } from '../../src/data/hausBesetzung.js';
import { SUPPORT_ADRESSE } from '../../src/config.js';
import { ueberSeite, ORDNER } from '../werkzeug/seiten-erzeugen.mjs';

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lies = (p) => fs.readFileSync(path.join(WURZEL, p), 'utf8');
const seite = lies('ueber/index.html');

test('die Seite im Repo ist die, die das Werkzeug erzeugt', () => {
    assert.equal(seite, ueberSeite());
});

test('die Zahlen auf der Seite stimmen', () => {
    const haeuser = Number(seite.match(/Spielplänen von über (\d+) Häusern/)?.[1]);
    const mitBesetzung = Number(seite.match(/Webseiten von über (\d+) Häusern/)?.[1]);
    assert.ok(haeuser > 0 && mitBesetzung > 0, 'Zahlen nicht gefunden');
    assert.ok(new Set(spielplan.map(e => e.haus)).size > haeuser, `weniger als ${haeuser} Häuser im Spielplan`);
    assert.ok([...HAEUSER_MIT_BESETZUNG].length > mitBesetzung, `weniger als ${mitBesetzung} Häuser mit Besetzung`);
});

test('Spielplan jeden Monat, Besetzung jede Woche: so laufen die Workflows', () => {
    const takt = (datei) => lies(`.github/workflows/${datei}`).match(/cron: '([^']+)'/)?.[1].split(' ');
    const [, , tag, monat] = takt('spielplan-monatlich.yml');
    assert.ok(/^\d+$/.test(tag) && monat === '*', 'Spielplan nicht monatlich');
    const woche = takt('besetzung-woechentlich.yml');
    assert.ok(woche[2] === '*' && /^\d$/.test(woche[4]), 'Besetzung nicht wöchentlich');
});

test('Kontakt und Weg ins Tagebuch stehen da', () => {
    assert.ok(seite.includes(`href="mailto:${SUPPORT_ADRESSE}"`));
    assert.match(seite, /<p class="weiter"><a class="knopf ohne-konto" href="\/#\/auth" data-registrieren>Operntagebuch starten<\/a>/);
});

test('verlinkt im Fuß jeder öffentlichen Seite, auf der Werbeseite und in den Einstellungen', () => {
    for (const ordner of Object.values(ORDNER)) assert.match(lies(`${ordner}/index.html`), /<footer class="fuss">[\s\S]*href="\/ueber\/">Über OpernLog</, ordner);
    for (const p of ['oper/tosca/index.html', 'haus/semperoper/index.html', 'api/_gemeinsam.mjs']) assert.match(lies(p), /<footer class="fuss">[\s\S]*href="\/ueber\/">Über OpernLog</, p);
    for (const p of ['src/components/Landing.js', 'src/pages/Einstellungen.js']) assert.ok(lies(p).includes('href="/ueber/">Über OpernLog</a>'), p);
});

test('der Wochenlauf nimmt die Seite mit ins Repo', () => {
    const lauf = lies('.github/workflows/besetzung-woechentlich.yml');
    assert.match(lauf, /git add [^\n]* ueber /);
});
