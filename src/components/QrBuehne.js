// Der Einladungs-Code als Bühnenbild (seit 22.12.2026, Jonas).
//
// Roter Vorhang, heller Prospekt, Dirigent und Publikum, am Rechner auch die
// Logen – gezeichnet als SVG
// in genau der Größe des Fensters, damit der Code auf jedem Gerät so groß wie
// möglich bleibt. Reine Rechnung ohne DOM, wie qrcode.js.
//
// Was den Code lesbar hält, und deshalb nicht der Zierde geopfert wird:
// - Fehlerkorrektur H, weil die Masken in der Mitte Felder verdecken.
// - Um den Code bleiben mindestens drei Felder hell.
// - Die Felder sind dunkles Weinrot auf Creme, nie Gold.
// tests/browser/qrcode.test.js liest ihn in mehreren Fenstergrößen zurück.

import { qrRaster } from '../qrcode.js';

const f = (n) => Math.round(n * 10) / 10;
const grenze = (n, min, max) => Math.max(min, Math.min(max, n));

/** Samt: 0 = tiefe Falte, 1 = Licht. */
const SAMT = [[0, [26, 3, 9]], [.35, [84, 12, 26]], [.7, [150, 27, 45]], [1, [206, 62, 76]]];
function samt(h) {
    const t = grenze(h, 0, 1);
    const i = Math.max(0, SAMT.findIndex(([s]) => s >= t) - 1);
    const [a, von] = SAMT[i], [b, bis] = SAMT[i + 1];
    return `rgb(${von.map((v, k) => Math.round(v + (bis[k] - v) * (t - a) / (b - a))).join(',')})`;
}
const falte = (phase, staerke) => .1 + .62 * Math.pow(.5 + .5 * Math.cos(2 * Math.PI * phase), staerke);
const vieleck = (punkte, farbe) => `<polygon points="${punkte.map(p => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="${farbe}"/>`;

/** Die Felder als senkrechte Striche, wie Vorhangfalten; Augen und Masken extra. */
function code(raster, x0, y0, m) {
    const n = raster.length, mitte = (n - 1) / 2;
    const auge = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    const an = (x, y) => raster[y]?.[x] && !auge(x, y) && Math.hypot(x - mitte, y - mitte) >= 4.15;
    let aus = '';
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
        if (!an(x, y) || an(x, y - 1)) continue;
        let ende = y;
        while (an(x, ende + 1)) ende++;
        aus += `<rect x="${f(x0 + (x + .06) * m)}" y="${f(y0 + (y + .03) * m)}" width="${f(m * .88)}" height="${f((ende - y + .94) * m)}" rx="${f(m * .44)}"/>`;
    }
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
        const X = x0 + x * m, Y = y0 + y * m;
        aus += `<rect x="${f(X + m / 2)}" y="${f(Y + m / 2)}" width="${f(6 * m)}" height="${f(6 * m)}" rx="${f(1.6 * m)}" fill="none" stroke="url(#qb-code)" stroke-width="${f(m)}"/>`
            + `<rect x="${f(X + 2 * m)}" y="${f(Y + 2 * m)}" width="${f(3 * m)}" height="${f(3 * m)}" rx="${f(.9 * m)}"/>`;
    }
    const c = n * m / 2;
    return `<g fill="url(#qb-code)">${aus}</g>
      <g transform="translate(${f(x0 + c)} ${f(y0 + c)}) scale(${f(m * 10) / 100})"><circle r="38" fill="url(#qb-gold)"/><circle r="35" fill="#6a1323"/>
      <g fill="#26060f" stroke="#f0d074" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" transform="scale(1.18) translate(-34 -33)">
        <path d="M32 26C32 16 54 16 54 26C54 37 49 44 43 44C37 44 32 37 32 26Z"/><path fill="none" d="M40 27Q42.5 29.8 45 27M47.5 27Q50 29.8 52.5 27M41 38Q46 33.5 51 38"/>
        <path d="M14 30C14 19 38 19 38 30C38 42 33 50 26 50C19 50 14 42 14 30Z"/><path fill="none" d="M19.5 30.5Q22 27.3 24.5 30.5M27.5 30.5Q30 27.3 32.5 30.5M19.5 38Q26 44.5 32.5 38"/></g></g>`;
}

