// Was in der Monatsmail steht (seit 4.12.2026, monatsmail_migration.sql) –
// ohne Deno, damit die Tests es mit Node prüfen können
// (tests/unit/mailMonat.test.js).
//
// Zwei Teile, beide nur für den laufenden Monat (Jonas: "nur dieser monat"):
//   personen   Wem man folgt, wenn er an einem Haus in der Nähe auftritt.
//   stammhaus  Was am Stammhaus läuft, mit "noch nicht gesehen".
// Ist beides leer, gibt es keine Mail (monatsInhalt liefert null).
//
// "Nähe" ohne Standort: das Stammhaus, jedes Haus mit mindestens zwei
// eigenen Abenden und alles im Umkreis von 100 km um eines davon – wie auf
// der Startseite (Home.js), nur dass dort der Standort des Geräts dazukommt.
// Ein einzelner Besuch zählt nicht (Jonas, 4.12.2026).
//
// Das Stammhaus ist das im Profil gewählte; sonst das meistbesuchte, mit
// derselben Regel wie topHouse() in src/data/favorites.js.

export const NAEHE_KM = 100;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

// Höchstens so viele Karten: eine Mail, kein Spielplan.
export const HOECHSTENS_PERSONEN = 8;
export const HOECHSTENS_PRODUKTIONEN = 12;

/**
 * Wie lockererSchluessel() in src/data/personenIndex.js (über suchFormen in
 * src/utils.js): klein, ß als ss, ohne Akzente. Die Edge Function kann
 * src/ nicht laden; dass beide gleich rechnen, prüft der Test.
 */
export function lockererSchluessel(name) {
    const klein = String(name ?? '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/ß/g, 'ss');
    return klein.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Luftlinie in km (Haversine), wie distanceKm in der App. */
export function entfernungKm(a, b) {
    const rad = (g) => (g * Math.PI) / 180;
    const dLat = rad(b[0] - a[0]);
    const dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** "2026-12" → "Dezember" */
export function monatsName(monat) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monat || ''));
    return m ? MONATE[Number(m[2]) - 1] || '' : '';
}

/** "2026-12-05" → { tag: 5, wochentag: 'Sa' } */
export function tagUndWochentag(iso) {
    const [j, m, t] = String(iso).slice(0, 10).split('-').map(Number);
    return { tag: t, wochentag: WOCHENTAGE[new Date(Date.UTC(j, m - 1, t)).getUTCDay()] };
}

/** ["2026-12-05", "2026-12-09", "2026-12-14"] → "5., 9. und 14." */
export function tageText(daten) {
    const tage = daten.map(d => `${Number(String(d).slice(8, 10))}.`);
    return tage.length > 1 ? `${tage.slice(0, -1).join(', ')} und ${tage[tage.length - 1]}` : (tage[0] || '');
}

/** "Floria Tosca" → "als Floria Tosca", "Dirigat" → "am Pult" – wie alsKurz() in src/data/folgen.js. */
export function alsKurz(als) {
    const teile = String(als || '').split(/,\s*/).filter(Boolean);
    const rollen = teile.filter(t => !/^(dirigat|regie)$/i.test(t));
    if (rollen.length) return `als ${rollen.join(', ')}`;
    if (teile.some(t => /^dirigat$/i.test(t))) return 'am Pult';
    if (teile.some(t => /^regie$/i.test(t))) return 'Regie';
    return '';
}

/**
 * Das meistbesuchte Haus: die meisten Abende, bei Gleichstand der Name –
 * wie topHouse(). Häuser ohne Namen (dem Katalog unbekannt) zählen nicht.
 */
export function meistbesuchtes(besuche, haeuser) {
    return [...(besuche || [])]
        .filter(b => haeuser[b.haus]?.name)
        .sort((a, b) => (b.abende - a.abende) || haeuser[a.haus].name.localeCompare(haeuser[b.haus].name, 'de'))[0]?.haus || null;
}

/**
 * @param {object} o
 * @param {object} o.daten      Antwort von mail_monat_daten()
 * @param {{personen: {id: string, name: string, abende: string[][]}[]}} o.personen   person/personen.json
 * @param {{eintraege: {werk: string, titel?: string, haus: string, termine: string[]}[]}} o.spielplan  daten/spielplan.json
 * @param {Record<string, {name: string, stadt?: string, lat?: number, lon?: number}>} o.haeuser
 * @param {Record<string, string>} o.werke   Kennung → Titel
 * @param {Record<string, string>} [o.komponisten]  Kennung des Werks → Komponist
 * @param {string} o.heute      JJJJ-MM-TT; was davor liegt, fällt weg
 * @returns {null | {monat: string, monatsName: string, stammhaus: object|null, personen: object[], produktionen: object[]}}
 */
