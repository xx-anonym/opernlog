// Mail bei Freundschaftsanfragen: was an mehreren Orten stehen muss, bleibt
// zusammen.
//
// Datenbank (supabase/migrations/mail_anfrage_migration.sql), Edge Function
// (supabase/functions/mail-senden/) und die Vorlage aus
// tests/werkzeug/mailvorlagen.mjs. Läuft einer davon auseinander, kommt
// einfach keine Mail – kein Fehler in der App, niemand merkt es.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { FUNKTIONS_MAILS, mailHtml, vorlageModul } from '../werkzeug/mailvorlagen.mjs';
import { VORLAGEN } from '../../supabase/functions/mail-senden/vorlage.js';
import { ENTHAELT } from '../../src/data/abende.js';
import { operas } from '../../src/data/operas.js';

const lies = (pfad) => fs.readFileSync(new URL(`../../${pfad}`, import.meta.url), 'utf8');
const SQL = lies('supabase/migrations/mail_anfrage_migration.sql')
    .split('\n').map(z => z.replace(/--.*$/, '')).join('\n');
const FUNKTION = lies('supabase/functions/mail-senden/index.ts');
const ERINNERUNG = lies('supabase/migrations/mail_erinnerung_migration.sql')
    .split('\n').map(z => z.replace(/--.*$/, '')).join('\n');

test('die Vorlage in der Funktion ist die, die das Werkzeug erzeugt', () => {
    assert.equal(lies('supabase/functions/mail-senden/vorlage.js'), vorlageModul(),
        'weicht ab – node tests/werkzeug/mailvorlagen.mjs laufen lassen');
    assert.deepEqual(Object.keys(VORLAGEN), FUNKTIONS_MAILS.map(m => m.name));
});

test('die Anfrage-Mail: Name überall eingesetzt, Knopf in die App, keine Supabase-Variablen', () => {
    const v = VORLAGEN.anfrage;
    for (const teil of ['betreff', 'text', 'html']) assert.ok(v[teil].includes('%%NAME%%'), teil);
    // Der Knopf trägt den Link aus felder.js (mit Einmal-Code, seit
    // 23.11.2026); der Link darunter zeigt genau denselben.
    assert.match(v.html, /<a class="knopf" href="%%LINK%%"/);
    assert.match(v.html, /<a href="%%LINK%%" [^>]*>%%LINK%%<\/a>/);
    assert.match(v.text, /^Anfrage ansehen: %%LINK%%$/m);
    assert.ok(!/opernlog\.vercel\.app\/#/.test(v.html), 'ein Link zeigt noch auf vercel.app');
    assert.ok(!v.html.includes('{{'), 'Go-Template-Klammern – die füllt hier niemand');
    // Wo man sie abschaltet, steht in jeder Mail.
    assert.match(v.html, /Einstellungen → E-Mails/);
    assert.match(v.text, /Einstellungen → E-Mails/);
});

test('in keiner Funktions-Mail lautet ein Link anders, als er führt', () => {
    // Text, der wie eine Adresse aussieht, muss genau das Ziel sein – sonst
    // landet man ohne Anmeldung, und Mailprogramme werten es als Phishing.
    for (const [name, v] of Object.entries(VORLAGEN)) {
        for (const [, ziel, text] of v.html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)) {
            if (/^(https?:|%%)/.test(text.trim())) assert.equal(text.trim(), ziel, `${name}: ${text}`);
        }
    }
});