function quaste(x, y, s) {
    let fransen = '';
    for (let i = -4; i <= 4; i++) fransen += `<path d="M${i * 1.6} 10L${i * 2.6} 40" stroke="${i % 2 ? '#8a6620' : '#e9c869'}" stroke-width="3"/>`;
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * 10) / 10})">${fransen}<circle r="8" fill="url(#qb-gold)" stroke="#6d4f17"/><rect x="-8" y="7" width="16" height="6" rx="3" fill="#f0d385" stroke="#6d4f17"/></g>`;
}

/** Seitlicher Vorhang: neben dem Code schmal, oben und am Boden breiter. */
function vorhang(w, seite, { oben, schmal, breit, fuss, band, boden }) {
    const weite = (y) => y < band
        ? schmal + (breit - schmal) * Math.pow(1 - Math.max(0, y - oben) / (band - oben), 5)
        : schmal + (fuss - schmal) * Math.sin(Math.min(1, (y - band) / (boden - band) * 1.1) * Math.PI / 2);
    const X = (x) => (seite < 0 ? x : w - x);
    const linie = (u) => { const p = []; for (let y = oben; y < boden + 12; y += 12) p.push([X(weite(Math.min(y, boden)) * u), Math.min(y, boden)]); return p; };
    const rand = linie(0).reverse();
    let aus = `<polyline points="${linie(1).map(p => p.map(f).join(',')).join(' ')}" fill="none" stroke="#5a2408" stroke-width="7" opacity=".16"/>`;
    // Vom breitesten zum schmalsten übereinander: so gibt es keine Nähte.
    const falten = Math.max(4, Math.round(schmal / 26)), streifen = falten * 7;
    for (let i = streifen; i > 0; i--) aus += vieleck([...linie(i / streifen), ...rand], samt(falte(i / streifen * falten + .1, 1.5) + .14 * i / streifen));
    const b = weite(band) + 2;
    return aus + `<path d="M${f(X(-2))} ${f(band - 9)}Q${f(X(b * .6))} ${f(band + 5)} ${f(X(b))} ${f(band - 5)}V${f(band + 6)}Q${f(X(b * .6))} ${f(band + 16)} ${f(X(-2))} ${f(band + 3)}Z" fill="url(#qb-gold)" stroke="#6d4f17"/>`
        + quaste(X(b * .6), band + 13, .62);
}

/** Die Bögen oben, mit Goldborte und Fransen. */
function schabracke(w, hoehe) {
    const n = w < 480 ? 3 : 5, stueck = (w + 24) / n, knoten = hoehe * .34, tiefe = hoehe * .62;
    let boegen = '', quasten = '';
    for (let k = 0; k < n; k++) {
        const x0 = -12 + k * stueck;
        const kurve = (v) => Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [x0 + stueck * t, knoten * v - 8 * (1 - v) + tiefe * v * Math.pow(4 * t * (1 - t), .82)]; });
        const deckel = [[x0 + stueck, -20], [x0, -20]];
        for (let i = 26; i > 0; i--) boegen += vieleck([...kurve(i / 26), ...deckel], samt(falte(i / 26 * 4.2, 1.4) + .1 * i / 26));
        const saum = kurve(1).map(p => p.map(f).join(',')).join(' ');
        boegen += `<polyline points="${saum}" fill="none" stroke="#c39a45" stroke-width="11" stroke-dasharray="1.7 1.1" transform="translate(0 7)"/>`
            + `<polyline points="${saum}" fill="none" stroke="#7d5c1d" stroke-width="6"/><polyline points="${saum}" fill="none" stroke="#f0d385" stroke-width="3.4"/>`;
        if (k) quasten += quaste(x0, knoten + 2, .95);
    }
    return boegen + quasten;
}

