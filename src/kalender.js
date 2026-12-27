// Ein Termin aus dem Spielplan als Kalenderdatei (iCalendar, RFC 5545).
//
// Die Datei entsteht im Browser, ohne Server: Werk, Haus mit Ort und
// Koordinaten (auch so, dass Apple Kalender eine Karte zeigt), Beginn, Ende
// und der Link auf die Seite des Hauses. Nennt das Haus die Besetzung
// (daten/besetzung, seit 27.11.2026), steht sie in der Beschreibung. Ohne
// bekannte Uhrzeit wird es ein ganztägiger Eintrag; ohne bekanntes Ende
// ein dreistündiger, und die Beschreibung sagt das.

// Alle Häuser im Katalog liegen in derselben Zeitzone, mit denselben
// Umstellungstagen. Die Kennung richtet sich trotzdem nach dem Land, damit
// ein Kalender in Wien nicht "Berlin" anzeigt.
const ZONE = { 'Österreich': 'Europe/Vienna', 'Schweiz': 'Europe/Zurich' };
const zoneFuer = haus => ZONE[haus?.state] || 'Europe/Berlin';

const GESCHAETZT_STUNDEN = 3;

const zwei = n => String(n).padStart(2, '0');

/**
 * Wert eines Parameters (nicht eines Feldes): immer in Anführungszeichen.
 * Ohne sie liest Apple Kommas als Trennzeichen einer Liste – aus
 * "Oper Leipzig, Leipzig, Deutschland" wurde "Oper Leipzig", und der Ort
 * blieb ohne Karte. Anführungszeichen selbst sind in Parametern gar nicht
 * erlaubt, auch nicht maskiert.
 */
function parameter(text) {
    return `"${String(text ?? '').replace(/"/g, "'").replace(/\r?\n/g, ' ')}"`;
}

const landFuer = haus => (haus?.state === 'Österreich' || haus?.state === 'Schweiz') ? haus.state : 'Deutschland';

/**
 * Steht die Stadt schon im Namen des Hauses? "Oper Leipzig" nennt Leipzig,
 * "Oper Frankfurt" Frankfurt am Main, "Theater Krefeld und Mönchengladbach"
 * beide Städte. "Wiener Staatsoper" nennt Wien nicht – dort ist es ein
 * Adjektiv, und "Wiener Staatsoper, Wien" liest sich nicht doppelt.
 */