test('die Anfrage-Mail hat denselben Auftritt und dieselben Regeln wie die übrigen', () => {
    const html = mailHtml(FUNKTIONS_MAILS[0]);
    assert.match(html, /@media \(prefers-reduced-motion: no-preference\)/);
    assert.match(html, /\.knopftabelle \{ animation: auftreten [^}]*backwards/);
    const ohneKeyframes = html.replace(/@keyframes\s+\w+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
        .replace(/<div style="display:none;[^"]*"/, '');
    assert.ok(!/opacity\s*:\s*0(?![.\d])/.test(ohneKeyframes));
});

test('die Datenbank ruft die Edge Function dieses Projekts', () => {
    const projekt = lies('src/config.js').match(/https:\/\/([a-z0-9]+)\.supabase\.co/)[1];
    assert.match(SQL, new RegExp(`https://${projekt}\\.supabase\\.co/functions/v1/mail-senden`));
    assert.ok(fs.existsSync(new URL('../../supabase/functions/mail-senden/index.ts', import.meta.url)));
});

test('der Auslöser: nur neue offene Anfragen, nicht wenn abgeschaltet, höchstens eine in sieben Tagen', () => {
    assert.match(SQL, /CREATE TRIGGER mail_bei_anfrage AFTER INSERT ON public\.friend_requests/);
    const ausloeser = SQL.match(/FUNCTION public\.mail_bei_anfrage\(\)[\s\S]*?\$\$;/)[0];
    assert.match(ausloeser, /NEW\.status <> 'pending'/);
    assert.match(ausloeser, /mail_einstellungen WHERE user_id = NEW\.receiver_id\), true\)/);
    assert.match(ausloeser, /push_einmal\('mail-anfrage', [^)]*interval '7 days'\)/);
    // Eine Anfrage darf nie an der Mail scheitern.
    assert.match(ausloeser, /EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/);
});

test('Adresse und Name gibt es nur für die Funktion, und nur bei offener Anfrage', () => {
    assert.match(SQL, /REVOKE ALL ON FUNCTION public\.mail_anfrage_daten\(UUID, UUID\) FROM PUBLIC, anon, authenticated;/);
    assert.match(SQL, /GRANT EXECUTE ON FUNCTION public\.mail_anfrage_daten\(UUID, UUID\) TO service_role;/);
    assert.match(SQL, /REVOKE ALL ON FUNCTION public\.mail_senden\(TEXT, UUID, UUID\) FROM PUBLIC, anon, authenticated;/);
    const daten = SQL.match(/FUNCTION public\.mail_anfrage_daten[\s\S]*?\$\$;/)[0];
    assert.match(daten, /r\.sender_id = p_absender AND r\.status = 'pending'/);
    assert.match(daten, /email_confirmed_at IS NOT NULL/);
});

test('die Einstellung ist für niemanden sonst lesbar', () => {
    assert.match(SQL, /CREATE POLICY "Eigene Mail-Einstellungen lesen" ON mail_einstellungen\s+FOR SELECT TO authenticated USING \(\(SELECT auth\.uid\(\)\) = user_id\)/);
    assert.match(SQL, /REVOKE ALL ON mail_einstellungen FROM anon;/);
});