const FRISUREN = ['', '<circle cy="-37" r="13"/>', '<path d="M-28-4C-32 18-30 28-24 30H24C30 28 32 18 28-4Z"/>', '',
    [[-20, -14], [-8, -26], [8, -27], [21, -14], [-25, 2], [25, 2], [-22, 15], [22, 15]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12"/>`).join(''),
    '<path d="M-26-4C-31 30-28 48-22 54H22C28 48 31 30 26-4Z"/>', '<path d="M10-26C22-50 38-58 50-56C46-42 32-28 14-20Z"/><circle cy="-31" r="9"/>'];
const mitLicht = (form, dunkel, licht) => `<g fill="${licht}" stroke="${licht}" transform="translate(0 -3)">${form}</g><g fill="${dunkel}" stroke="${dunkel}">${form}</g>`;

function publikum(w, y, s, abstand, versatz, dunkel, licht, frei = 0) {
    let aus = '';
    for (let x = versatz, i = 0; x < w + abstand / 2; x += abstand, i++) {
        if (Math.abs(x - w / 2) < frei) continue;
        const form = `<g stroke="none"><path d="M-62 130C-62 62-40 50-15 44L-13 24H13L15 44C40 50 62 62 62 130Z"/><ellipse rx="23.5" ry="29"/>${FRISUREN[(i * 3 + Math.round(versatz)) % FRISUREN.length]}</g>`;
        aus += `<g transform="translate(${f(x)} ${f(y + 5 * Math.sin(i * 2.4))}) scale(${s})">${mitLicht(form, dunkel, licht)}</g>`;
    }
    return aus;
}

function dirigent(x, y, s, podest) {
    const form = `<path stroke="none" d="M-27 24C-22 14-12 10-8 7V-4H8V7C12 10 22 14 27 24C33 44 26 58 27 74L33 128H-33L-27 74C-26 58-33 44-27 24Z"/><ellipse stroke="none" cy="-17" rx="14.5" ry="18"/>`
        + `<path fill="none" stroke-width="14.5" stroke-linecap="round" stroke-linejoin="round" d="M-20 23C-36 24-50 16-56 4L-74-30M20 23C38 26 54 20 62 8L82-16"/>`;
    return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * 100) / 100})">${podest ? '<rect x="-74" y="122" width="148" height="90" rx="4" fill="#2a0a12" stroke="#c39a45" stroke-width="3"/>' : ''}${mitLicht(form, '#1b060c', '#e0a052')}`
        + `<path d="M-11 3Q0 9 11 3" fill="none" stroke="#f6e3c0" stroke-width="3"/><path d="M82-17L122-52" stroke="#fff3cf" stroke-width="3" stroke-linecap="round"/></g>`;
}

/** Eine Loge: Bogen mit Vorhang, zwei Gäste, davor die Brüstung. */
function loge(b, h, nr) {
    const r = b * .42, bogen = `M${f(-r)} ${f(h * .7)}V${f(h * .3)}Q${f(-r)} ${f(h * .07)} 0 ${f(h * .07)}T${f(r)} ${f(h * .3)}V${f(h * .7)}Z`;
    const gast = (x, k, i) => `<g transform="translate(${f(x)} ${f(h * (.46 - k * .03))}) scale(${f(Math.min(b, h * 1.15) / 400 * k * 1000) / 1000})">${mitLicht(`<g stroke="none"><path d="M-62 130C-62 62-40 50-15 44L-13 24H13L15 44C40 50 62 62 62 130Z"/><ellipse rx="23.5" ry="29"/>${FRISUREN[i]}</g>`, '#1c060c', '#b9803f')}</g>`;
    const stoff = (d) => `<path d="M${f(d * r)} ${f(h * .7)}V${f(h * .1)}Q${f(d * r * .2)} ${f(h * .14)} ${f(d * r * .5)} ${f(h * .3)}Q${f(d * r * .9)} ${f(h * .42)} ${f(d * r * .78)} ${f(h * .7)}Z" fill="${samt(.62)}"/><path d="M${f(d * r * .9)} ${f(h * .7)}V${f(h * .24)}" stroke="${samt(.25)}" stroke-width="${f(b * .025)}"/>`;
    const gaeste = nr ? gast(-b * .15, 1.08, 0) + gast(b * .13, .98, 6) : gast(-b * .13, .98, 1) + gast(b * .15, 1.06, 4);
    return `<clipPath id="qb-bogen-${nr}"><path d="${bogen}"/></clipPath><path d="${bogen}" fill="url(#qb-loge)"/><g clip-path="url(#qb-bogen-${nr})">${gaeste}${stoff(-1)}${stoff(1)}</g>
      <path d="${bogen}" fill="none" stroke="#5f4413" stroke-width="7"/><path d="${bogen}" fill="none" stroke="url(#qb-gold)" stroke-width="4.5"/>
      <rect x="${f(-b / 2)}" y="${f(h * .68)}" width="${f(b)}" height="${f(h * .3)}" fill="url(#qb-rot)"/>
      ${[-.3, 0, .3].map(x => `<rect x="${f(b * (x - .12))}" y="${f(h * .755)}" width="${f(b * .24)}" height="${f(h * .14)}" rx="4" fill="none" stroke="#c39a45" stroke-width="1.6"/><circle cx="${f(b * x)}" cy="${f(h * .825)}" r="${f(Math.min(b, h) * .022)}" fill="url(#qb-gold)"/>`).join('')}
      <rect x="${f(-b / 2)}" y="${f(h * .665)}" width="${f(b)}" height="8" fill="url(#qb-gold)" stroke="#5f4413" stroke-width=".8"/><rect x="${f(-b / 2)}" y="${f(h * .96)}" width="${f(b)}" height="6" fill="url(#qb-gold)" stroke="#5f4413" stroke-width=".8"/>`;
}