export function monatsInhalt({ daten, personen, spielplan, haeuser = {}, werke = {}, komponisten = {}, heute }) {
    const monat = String(daten?.monat || String(heute).slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(monat)) return null;
    const imMonat = (d) => typeof d === 'string' && d.slice(0, 7) === monat && d.slice(0, 10) >= heute;

    // Titel der Werke: Katalog, sonst wie der Spielplan sie schreibt.
    const titel = { ...werke };
    for (const e of spielplan?.eintraege || []) if (e.werk && e.titel && !titel[e.werk]) titel[e.werk] = e.titel;

    const besuche = (daten?.besuche || []).map(b => ({ haus: b.haus, abende: Number(b.abende) || 0 }));
    const stammId = (daten?.stammhaus && haeuser[daten.stammhaus] ? daten.stammhaus : null) || meistbesuchtes(besuche, haeuser);

    // Die Häuser, um die herum "Nähe" gilt.
    const anker = new Set(besuche.filter(b => b.abende >= 2).map(b => b.haus));
    if (stammId) anker.add(stammId);
    const ort = (id) => {
        const h = haeuser[id];
        return h && Number.isFinite(h.lat) && Number.isFinite(h.lon) ? [h.lat, h.lon] : null;
    };
    const ankerOrte = [...anker].map(ort).filter(Boolean);
    const nahe = new Map();
    const hausNah = (id) => {
        if (!nahe.has(id)) {
            const o = ort(id);
            nahe.set(id, anker.has(id) || (!!o && ankerOrte.some(a => entfernungKm(a, o) <= NAEHE_KM)));
        }
        return nahe.get(id);
    };

    // 1. Personen, denen man folgt.
    const gefolgt = new Map((daten?.gefolgt || []).map(g => [g.schluessel || lockererSchluessel(g.name), g.name]));
    const personenKarten = [];
    if (gefolgt.size && anker.size) {
        for (const p of personen?.personen || []) {
            const schluessel = lockererSchluessel(p.name);
            if (!gefolgt.has(schluessel)) continue;
            const auftritte = new Map();
            for (const [datum, werk, haus, als] of p.abende || []) {
                if (!imMonat(datum) || !hausNah(haus)) continue;
                const k = `${werk}|${haus}`;
                if (!auftritte.has(k)) auftritte.set(k, { werk, werkTitel: titel[werk] || 'Oper', komponist: komponisten[werk] || '', haus, hausName: haeuser[haus]?.name || haus, stadt: haeuser[haus]?.stadt || '', als: alsKurz(als), termine: [] });
                auftritte.get(k).termine.push(datum.slice(0, 10));
            }
            if (!auftritte.size) continue;
            const liste = [...auftritte.values()].map(a => ({ ...a, termine: [...new Set(a.termine)].sort() }))
                .sort((a, b) => a.termine[0].localeCompare(b.termine[0]));
            // Mehrere Zeilen derselben Person (zwei Schreibweisen) zusammen.
            const schon = personenKarten.find(k => k.schluessel === schluessel);
            if (schon) { schon.auftritte.push(...liste); schon.auftritte.sort((a, b) => a.termine[0].localeCompare(b.termine[0])); continue; }
            personenKarten.push({ schluessel, id: p.id, name: gefolgt.get(schluessel) || p.name, auftritte: liste });
        }
    }
    personenKarten.sort((a, b) => a.auftritte[0].termine[0].localeCompare(b.auftritte[0].termine[0]) || a.name.localeCompare(b.name, 'de'));

    // 2. Was am Stammhaus läuft.
    const gesehen = new Set(daten?.gesehen || []);
    const produktionen = [];
    if (stammId) {
        const nachWerk = new Map();
        for (const e of spielplan?.eintraege || []) {
            if (e.haus !== stammId) continue;
            const termine = (e.termine || []).filter(imMonat).map(d => d.slice(0, 10));
            if (!termine.length) continue;
            const p = nachWerk.get(e.werk) || { werk: e.werk, werkTitel: titel[e.werk] || e.titel || 'Oper', komponist: komponisten[e.werk] || '', termine: [], neu: !gesehen.has(e.werk) };
            p.termine.push(...termine);
            nachWerk.set(e.werk, p);
        }
        for (const p of nachWerk.values()) produktionen.push({ ...p, termine: [...new Set(p.termine)].sort() });
        produktionen.sort((a, b) => a.termine[0].localeCompare(b.termine[0]) || a.werkTitel.localeCompare(b.werkTitel, 'de'));
    }

    if (!personenKarten.length && !produktionen.length) return null;
    return {
        monat,
        monatsName: monatsName(monat),
        stammhaus: stammId ? { id: stammId, name: haeuser[stammId]?.name || stammId, stadt: haeuser[stammId]?.stadt || '', gewaehlt: stammId === daten?.stammhaus } : null,
        personen: personenKarten.slice(0, HOECHSTENS_PERSONEN),
        personenMehr: Math.max(0, personenKarten.length - HOECHSTENS_PERSONEN),
        produktionen: produktionen.slice(0, HOECHSTENS_PRODUKTIONEN),
        produktionenMehr: Math.max(0, produktionen.length - HOECHSTENS_PRODUKTIONEN),
    };
}