test('die Funktion: nur mit Geheimnis, nur Kennungen, SMTP auf Port 465', () => {
    assert.match(FUNKTION, /req\.headers\.get\('x-push-geheimnis'\)/);
    assert.match(FUNKTION, /Object\.hasOwn\(DATEN, art\)/);
    assert.match(FUNKTION, /anfrage: 'mail_anfrage_daten', erinnerung: 'mail_erinnerung_daten', saison: 'mail_saison_daten'/);
    assert.match(FUNKTION, /rest\(`rpc\/\$\{DATEN\[art as keyof typeof DATEN\]\}`/);
    // Der Mailserver kommt aus den Secrets (Resend seit 17.11.2026), ohne
    // Angabe Gmail wie vorher.
    assert.match(FUNKTION, /const HOST = \(Deno\.env\.get\('MAIL_HOST'\) \|\| 'smtp\.gmail\.com'\)\.trim\(\);/);
    assert.match(FUNKTION, /Deno\.connectTls\(\{ hostname: HOST, port: 465 \}\)/);
    assert.match(FUNKTION, /benutzer: BENUTZER,/);
    // Antworten gehen an support@opernlog.de (iCloud+), nicht ins noreply-Postfach.
    assert.match(FUNKTION, /\|\| 'support@opernlog\.de';/);
    assert.match(FUNKTION, /antwortAn: ANTWORT,/);
    // 25 und 587 sperrt Supabase für Edge Functions.
    assert.ok(!/port: (25|587)\b/.test(FUNKTION));
    assert.match(FUNKTION, /Deno\.env\.get\('MAIL_ADRESSE'\)/);
    assert.match(FUNKTION, /Deno\.env\.get\('MAIL_APP_PASSWORT'\)/);
    // Name, Titel und Zahlen kommen maskiert ins HTML (felder.js).
    assert.match(FUNKTION, /einsetzen\(vorlage\.html, felder, \{ html: true \}\)/);
    // Der Einmal-Code für den Knopf: nur für die Mails, die anmelden, und
    // ohne die Antwort von generate_link (sie nennt die Adresse) im Protokoll.
    assert.match(FUNKTION, /const code = MIT_ANMELDUNG\.has\(art\) \? await einmalCode\(daten\.adresse\) : null;/);
    assert.match(FUNKTION, /felderFuer\(art, daten, \{ code \}\)/);
    assert.match(FUNKTION, /\/auth\/v1\/admin\/generate_link/);
    assert.match(FUNKTION, /throw new Error\(`generate_link: \$\{antwort\.status\}`\)/);
});

// ── Erinnerung an leere Konten (seit 18.11.2026) ─────────────────────────

test('die Erinnerung: Name des Empfängers, Links auf opernlog.de, "nur einmal" im Fuß', () => {
    const v = VORLAGEN.erinnerung;
    for (const teil of ['betreff', 'text', 'html']) assert.ok(v[teil].includes('%%NAME%%'), teil);
    // Links auf die eigene Domain, damit sie den Umzug überleben.
    assert.match(v.html, /<a class="knopf" href="%%LINK%%"/);
    assert.match(v.text, /^Zu OpernLog: %%LINK%%$/m);
    assert.ok(!/<a [^>]*href="https:\/\/opernlog\.vercel\.app/.test(v.html), 'ein Link zeigt noch auf vercel.app');
    assert.ok(!v.html.includes('{{'));
    for (const teil of [v.text, v.html]) {
        assert.match(teil, /nur einmal/);
        assert.match(teil, /Einstellungen → E-Mails/);
    }
});

test('die Erinnerung ist fällig nur für leere Konten zwischen 7 und 30 Tagen, mit bestätigter Adresse, nicht abgeschaltet', () => {
    const faellig = ERINNERUNG.match(/FUNCTION public\.mail_erinnerung_faellig[\s\S]*?\$\$;/)[0];
    assert.match(faellig, /email_confirmed_at IS NOT NULL/);
    assert.match(faellig, /p\.created_at <= now\(\) - interval '7 days'/);
    assert.match(faellig, /p\.created_at > now\(\) - interval '30 days'/);
    assert.match(faellig, /NOT EXISTS \(SELECT 1 FROM public\.visits v WHERE v\.user_id = u\.id\)/);
    assert.match(faellig, /NOT EXISTS \(SELECT 1 FROM public\.seen_operas s WHERE s\.user_id = u\.id\)/);
    assert.match(faellig, /mail_einstellungen e WHERE e\.user_id = u\.id\), true\)/);
    // Die Daten für die Funktion hängen an derselben Prüfung.
    const daten = ERINNERUNG.match(/FUNCTION public\.mail_erinnerung_daten[\s\S]*?\$\$;/)[0];
    assert.match(daten, /public\.mail_erinnerung_faellig\(p_empfaenger\)/);
});