const perlen = (d, abstand) => [['#6b4c15', 11], ['#f3d98f', 8]].map(([farbe, dicke]) => `<path d="${d}" stroke="${farbe}" stroke-width="${dicke}" stroke-linecap="round" stroke-dasharray="0 ${abstand}"/>`).join('');

/** Im Querformat: Säulen, Gebälk und die Logen links und rechts der Bühne. */
function seitenwaende(w, h, { rand, kopf, unten, saeule }) {
    const wand = rand - saeule;
    const spalten = wand < 84 ? 0 : Math.max(1, Math.round(wand / 190));
    const raenge = unten - kopf < 420 ? 2 : 3;
    const b = wand / (spalten || 1), hoch = (unten - kopf) / raenge;
    let logen = '', saeulen = '';
    for (let s = 0; s < spalten; s++) for (let r = 0; r < raenge; r++) for (const x of [(s + .5) * b, w - (s + .5) * b]) {
        logen += `<use href="#qb-loge-${(s + r + (x > w / 2 ? 1 : 0)) % 2}" x="${f(x)}" y="${f(kopf + r * hoch)}"/>`;
    }
    for (const x of [rand - saeule / 2, w - rand + saeule / 2]) {
        const l = x - saeule / 2;
        saeulen += `<rect x="${f(l)}" width="${saeule}" height="${f(unten)}" fill="url(#qb-saeule)" stroke="#5f4413"/><rect x="${f(l + 11)}" width="${saeule - 22}" height="${f(unten)}" fill="url(#qb-rot)" stroke="#6b4c15" stroke-width="2"/>`
            + perlen(`M${f(x)} ${kopf + 34}V${f(unten - 44)}`, 21)
            + `<rect x="${f(l - 7)}" y="${kopf}" width="${saeule + 14}" height="16" rx="4" fill="url(#qb-gold)" stroke="#5f4413"/><rect x="${f(l - 9)}" y="${f(unten - 34)}" width="${saeule + 18}" height="58" rx="3" fill="url(#qb-gold)" stroke="#5f4413"/><rect x="${f(l)}" y="${f(unten - 24)}" width="${saeule}" height="38" rx="2" fill="url(#qb-rot)" stroke="#6b4c15" stroke-width="2"/>`;
    }
    return `<defs>${[0, 1].map(nr => `<g id="qb-loge-${nr}">${loge(b, hoch, nr)}</g>`).join('')}</defs>
      ${[0, w - rand].map(x => `<rect x="${f(x)}" width="${f(rand)}" height="${f(unten + 24)}" fill="url(#qb-wand)"/>`).join('')}${logen}${saeulen}
      <rect width="${w}" height="${kopf}" fill="url(#qb-gold)" stroke="#5f4413"/><rect y="6" width="${w}" height="${kopf - 12}" fill="#6a1323"/>${perlen(`M${f(w / 2 % 21)} ${kopf / 2}H${w}`, 21)}`;
}