// ── Darstellung ──────────────────────────────────────────────────────────
//
// Die Teile kommen als fertiges HTML in die Vorlage (%%INHALT_HTML%%, siehe
// einsetzen() in felder.js). Deshalb geht hier jeder Wert durch maskieren().
// Tabellen und Stil im Element wie im übrigen Gerüst (mailvorlagen.mjs),
// damit es in Gmail und Outlook hält; keine Bilder (Jonas, 4.12.2026).

const SEITE = 'https://opernlog.de';
const SANS = `'DM Sans', -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;
const SERIF = `'Playfair Display', Georgia, 'Times New Roman', serif`;
const KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

const maskieren = (text) => String(text ?? '').replace(/[&<>"']/g, z => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]));
const SLUG = /^[a-z0-9][a-z0-9-]{0,120}$/;

/** Die öffentliche Seite, wenn es sie gibt (person/, oper/, haus/ im Repo). */
const personSeite = (id) => (SLUG.test(String(id || '')) ? `${SEITE}/person/${id}/` : '');
const hausSeite = (id, bekannt) => (bekannt && SLUG.test(String(id || '')) ? `${SEITE}/haus/${id}/` : '');

/** Kleine Überschrift in Gold mit Stern davor. */
function abschnittTitel(text) {
    return `<div style="margin:0 0 12px; font-family:${SERIF}; font-size:13px; letter-spacing:2px; text-transform:uppercase; color:#c9a84c;">&#10022;&nbsp; ${maskieren(text)}</div>`;
}

/** Das Kalenderblatt links an einer Karte: Wochentag, Tag, Monat. */
function kalenderblatt(iso) {
    const { tag, wochentag } = tagUndWochentag(iso);
    const monat = KURZ[Number(String(iso).slice(5, 7)) - 1] || '';
    return `<table role="presentation" width="58" cellpadding="0" cellspacing="0" border="0" style="width:58px; border-collapse:separate;">
                    <tr><td align="center" bgcolor="#5c111c" style="background-color:#5c111c; background-image:linear-gradient(160deg, #8b1a2b, #4a0e17); border:1px solid #c9a84c; border-radius:10px; padding:8px 0 7px;">
                      <div style="font-family:${SANS}; font-size:10px; line-height:1; letter-spacing:1.5px; text-transform:uppercase; color:#e8d6d9;">${wochentag}</div>
                      <div style="margin-top:5px; font-family:${SERIF}; font-size:26px; line-height:1; font-weight:700; color:#dfc06a;">${tag}</div>
                      <div style="margin-top:5px; font-family:${SANS}; font-size:9px; line-height:1; letter-spacing:1.5px; text-transform:uppercase; color:#e8d6d9;">${monat}</div>
                    </td></tr>
                  </table>`;
}

/** Ein Termin als Pille: "Sa 5." */
function pille(iso) {
    const { tag, wochentag } = tagUndWochentag(iso);
    return `<span style="display:inline-block; margin:0 5px 6px 0; padding:3px 10px; border:1px solid #3a434c; border-radius:999px; background-color:#1c2228; font-family:${SANS}; font-size:12px; line-height:1.4; color:#c8cdd2; white-space:nowrap;">${wochentag}&nbsp;${tag}.</span>`;
}

const NEU = `<span style="display:inline-block; margin:0 0 6px; padding:4px 9px; border:1px solid #c9a84c; border-radius:999px; background-color:#2a2416; font-family:${SANS}; font-size:10px; line-height:1.3; font-weight:700; letter-spacing:1px; text-transform:uppercase; color:#dfc06a; white-space:nowrap;">Noch nicht gesehen</span>`;