test('die Erinnerung geht je Konto nur einmal, höchstens 20 je Lauf, täglich', () => {
    const lauf = ERINNERUNG.match(/FUNCTION public\.mail_erinnerungen\(\)[\s\S]*?\$\$;/)[0];
    assert.match(lauf, /push_einmal\('mail-erinnerung', nutzer::text, nutzer, interval '100 years'\)/);
    assert.match(lauf, /l\.art = 'mail-erinnerung' AND l\.schluessel = p\.id::text/);
    assert.match(lauf, /LIMIT 20/);
    assert.match(lauf, /mail_senden\('erinnerung', nutzer, nutzer\)/);
    assert.match(lauf, /EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/);
    assert.match(ERINNERUNG, /cron\.schedule\('mail-erinnerung', '0 16 \* \* \*', 'SELECT public\.mail_erinnerungen\(\)'\)/);
});

test('Erinnerungs-Funktionen sind nicht von außen aufrufbar', () => {
    for (const f of ['mail_erinnerung_faellig(UUID)', 'mail_erinnerung_daten(UUID)', 'mail_erinnerungen()']) {
        assert.ok(ERINNERUNG.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`), f);
    }
    assert.match(ERINNERUNG, /GRANT EXECUTE ON FUNCTION public\.mail_erinnerung_daten\(UUID\) TO service_role;/);
});

// ── Saisonrückblick (seit 23.11.2026) ────────────────────────────────────

const SAISON = lies('supabase/migrations/mail_saison_migration.sql');

test('Saisonrückblick: nur fällige Konten, je Spielzeit einmal, am 31. Juli und im August', () => {
    const faellig = SAISON.match(/FUNCTION public\.mail_saison_faellig[\s\S]*?\$\$;/)[0];
    assert.match(faellig, /email_confirmed_at IS NOT NULL/);
    // Abgeschaltete Mails gelten auch hier.
    assert.match(faellig, /coalesce\(\(SELECT e\.bei_anfrage FROM public\.mail_einstellungen e WHERE e\.user_id = u\.id\), true\)/);
    assert.match(faellig, /FROM public\.visits v/);

    const daten = SAISON.match(/FUNCTION public\.mail_saison_daten[\s\S]*?\$\$;/)[0];
    assert.match(daten, /public\.mail_saison_faellig\(p_empfaenger\)/);
    // Der Abend der Saison: beste Bewertung, bei Gleichstand der jüngste.
    assert.match(daten, /ORDER BY a\.rating DESC NULLS LAST, a\.date DESC/);

    const lauf = SAISON.match(/FUNCTION public\.mail_saisonrueckblicke[\s\S]*?\$\$;/)[0];
    assert.match(lauf, /extract\(month FROM p_heute\) = 7 AND extract\(day FROM p_heute\) = 31\) OR extract\(month FROM p_heute\) = 8/);
    assert.match(lauf, /push_einmal\('mail-saison', nutzer \|\| ':' \|\| etikett, nutzer, interval '300 days'\)/);
    assert.match(lauf, /l\.art = 'mail-saison' AND l\.schluessel = v\.user_id \|\| ':' \|\| etikett/);
    assert.match(lauf, /mail_senden\('saison', nutzer, nutzer\)/);
    assert.match(lauf, /LIMIT 50/);
    assert.match(lauf, /EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/);

    // Dieselbe Spielzeit wie die Push-Mitteilung am selben Tag.
    const push = lies('supabase/migrations/push_migration.sql');
    const regel = /WHEN \(extract\(month FROM p_heute\), extract\(day FROM p_heute\)\) >= \(7, 31\)\s+THEN extract\(year FROM p_heute\)::int - 1\s+ELSE extract\(year FROM p_heute\)::int - 2/;
    assert.match(push, regel);
    assert.match(SAISON, regel);

    assert.match(SAISON, /cron\.schedule\('mail-saison', '5 8 \* 7,8 \*', 'SELECT public\.mail_saisonrueckblicke\(\)'\)/);
    for (const f of ['mail_saison_faellig(UUID, DATE)', 'mail_saison_daten(UUID)', 'mail_saisonrueckblicke(DATE)']) {
        assert.ok(SAISON.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`), f);
    }
    assert.match(SAISON, /GRANT EXECUTE ON FUNCTION public\.mail_saison_daten\(UUID\) TO service_role;/);
});