/**
 * Das ganze Bühnenbild mit dem Code.
 *
 * Hochkant füllt die Bühne das Fenster. Ist es breiter als hoch, bleibt die
 * Bühne etwa quadratisch, und links und rechts sitzt das Publikum in Logen.
 *
 * @param {string} text          was im Code steht
 * @param {object} o
 * @param {number} o.breite      Fenstergröße in CSS-Pixeln
 * @param {number} o.hoehe
 * @param {string} [o.titel]     Beschreibung für Vorleseprogramme
 */
export function qrBuehne(text, { breite: w, hoehe: h, titel = '' }) {
    const raster = qrRaster(text, 'H');
    const niedrig = h < 520;                       // Handy quer: nur Vorhang und Code
    const saeule = niedrig ? 30 : 42;
    const quer = w > h * 1.08 + 2 * saeule;
    const b = quer ? Math.round(h * 1.08) : w;     // Breite der Bühnenöffnung
    const rand = (w - b) / 2;
    const kopf = quer ? (niedrig ? 22 : 26) : 0;   // Gebälk über der Bühne

    const q = Math.min(b * .74, h * (niedrig ? .68 : quer ? .48 : .47));
    const m = q / raster.length;
    const x0 = (b - q) / 2;

    const oben = niedrig ? h * .1 : grenze(h * (quer ? .12 : .135), 70, 130);
    const rest = h - (kopf + oben + q + 9 * m) - (niedrig ? 0 : quer ? 190 : 250);
    const y0 = kopf + oben + (niedrig && quer ? 3.2 : 4.2) * m + Math.max(0, rest) * .4;
    const boden = y0 + q + (niedrig && quer ? 3.2 : 4.2) * m;
    const rampe = niedrig ? h + 20 : boden + grenze(h * (quer ? .05 : .06), 30, 60);
    const seitlich = Math.max(10, x0 - (quer ? 4.2 : 3.2) * m);
    const s = quer ? grenze((h - rampe) / 190, .5, 1) : grenze(b / 620, .62, .9);
    const knapp = h - rampe < 190;

    let dielen = '', lampen = '';
    for (let i = -9; i <= 9; i++) dielen += `<path d="M${f(b / 2 + i * b / 15)} ${f(boden)}L${f(b / 2 + i * b / 10)} ${f(rampe)}"/>`;
    const lampenZahl = Math.floor(b / 46);
    for (let i = 0; i < lampenZahl; i++) {
        const x = (i + .5) * b / lampenZahl;
        lampen += `<circle cx="${f(x)}" cy="${f(rampe - 6)}" r="26" fill="url(#qb-lampe)"/><path d="M${f(x - 9)} ${f(rampe)}A9 10 0 0 1 ${f(x + 9)} ${f(rampe)}Z" fill="url(#qb-gold)" stroke="#5f4413"/>`;
    }
    const rampenband = niedrig ? '' : `${lampen}<rect y="${f(rampe)}" width="${b}" height="5" fill="url(#qb-gold)"/><rect y="${f(rampe + 5)}" width="${b}" height="15" fill="#6a1323"/><rect y="${f(rampe + 20)}" width="${b}" height="3" fill="url(#qb-gold)"/>`;
    // Das Publikum sitzt über die ganze Breite, von der Mitte aus gezählt.
    // Im Querformat bleibt die Mitte frei: dort steht der Schriftzug.
    const reihe = (abstand, versatz) => (w / 2 + versatz) % abstand - abstand * .5;
    const saal = niedrig ? '' : `<rect y="${f(rampe + 23)}" width="${w}" height="${f(Math.max(0, h - rampe - 22))}" fill="url(#qb-saal)"/>
      ${dirigent(w / 2, rampe - 12 * s, s * .82, !quer)}
      ${publikum(w, rampe + 78 * s, f(s * 6) / 10, 78 * s, reihe(78 * s, 0), '#2b0a12', '#c78a45', quer ? 118 : 34 * s)}${knapp ? '' : publikum(w, rampe + 124 * s, f(s * 8) / 10, 104 * s, reihe(104 * s, 30 * s), '#1c060c', '#8d5a30')}
      <rect y="${f(rampe + (quer ? 78 * s : knapp ? 34 : 60))}" width="${w}" height="${f(h - rampe)}" fill="url(#qb-unten)"/>`;
    const t = titel ? `<title>${titel.replace(/[<&>"]/g, c => `&#${c.charCodeAt(0)};`)}</title>` : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">${t}<defs>
      <linearGradient id="qb-gold" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#fbe9ae"/><stop offset=".4" stop-color="#dcb657"/><stop offset=".7" stop-color="#a97b28"/><stop offset="1" stop-color="#e8c970"/></linearGradient>
      <linearGradient id="qb-saeule"><stop stop-color="#a97b28"/><stop offset=".12" stop-color="#fbe9ae"/><stop offset=".25" stop-color="#c0923a"/><stop offset=".75" stop-color="#dcb657"/><stop offset=".9" stop-color="#fbe9ae"/><stop offset="1" stop-color="#8f6720"/></linearGradient>
      <linearGradient id="qb-rot" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7d1828"/><stop offset="1" stop-color="#4a0c18"/></linearGradient>
      <linearGradient id="qb-wand" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2a0810"/><stop offset="1" stop-color="#4a0d19"/></linearGradient>
      <radialGradient id="qb-loge" cx=".5" cy=".55" r=".7"><stop stop-color="#a8622c"/><stop offset=".5" stop-color="#5c2416"/><stop offset="1" stop-color="#1c060c"/></radialGradient>
      <linearGradient id="qb-code" gradientUnits="userSpaceOnUse" x1="${f(x0)}" y1="${f(y0)}" x2="${f(x0 + q * .35)}" y2="${f(y0 + q)}"><stop stop-color="#7d1626"/><stop offset=".55" stop-color="#560e1b"/><stop offset="1" stop-color="#2f0710"/></linearGradient>
      <radialGradient id="qb-licht" gradientUnits="userSpaceOnUse" cx="${f(b / 2)}" cy="${f(y0 + q / 2)}" r="${f(q * 1.1)}"><stop stop-color="#fffefa"/><stop offset=".62" stop-color="#fff6e0"/><stop offset="1" stop-color="#efc88a"/></radialGradient>
      <linearGradient id="qb-boden" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c98d52"/><stop offset="1" stop-color="#7d4523"/></linearGradient>
      <linearGradient id="qb-saal" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4a0d19"/><stop offset="1" stop-color="#1a050a"/></linearGradient>
      <linearGradient id="qb-unten" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#150409" stop-opacity="0"/><stop offset=".4" stop-color="#150409"/><stop offset="1" stop-color="#0f0306"/></linearGradient>
      <radialGradient id="qb-lampe"><stop stop-color="#fff4c8" stop-opacity=".95"/><stop offset=".4" stop-color="#ffd98a" stop-opacity=".4"/><stop offset="1" stop-color="#ffc65c" stop-opacity="0"/></radialGradient>
    </defs>
    <g transform="translate(${f(rand)} 0)">
    <rect width="${b}" height="${h}" fill="url(#qb-licht)"/>
    <rect y="${f(boden)}" width="${b}" height="${f(Math.max(0, rampe - boden))}" fill="url(#qb-boden)"/><g stroke="#3a1a0d" opacity=".5">${dielen}</g>
    ${code(raster, x0, y0, m)}
    ${[-1, 1].map(seite => vorhang(b, seite, { oben: kopf, schmal: seitlich, breit: seitlich + b * (quer ? .12 : .2), fuss: quer ? seitlich + b * .07 : (seitlich + b * .2) * .62, band: y0 + q * .92, boden: Math.min(h, rampe - 2) })).join('')}
    <g transform="translate(0 ${kopf})">${schabracke(b, oben)}</g>${rampenband}</g>
    ${quer ? seitenwaende(w, h, { rand, kopf, unten: niedrig ? h : rampe, saeule }) : ''}${saal}</svg>`;
}