function personKarte(p, monatsName) {
    const seite = personSeite(p.id);
    const name = seite
        ? `<a href="${seite}" target="_blank" style="font-family:${SERIF}; font-size:19px; line-height:1.3; font-weight:700; color:#ffffff; text-decoration:none;">${maskieren(p.name)}</a>`
        : `<span style="font-family:${SERIF}; font-size:19px; line-height:1.3; font-weight:700; color:#ffffff;">${maskieren(p.name)}</span>`;
    const zeilen = p.auftritte.slice(0, 3).map(a => {
        const ort = [a.hausName, a.stadt && !a.hausName.includes(a.stadt) ? a.stadt : ''].filter(Boolean).join(', ');
        return `
                    <div style="margin-top:8px; font-family:${SANS}; font-size:15px; line-height:1.45; color:#c8cdd2;"><strong style="font-weight:700; color:#dfc06a;">${maskieren(a.werkTitel)}</strong>${a.als ? `<span style="color:#8a96a3;"> · ${maskieren(a.als)}</span>` : ''}</div>
                    <div style="font-family:${SANS}; font-size:13px; line-height:1.5; color:#8a96a3;">${maskieren(ort)} · ${maskieren(tageText(a.termine))} ${maskieren(monatsName)}</div>`;
    }).join('') + (p.auftritte.length > 3
        ? `
                    <div style="margin-top:8px; font-family:${SANS}; font-size:13px; line-height:1.5; color:#8a96a3;">und ${p.auftritte.length - 3} ${p.auftritte.length === 4 ? 'weitere Produktion' : 'weitere Produktionen'}</div>`
        : '');
    return `
            <table class="mehr" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#14181c" style="margin:0 0 12px; background-color:#14181c; border:1px solid #2c343c; border-radius:14px; border-collapse:separate;">
              <tr>
                <td width="74" valign="top" style="width:74px; padding:16px 0 16px 16px;">
                  ${kalenderblatt(p.auftritte[0].termine[0])}
                </td>
                <td valign="top" style="padding:14px 18px 16px 14px;">
                  ${name}${zeilen}
                </td>
              </tr>
            </table>`;
}

function produktionZeile(p, erste) {
    return `
                <tr><td style="padding:14px 20px 10px;${erste ? '' : ' border-top:1px solid #232a31;'}">
                  <div style="font-family:${SERIF}; font-size:18px; line-height:1.3; font-weight:700; color:#ffffff;">${maskieren(p.werkTitel)}</div>${p.komponist ? `
                  <div style="margin-top:2px; font-family:${SANS}; font-size:12px; line-height:1.4; color:#8a96a3;">${maskieren(p.komponist)}</div>` : ''}
                  <div style="margin-top:10px; line-height:1;">${p.termine.map(pille).join('')}${p.neu ? NEU : ''}</div>
                </td></tr>`;
}

function stammhausKarte(inhalt, bekannteHaeuser) {
    const h = inhalt.stammhaus;
    const seite = hausSeite(h.id, bekannteHaeuser?.[h.id]);
    const name = seite
        ? `<a href="${seite}" target="_blank" style="color:#ffffff; text-decoration:none;">${maskieren(h.name)}</a>`
        : maskieren(h.name);
    const zahl = inhalt.produktionen.length + inhalt.produktionenMehr;
    const abende = inhalt.produktionen.reduce((n, p) => n + p.termine.length, 0);
    const unter = [
        h.stadt && !h.name.includes(h.stadt) ? h.stadt : '',
        `${zahl} ${zahl === 1 ? 'Produktion' : 'Produktionen'}${inhalt.produktionenMehr ? '' : `, ${abende} ${abende === 1 ? 'Abend' : 'Abende'}`}`,
        h.gewaehlt ? '' : 'dein meistbesuchtes Haus',
    ].filter(Boolean).join(' · ');
    const mehr = inhalt.produktionenMehr
        ? `
                <tr><td style="padding:4px 20px 16px; font-family:${SANS}; font-size:13px; color:#8a96a3;">und ${inhalt.produktionenMehr} ${inhalt.produktionenMehr === 1 ? 'weitere Produktion' : 'weitere Produktionen'}</td></tr>`
        : '';
    return `
            <table class="mehr" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${inhalt.personen.length ? '18px' : '0'} 0 10px;"><tr><td>
              ${abschnittTitel(`Im ${inhalt.monatsName} am Stammhaus`)}
            </td></tr></table>
            <table class="mehr" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#14181c" style="margin:0 0 30px; background-color:#14181c; border:1px solid #2c343c; border-top:3px solid #c9a84c; border-radius:14px; border-collapse:separate;">
                <tr><td style="padding:18px 20px 14px; border-bottom:1px solid #2c343c;">
                  <div style="font-family:${SERIF}; font-size:23px; line-height:1.25; font-weight:700; color:#ffffff;">${name}</div>
                  <div style="margin-top:3px; font-family:${SANS}; font-size:13px; line-height:1.5; color:#8a96a3;">${maskieren(unter)}</div>
                </td></tr>${inhalt.produktionen.map((p, i) => produktionZeile(p, i === 0)).join('')}${mehr}
            </table>`;
}