function stadtImNamen(haus) {
    if (!haus.city || !haus.name) return false;
    const alsWort = wort => new RegExp(`(^|[^\\p{L}])${wort.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(haus.name);
    return haus.city.split(/\s*\/\s*/).every(teil => {
        const kern = teil.replace(/\s*\(.*\)$/, '').replace(/\s+(am|an der|im|in der|bei|ob der)\s.*$/i, '');
        return alsWort(teil) || alsWort(kern);
    });
}

/**
 * "Semperoper, Dresden, Deutschland", aber "Oper Leipzig, Deutschland" –
 * derselbe Text in LOCATION und X-TITLE.
 */
const ortText = haus => [haus.name, stadtImNamen(haus) ? null : haus.city, landFuer(haus)].filter(Boolean).join(', ');

/**
 * Der Ort, wie Apple Kalender ihn braucht, um eine Karte, die Wegzeit und
 * "Route" anzuzeigen. GEO allein liest er nicht, und LOCATION ist für ihn
 * nur Text.
 *
 * Apple übernimmt den Ort nur, wenn X-TITLE genau dem Text in LOCATION
 * entspricht. Eine Straßenadresse führt der Katalog nicht; dann gehört auch
 * kein X-ADDRESS hinein – mit einer bloßen Stadt darin zeigte Apple keine
 * Karte. Die Koordinaten reichen: die Karte zeigt den Punkt, die Navigation
 * führt hin.
 *
 * Ausprobiert am 27.9.2026 in Apple Kalender auf dem Mac, vier Fassungen
 * nebeneinander: mit Karte kamen nur Apples eigenes Exportformat (mit
 * Straße) und genau diese hier – Titel in Anführungszeichen, Radius 70,
 * X-APPLE-REFERENCEFRAME=1.
 */
function appleOrt(haus) {
    if (!Number.isFinite(haus.lat) || !Number.isFinite(haus.lon)) return [];
    return [`X-APPLE-STRUCTURED-LOCATION;VALUE=URI;X-APPLE-RADIUS=70;X-APPLE-REFERENCEFRAME=1;X-TITLE=${parameter(ortText(haus))}:geo:${haus.lat},${haus.lon}`];
}

/** Text für ein Feld: Backslash, Semikolon, Komma und Zeilenumbruch maskiert. */
function feld(text) {
    return String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/**
 * Zeilen dürfen höchstens 75 Byte lang sein; länger wird gefaltet (CRLF und
 * ein Leerzeichen). Gezählt wird in UTF-8, und ein Zeichen wird nie geteilt.
 */
function falten(zeile) {
    const kodierer = new TextEncoder();
    const teile = [];
    let aktuell = '';
    let bytes = 0;
    for (const zeichen of zeile) {
        const laenge = kodierer.encode(zeichen).length;
        const grenze = teile.length ? 74 : 75;   // Folgezeilen beginnen mit einem Leerzeichen
        if (bytes + laenge > grenze) {
            teile.push(aktuell);
            aktuell = '';
            bytes = 0;
        }
        aktuell += zeichen;
        bytes += laenge;
    }
    teile.push(aktuell);
    return teile.join('\r\n ');
}

/** "2026-12-05" und "19:30" → "20261205T193000"; Stunden über 24 gehen in den nächsten Tag. */
function ortszeit(datum, stunde, minute) {
    const [j, m, t] = datum.split('-').map(Number);
    const d = new Date(Date.UTC(j, m - 1, t, stunde, minute));
    return `${d.getUTCFullYear()}${zwei(d.getUTCMonth() + 1)}${zwei(d.getUTCDate())}T${zwei(d.getUTCHours())}${zwei(d.getUTCMinutes())}00`;
}

function tagDanach(datum) {
    const [j, m, t] = datum.split('-').map(Number);
    const d = new Date(Date.UTC(j, m - 1, t + 1));
    return `${d.getUTCFullYear()}${zwei(d.getUTCMonth() + 1)}${zwei(d.getUTCDate())}`;
}

function utcStempel(jetzt) {
    return jetzt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function zeitzone(tzid) {
    return [
        'BEGIN:VTIMEZONE', `TZID:${tzid}`,
        'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST',
        'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
        'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET',
        'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
        'END:VTIMEZONE',
    ];
}

/**
 * @param {object} o
 * @param {{id: string, title: string, composer?: string}} o.werk
 * @param {{id: string, name: string, city?: string, state?: string, lat?: number, lon?: number}} o.haus
 * @param {string} o.datum   "2026-12-05"
 * @param {string} [o.zeit]  "19:30" oder "19:30-22:30"
 * @param {string} [o.url]   Seite des Hauses zu diesem Werk
 * @param {object} [o.besetzung]  der Abend aus daten/besetzung/<haus>.json:
 *                                { dirigent, regie, besetzung: [{ rolle, name }] }
 * @returns {string} Inhalt der .ics-Datei, Zeilenenden CRLF
 */
export function kalenderEintrag(o) {
    return kalender([ereignis(o)]);
}

/**
 * Mehrere Abende in einer Datei – etwa alle kommenden einer Liste
 * (src/listenKalender.js). Kalender bieten dann "Alle hinzufügen" an. Jeder
 * Abend trägt dieselbe UID wie seine einzelne Datei: wer beides importiert,
 * hat ihn trotzdem nur einmal im Kalender.
 *
 * @param {object[]} termine  je wie bei kalenderEintrag
 * @param {object} [o]
 * @param {string} [o.name]   Name des Kalenders (X-WR-CALNAME)
 */
export function kalenderSammlung(termine, { name = '', jetzt = new Date() } = {}) {
    return kalender(termine.map(t => ereignis({ jetzt, ...t })), { name });
}

function kalender(ereignisse, { name = '' } = {}) {
    const zonen = [...new Set(ereignisse.map(e => e.tzid).filter(Boolean))];
    const zeilen = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//OpernLog//Spielplan//DE',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        ...(name ? [`X-WR-CALNAME:${feld(name)}`] : []),
        ...zonen.flatMap(zeitzone),
        ...ereignisse.flatMap(e => e.zeilen),
        'END:VCALENDAR',
    ];
    return zeilen.map(falten).join('\r\n') + '\r\n';
}

/** Ein Abend als VEVENT; tzid nur, wenn er eine Uhrzeit hat (sonst ganztägig). */
function ereignis({ werk, haus, datum, zeit = null, url = '', besetzung = null, jetzt = new Date() }) {
    const tzid = zoneFuer(haus);
    const hinweise = [];
    let zeitZeilen;
    const m = /^(\d{2}):(\d{2})(?:-(\d{2}):(\d{2}))?$/.exec(zeit || '');
    if (m) {
        const [bh, bm] = [Number(m[1]), Number(m[2])];
        let ende;
        if (m[3]) {
            let [eh, em] = [Number(m[3]), Number(m[4])];
            // Ende nach Mitternacht: am nächsten Tag
            if (eh * 60 + em <= bh * 60 + bm) eh += 24;
            ende = ortszeit(datum, eh, em);
        } else {
            ende = ortszeit(datum, bh + GESCHAETZT_STUNDEN, bm);
            hinweise.push(`Das Ende ist geschätzt (${GESCHAETZT_STUNDEN} Stunden).`);
        }
        zeitZeilen = [`DTSTART;TZID=${tzid}:${ortszeit(datum, bh, bm)}`, `DTEND;TZID=${tzid}:${ende}`];
    } else {
        zeitZeilen = [`DTSTART;VALUE=DATE:${datum.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${tagDanach(datum)}`];
        hinweise.push('Die Uhrzeit steht auf der Seite des Hauses.');
    }

    const beschreibung = [
        werk.composer ? `${werk.composer}: ${werk.title}` : werk.title,
        ...besetzungZeilen(besetzung),
        url ? `Termine und Karten: ${url}` : '',
        ...hinweise,
        'Aus OpernLog – maßgeblich ist die Seite des Hauses.',
    ].filter(Boolean).join('\n');

    return {
        tzid: m ? tzid : null,
        zeilen: [
            'BEGIN:VEVENT',
            `UID:${werk.id}-${haus.id}-${datum}@opernlog.vercel.app`,
            `DTSTAMP:${utcStempel(jetzt)}`,
            ...zeitZeilen,
            `SUMMARY:${feld(`${werk.title} – ${haus.name}`)}`,
            `LOCATION:${feld(ortText(haus))}`,
            ...(Number.isFinite(haus.lat) && Number.isFinite(haus.lon) ? [`GEO:${haus.lat};${haus.lon}`] : []),
            ...appleOrt(haus),
            ...(url ? [`URL:${url}`] : []),
            `DESCRIPTION:${feld(beschreibung)}`,
            'END:VEVENT',
        ],
    };
}

/**
 * Dirigat, Regie und Rollen eines Abends als Zeilen der Beschreibung – leer,
 * wenn das Haus nichts nennt. Eine Rolle mit mehreren Namen steht einmal.
 */
export function besetzungZeilen(abend) {
    if (!abend) return [];
    const rollen = new Map();
    for (const b of Array.isArray(abend.besetzung) ? abend.besetzung : []) {
        if (!b?.name) continue;
        const rolle = String(b.rolle || '').trim() || 'Mit';
        rollen.set(rolle, [...(rollen.get(rolle) || []), String(b.name)]);
    }
    const zeilen = [
        abend.dirigent ? `Musikalische Leitung: ${abend.dirigent}` : '',
        abend.regie ? `Regie: ${abend.regie}` : '',
        ...[...rollen].map(([rolle, namen]) => `${rolle}: ${namen.join(', ')}`),
    ].filter(Boolean);
    return zeilen.length ? [...zeilen, 'Besetzung laut Haus, Änderungen vorbehalten.'] : [];
}

/** "tosca-semperoper-2026-12-05.ics" */
export function kalenderDateiname(werk, haus, datum) {
    return `${werk.id}-${haus.id}-${datum}.ics`;
}

/**
 * Gibt die Datei an den Browser.
 *
 * Chrome, Firefox und der Desktop laden sie herunter; ein Tipp darauf öffnet
 * den Kalender. Auf iPhone und iPad landet ein Download in "Dateien". Dort
 * geht der Browser deshalb zur selben Datei auf dem Server (kalender/,
 * erzeugt von tests/werkzeug/kalender-dateien.mjs): Safari erkennt
 * text/calendar und bietet "Hinzufügen" über der Seite an, die dabei stehen
 * bleibt. Bis 27.12.2026 ging dafür ein eigenes Fenster auf, und nach dem
 * Hinzufügen stand man vor einem leeren Tab.
 *
 * In der installierten App zeigt iOS den Termin gar nicht an, weder aus einer
 * im Browser erzeugten Datei (blob:) noch aus der vom Server. Dort geht die
 * Adresse deshalb an das echte Safari (x-safari-https:, ab iOS 17), das dann
 * nachfragt und den Termin übernimmt.
 */
export function kalenderHerunterladen(text, dateiname, umgebung = globalThis, { aufDemServer = `/kalender/${encodeURIComponent(dateiname)}` } = {}) {
    // aufDemServer: wo dieselbe Datei auf dem Server liegt; null, wenn
    // nirgends – dann bleibt auch iPhone und iPad nur der Download.
    if (aufDemServer && istAppleMobil(umgebung)) {
        const datei = new URL(aufDemServer, umgebung.location.href).href;
        // Ohne Netz käme statt des Termins eine Fehlerseite. Die gehört in ein
        // eigenes Fenster, nicht an die Stelle der App.
        if (!istInstalliert(umgebung) && umgebung.navigator?.onLine === false) umgebung.open(datei, '_blank');
        else umgebung.location.href = istInstalliert(umgebung) ? `x-safari-${datei}` : datei;
        return;
    }
    const adresse = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = adresse;
    a.download = dateiname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(adresse), 60000);
}

// iPadOS gibt sich als Mac aus; verraten wird es durch den Touchscreen.
function istAppleMobil(umgebung) {
    const nav = umgebung.navigator || {};
    return /iPhone|iPad|iPod/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

// Vom Home-Bildschirm gestartet, wie in installHinweis.js und push.js.
function istInstalliert(umgebung) {
    return umgebung.navigator?.standalone === true
        || !!umgebung.matchMedia?.('(display-mode: standalone)')?.matches;
}