test('Saisonrückblick: die Vorlage führt in den Rückblick, die Titelliste ist aktuell', async () => {
    const v = VORLAGEN.saison;
    assert.match(v.html, /<a class="knopf" href="%%LINK%%"/);
    assert.match(v.text, /^Zum Saisonrückblick: %%LINK%%$/m);
    assert.match(v.html, /Profil → Einstellungen → E-Mails/);
    // Jeder Platzhalter der Vorlage bekommt einen Wert (felder.js).
    const { felderFuer } = await import('../../supabase/functions/mail-senden/felder.js');
    const felder = felderFuer('saison', { name: 'X', saison: '2025/26', abende: 1, haeuser: 1, werke: 1, erstmals: 0, abend: {}, haus: {} });
    for (const teil of [v.betreff, v.text, v.html]) {
        for (const [, k] of teil.matchAll(/%%([A-Z_]+)%%/g)) assert.ok(k in felder, `%%${k}%% hat keinen Wert`);
    }
    const { katalogModul } = await import('../werkzeug/mailvorlagen.mjs');
    assert.equal(lies('supabase/functions/mail-senden/katalog.js'), await katalogModul(),
        'katalog.js passt nicht mehr zu operas.js/operaHouses.js – node tests/werkzeug/mailvorlagen.mjs');
});

// ── Monatsmail (seit 4.12.2026) ──────────────────────────────────────────

const MONAT = lies('supabase/migrations/monatsmail_migration.sql')
    .split('\n').map(z => z.replace(/--.*$/, '')).join('\n');