/**
 * Beide Teile als HTML für %%INHALT_HTML%%.
 * @param {ReturnType<typeof monatsInhalt>} inhalt
 * @param {Record<string, string>} [bekannteHaeuser]  Häuser mit eigener Seite (Katalog im Repo)
 */
export function monatsHtml(inhalt, bekannteHaeuser = {}) {
    const teile = [];
    if (inhalt.personen.length) {
        const mehr = inhalt.personenMehr
            ? `<p class="mehr" style="margin:0 0 12px; font-family:${SANS}; font-size:13px; color:#8a96a3;">und ${inhalt.personenMehr} ${inhalt.personenMehr === 1 ? 'weitere Person' : 'weitere Personen'}, denen du folgst</p>`
            : '';
        teile.push(`
            <table class="mehr" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;"><tr><td>
              ${abschnittTitel('Auf der Bühne in deiner Nähe')}
            </td></tr></table>${inhalt.personen.map(p => personKarte(p, inhalt.monatsName)).join('')}
            ${mehr}`);
    }
    if (inhalt.produktionen.length) teile.push(stammhausKarte(inhalt, bekannteHaeuser));
    else if (inhalt.personen.length) teile.push('<div style="height:18px; line-height:18px; font-size:1px;">&nbsp;</div>');
    return `${teile.join('\n')}\n`;
}

/** Dasselbe als Klartext für %%INHALT_TEXT%%. */
export function monatsText(inhalt) {
    const zeilen = [];
    if (inhalt.personen.length) {
        zeilen.push('AUF DER BÜHNE IN DEINER NÄHE', '');
        for (const p of inhalt.personen) {
            zeilen.push(p.name);
            for (const a of p.auftritte.slice(0, 3)) {
                zeilen.push(`  ${a.werkTitel}${a.als ? `, ${a.als}` : ''}`);
                zeilen.push(`  ${a.hausName} · ${tageText(a.termine)} ${inhalt.monatsName}`);
            }
            if (p.auftritte.length > 3) zeilen.push(`  und ${p.auftritte.length - 3} weitere`);
            const seite = personSeite(p.id);
            if (seite) zeilen.push(`  ${seite}`);
            zeilen.push('');
        }
        if (inhalt.personenMehr) zeilen.push(`und ${inhalt.personenMehr} weitere, denen du folgst`, '');
    }
    if (inhalt.produktionen.length) {
        zeilen.push(`IM ${inhalt.monatsName.toUpperCase()} AM STAMMHAUS: ${inhalt.stammhaus.name.toUpperCase()}`, '');
        for (const p of inhalt.produktionen) {
            zeilen.push(`  ${p.werkTitel}${p.komponist ? ` (${p.komponist})` : ''} – ${tageText(p.termine)}${p.neu ? ' – noch nicht gesehen' : ''}`);
        }
        if (inhalt.produktionenMehr) zeilen.push(`  und ${inhalt.produktionenMehr} weitere`);
        zeilen.push('');
    }
    return zeilen.join('\n').trimEnd();
}

/** Die Vorschauzeile im Postfach. */
export function monatsVorschau(inhalt) {
    const p = inhalt.personen[0];
    if (p) {
        const a = p.auftritte[0];
        const weitere = inhalt.personen.length - 1 + (inhalt.personenMehr || 0);
        return `${p.name}: ${a.werkTitel} am ${tageText([a.termine[0]])} ${inhalt.monatsName} in ${a.stadt || a.hausName}`
            + (weitere ? ` – und ${weitere} ${weitere === 1 ? 'weitere Person' : 'weitere Personen'}, denen du folgst.` : '.');
    }
    const titel = inhalt.produktionen.map(x => x.werkTitel);
    const liste = titel.length > 2 ? `${titel.slice(0, 2).join(', ')} und mehr` : titel.join(' und ');
    return `Im ${inhalt.monatsName} am Stammhaus: ${liste}.`;
}

/**
 * Wohin der Knopf führt: auf die Startseite. Die Mail handelt von Personen
 * und vom Stammhaus zugleich; beide sind in den Karten einzeln verlinkt
 * (Jonas, 4.12.2026: "#/personen macht als link wenig sinn").
 */
export function monatsLink() {
    return `${SEITE}/#/`;
}