test('Monatsmail: nur eingeschaltet, nur bestätigte Adresse, je Monat einmal, am 1. bis 3.', () => {
    // Zuerst Vorgabe aus; seit dem Abend für alle an (Test darunter).
    assert.match(MONAT, /ADD COLUMN IF NOT EXISTS monatsmail BOOLEAN NOT NULL DEFAULT false/);
    const daten = MONAT.match(/FUNCTION public\.mail_monat_daten[\s\S]*?\$\$;/)[0];
    assert.match(daten, /email_confirmed_at IS NOT NULL/);
    assert.match(daten, /AND e\.monatsmail/);
    assert.match(daten, /'token', e\.abmelde_token/);

    const lauf = MONAT.match(/FUNCTION public\.mail_monatsmails[\s\S]*?\$\$;/)[0];
    assert.match(lauf, /IF extract\(day FROM p_heute\) > 3 THEN\s+RETURN 0;/);
    assert.match(lauf, /WHERE e\.monatsmail/);
    assert.match(lauf, /email_confirmed_at IS NOT NULL/);
    assert.match(lauf, /push_einmal\('mail-monat', nutzer \|\| ':' \|\| monat, nutzer, interval '25 days'\)/);
    assert.match(lauf, /l\.art = 'mail-monat' AND l\.schluessel = e\.user_id \|\| ':' \|\| monat/);
    assert.match(lauf, /mail_senden\('monat', nutzer, nutzer\)/);
    assert.match(lauf, /LIMIT 50/);
    assert.match(lauf, /EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/);
    assert.match(MONAT, /cron\.schedule\('mail-monat', '\*\/15 6 1-3 \* \*', 'SELECT public\.mail_monatsmails\(\)'\)/);

    for (const f of ['mail_monat_daten(UUID)', 'mail_monatsmails(DATE)']) {
        assert.ok(MONAT.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`), f);
    }
    assert.match(MONAT, /GRANT EXECUTE ON FUNCTION public\.mail_monat_daten\(UUID\) TO service_role;/);
    assert.match(FUNKTION, /monat: 'mail_monat_daten'/);
});

// ── Abende statt Einträge (seit 23.12.2026) ──────────────────────────────

const ZAEHLEN = lies('supabase/migrations/abende_zaehlen_migration.sql')
    .split('\n').map(z => z.replace(/--.*$/, '')).join('\n');
const zaehlFunktion = name => ZAEHLEN.match(new RegExp(`FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`))[0];

test('Mails und Mitteilung zählen Abende wie die App, mit derselben Liste der Einakter', () => {
    const helfer = zaehlFunktion('abende_je_haus');
    const liste = [...helfer.match(/ARRAY\[([\s\S]*?)\]/)[1].matchAll(/'([a-z-]+)'/g)].map(m => m[1]).sort();
    assert.deepEqual(liste, operas.filter(o => o.acts === 1).map(o => o.id).sort(),
        'neuer Einakter in operas.js: abende_je_haus() braucht eine neue Fassung in der Datenbank');
    assert.ok(ZAEHLEN.includes('REVOKE ALL ON FUNCTION public.abende_je_haus(UUID, DATE, DATE) FROM PUBLIC, anon, authenticated;'));
    for (const name of ['mail_monat_daten', 'mail_saison_daten', 'push_saisonrueckblick']) {
        const sql = zaehlFunktion(name);
        assert.match(sql, /public\.abende_je_haus\(/, name);
        assert.doesNotMatch(sql, /count\(\*\) AS (anzahl|abende)/, name);
        assert.match(sql, /SECURITY DEFINER\s+SET search_path = ''/, name);
    }
});

test('die neuen Fassungen verlieren nichts von dem, was die alten sicherten', () => {
    const monat = zaehlFunktion('mail_monat_daten');
    // Il trittico und seine Teile: dieselbe Liste wie in der App.
    const paare = [...monat.matchAll(/\('([a-z-]+)', '([a-z-]+)'\)/g)].map(m => [m[1], m[2]]);
    assert.deepEqual(paare, Object.entries(ENTHAELT).flatMap(([ganzes, teile]) => teile.map(t => [ganzes, t])));
    assert.match(monat, /email_confirmed_at IS NOT NULL/);
    assert.match(monat, /AND e\.monatsmail/);
    assert.match(monat, /'token', e\.abmelde_token/);
    assert.match(zaehlFunktion('mail_saison_daten'), /AND public\.mail_saison_faellig\(p_empfaenger\)/);
    assert.match(zaehlFunktion('push_saisonrueckblick'), /push_einmal\('saison', r\.user_id \|\| ':' \|\| etikett, r\.user_id, interval '300 days'\)/);
    for (const f of ['mail_monat_daten(UUID)', 'mail_saison_daten(UUID)', 'push_saisonrueckblick(DATE)']) {
        assert.ok(ZAEHLEN.includes(`REVOKE ALL ON FUNCTION public.${f} FROM PUBLIC, anon, authenticated;`), f);
    }
    for (const f of ['mail_monat_daten(UUID)', 'mail_saison_daten(UUID)']) {
        assert.ok(ZAEHLEN.includes(`GRANT EXECUTE ON FUNCTION public.${f} TO service_role;`), f);
    }
});

const MONAT_AN = lies('supabase/migrations/monatsmail_vorgabe_an_migration.sql')
    .split('\n').map(z => z.replace(/--.*$/, '')).join('\n');

test('Monatsmail: seit dem 4.12.2026 abends für alle an, ein ausdrückliches Aus bleibt aus', () => {
    assert.match(MONAT_AN, /ALTER COLUMN monatsmail SET DEFAULT true/);
    assert.match(MONAT_AN, /UPDATE public\.mail_einstellungen SET monatsmail = true, geaendert_am = now\(\) WHERE NOT monatsmail;/);
    const lauf = MONAT_AN.match(/FUNCTION public\.mail_monatsmails[\s\S]*?\$\$;/)[0];
    // Konten ohne Zeile bekommen eine, damit die Mail einen Abbestell-Link hat.
    assert.match(lauf, /INSERT INTO public\.mail_einstellungen \(user_id\)[\s\S]*?email_confirmed_at IS NOT NULL\s+ON CONFLICT \(user_id\) DO NOTHING;/);
    assert.ok(lauf.indexOf('INSERT INTO') < lauf.indexOf('FOR nutzer IN'), 'erst anlegen, dann verschicken');
    assert.ok(lauf.indexOf('RETURN 0;') < lauf.indexOf('INSERT INTO'), 'nach dem 3. legt der Lauf nichts an');
    assert.match(lauf, /WHERE e\.monatsmail/);
    assert.match(lauf, /LIMIT 50/);
    assert.match(lauf, /push_einmal\('mail-monat', nutzer \|\| ':' \|\| monat, nutzer, interval '25 days'\)/);
    assert.ok(MONAT_AN.includes('REVOKE ALL ON FUNCTION public.mail_monatsmails(DATE) FROM PUBLIC, anon, authenticated;'));
    // Die Mail behauptet nicht mehr, man habe sie eingeschaltet.
    const v = VORLAGEN.monat;
    assert.ok(!/eingeschaltet hast/.test(v.html + v.text));
    assert.match(v.text, /zu allen mit einem OpernLog-Konto/);
});

test('Monatsmail: abbestellen per Link schaltet nur die Monatsmail des Kontos mit dieser Kennung', () => {
    const link = MONAT.match(/FUNCTION public\.monatsmail_per_link[\s\S]*?\$\$;/)[0];
    assert.match(link, /SET monatsmail = coalesce\(p_an, false\)/);
    assert.match(link, /WHERE abmelde_token = p_token/);
    assert.ok(!/bei_anfrage|DELETE/i.test(link));
    assert.match(MONAT, /abmelde_token UUID NOT NULL DEFAULT gen_random_uuid\(\)/);
    assert.match(MONAT, /CREATE UNIQUE INDEX IF NOT EXISTS mail_einstellungen_abmelde_token/);
});

test('Monatsmail: ohne Inhalt nichts verschickt, Abbestellen auch in der Kopfzeile', () => {
    assert.match(FUNKTION, /if \(!inhalt\) return json\(\{ gesendet: false, leer: true \}\);/);
    assert.match(FUNKTION, /abbestellen: art === 'monat' \? felder\.ABBESTELLEN : undefined/);
    // Die Daten kommen von opernlog.de, wie die App sie lädt.
    assert.match(FUNKTION, /datei\('\/person\/personen\.json'\)/);
    assert.match(FUNKTION, /datei\('\/daten\/spielplan\.json'\)/);
    const v = VORLAGEN.monat;
    assert.match(v.html, /<a href="%%ABBESTELLEN%%"[^>]*>Monatsmail abbestellen<\/a>/);
    assert.match(v.text, /%%ABBESTELLEN%%/);
    assert.match(v.html, /%%INHALT_HTML%%/);
    assert.ok(!v.text.includes('_HTML'));
});

test('Profil: Stammhaus und Lieblingskomponist, lesbar wie das übrige Profil', () => {
    assert.match(MONAT, /ADD COLUMN IF NOT EXISTS stammhaus TEXT/);
    assert.match(MONAT, /ADD COLUMN IF NOT EXISTS lieblingskomponist TEXT/);
    // select('*') auf profiles bräche ohne Leserecht auf die neuen Spalten.
    assert.match(MONAT, /GRANT SELECT \(stammhaus, lieblingskomponist\) ON public\.profiles TO anon, authenticated;/);
    assert.match(MONAT, /GRANT UPDATE \(stammhaus, lieblingskomponist\) ON public\.profiles TO authenticated;/);
});
