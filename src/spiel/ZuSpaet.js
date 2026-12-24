// „Zu spät!“ – ein verstecktes Laufspiel, wie das Dino-Spiel in Chrome (Jonas,
// 24.12.2026). Zwei Wege hinein, beide nirgends erklärt: ohne Netz ein Tipp auf
// "Dafür fehlt gerade das Netz" (main.js), sonst fünfmal auf die
// Versionsnummer unten in den Einstellungen (pages/Einstellungen.js).
//
// Hier stehen Bild, Bedienung und Texte; die Regeln in zuSpaetLogik.js, der Ton
// in zuSpaetTon.js, der Stil in zuSpaetStil.js. Alle vier lädt die App erst,
// wenn jemand das Spiel findet. Gemalt wird auf eine Zeichenfläche, ohne
// Bilddateien; das Foyer entsteht einmal und wird dann nur verschoben, damit es
// auch auf älteren Handys flüssig läuft. Der Rekord bleibt auf dem Gerät.
//
// Das Fenster ist ein .modal mit .modal__overlay. So schließt die
// Zurück-Geste es wie jedes andere Fenster (src/zurueckGeste.js).

import { neuesSpiel, schritt, springen, loslassen, meter, laeuferX } from './zuSpaetLogik.js';
import { zuSpaetTon } from './zuSpaetTon.js';
import { STIL } from './zuSpaetStil.js';
import { icon } from '../components/Icon.js';

const REKORD = 'opernlog:zuSpaetRekord';
const FACH = 300, FAECHER = 4;                 // ein Wandfeld, danach wiederholt sich das Foyer
const F = {
    wand0: '#2a0a12', wand1: '#6b1526', wand2: '#97263a', gold: '#d8b45a', goldH: '#f6dd94', goldD: '#8c6a24',
    creme: '#f4e9d2', nacht0: '#0d1a3a', nacht1: '#3b5a94', schwarz: '#0f1319', rot: '#c4283f', haut: '#e9b793', gruen: '#1f8f6d', gruenD: '#12634b',
};
const GRUND = {
    opernglas: 'Über ein Opernglas gestolpert.',
    hefte: 'Das Programm war dicker als gedacht.',
    geige: 'Ein Geigenkasten. Ausgerechnet.',
    tisch: 'Der Sekt gehörte jemand anderem.',
    kordel: 'Die Kordel hing nicht zum Spaß da.',
    garderobe: 'In fremden Mänteln gelandet.',
    leuchter: 'Unter dem Kronleuchter springt man nicht.',
};
const GONG_TEXT = ['', 'Zweiter Gong', 'Dritter Gong'];

const TAU = Math.PI * 2;
const lies = () => { try { return Number(localStorage.getItem(REKORD)) || 0; } catch { return 0; } };
const merke = (m) => { try { localStorage.setItem(REKORD, String(m)); } catch { /* dann eben ohne Rekord */ } };

/* ── Pinsel ─────────────────────────────────────────────────────────── */

function weg(c, farbe, punkte) { c.fillStyle = farbe; c.beginPath(); punkte(c); c.fill(); }
function kasten(c, farbe, x, y, b, h, r = 0) { c.fillStyle = farbe; c.beginPath(); if (r) c.roundRect(x, y, b, h, r); else c.rect(x, y, b, h); c.fill(); }
function kreis(c, farbe, x, y, r) { c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function strich(c, farbe, dicke, ...p) { c.strokeStyle = farbe; c.lineWidth = dicke; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
function verlauf(c, x0, y0, x1, y1, ...stufen) { const g = c.createLinearGradient(x0, y0, x1, y1); stufen.forEach((f, i) => g.addColorStop(i / (stufen.length - 1), f)); return g; }
function schein(c, x, y, r, farbe, staerke) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${farbe},${staerke})`); g.addColorStop(1, `rgba(${farbe},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
const goldQuer = (c, x, b) => verlauf(c, x, 0, x + b, 0, F.goldD, F.goldH, F.gold, F.goldD);

/* ── Das Foyer (y nach oben negativ, Boden bei 0) ───────────────────── */

function bogen(c, x, b, unten, oben) { c.moveTo(x, unten); c.lineTo(x, oben + b / 2); c.arc(x + b / 2, oben + b / 2, b / 2, Math.PI, 0); c.lineTo(x + b, unten); c.closePath(); }

function fenster(c, x) {
    weg(c, goldQuer(c, x - 6, 132), k => bogen(k, x - 6, 132, -34, -236));
    c.save(); c.beginPath(); bogen(c, x, 120, -40, -230); c.clip();
    kasten(c, verlauf(c, 0, -230, 0, -40, F.nacht0, '#1f3667', F.nacht1), x, -230, 120, 190);
    for (let i = 0; i < 16; i++) kreis(c, 'rgba(255,255,255,.8)', x + (i * 47) % 120, -222 + (i * 31) % 105, i % 3 ? .8 : 1.3);
    schein(c, x + 84, -186, 40, '255,240,200', .5); kreis(c, '#fff3d0', x + 84, -186, 11); kreis(c, '#1d3261', x + 89, -189, 9.5);
    // Die Stadt draußen
    weg(c, '#14233f', k => { k.moveTo(x, -40); [[0, 78], [16, 78], [16, 92], [30, 92], [30, 70], [52, 70], [58, 104], [64, 70], [86, 70], [86, 86], [104, 86], [104, 74], [120, 74]].forEach(([a, h]) => k.lineTo(x + a, -h)); k.lineTo(x + 120, -40); });
    for (let i = 0; i < 9; i++) kasten(c, '#ffd98a', x + 6 + i * 13, -64 + (i % 3) * 7, 3, 4);
    c.restore();
    kasten(c, F.gold, x + 58.5, -230, 3, 190); kasten(c, F.gold, x, -150, 120, 3);
    // Vorhänge, von oben zur Seite gerafft
    for (const s of [0, 1]) {
        c.save(); c.translate(x + (s ? 120 : 0), 0); if (s) c.scale(-1, 1);
        weg(c, verlauf(c, 0, 0, 44, 0, '#7f1528', '#c93a50', '#8c1a2e'), k => { k.moveTo(-10, -240); k.quadraticCurveTo(52, -226, 40, -178); k.quadraticCurveTo(28, -128, 6, -112); k.quadraticCurveTo(18, -76, 12, -34); k.lineTo(-10, -34); k.closePath(); });
        strich(c, F.goldH, 3, -8, -112, 8, -112);
        c.restore();
    }
}

function plakat(c, x, titel, zeile, farben) {
    kasten(c, goldQuer(c, x, 108), x, -216, 108, 156, 3); kasten(c, farben[0], x + 6, -210, 96, 144);
    c.save(); c.beginPath(); c.rect(x + 6, -210, 96, 144); c.clip();
    if (titel === 'Tosca') {
        // Der Sprung von der Engelsburg
        kreis(c, '#f7c86a', x + 72, -168, 17);
        weg(c, farben[1], k => { k.moveTo(x + 6, -132); for (let i = 0; i < 4; i++) { k.lineTo(x + 6 + i * 13, -132); k.lineTo(x + 6 + i * 13, -140); k.lineTo(x + 13 + i * 13, -140); k.lineTo(x + 13 + i * 13, -132); } k.lineTo(x + 52, -66); k.lineTo(x + 6, -66); });
        weg(c, '#fff4df', k => { k.moveTo(x + 66, -140); k.quadraticCurveTo(x + 84, -128, x + 82, -106); k.lineTo(x + 58, -114); k.closePath(); }); kreis(c, '#fff4df', x + 64, -144, 4.5);
    } else {
        // Der Schwan und die Rose, sehr einfach
        c.strokeStyle = farben[1]; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 40, -122); c.bezierCurveTo(x + 16, -150, x + 58, -164, x + 44, -186); c.stroke();
        weg(c, farben[1], k => { k.moveTo(x + 34, -122); k.quadraticCurveTo(x + 74, -160, x + 96, -132); k.quadraticCurveTo(x + 84, -100, x + 48, -104); k.closePath(); }); strich(c, '#f09a3a', 4, x + 40, -188, x + 32, -184);
        strich(c, 'rgba(255,255,255,.35)', 2, x + 14, -96, x + 94, -96);
    }
    c.restore();
    c.textAlign = 'center'; c.fillStyle = farben[2]; c.font = "700 17px 'Playfair Display', Georgia, serif"; c.fillText(titel, x + 54, -80); c.font = "600 7.5px 'DM Sans', sans-serif"; c.fillText(zeile, x + 54, -70);
    schein(c, x + 54, -226, 60, '255,225,160', .35); kasten(c, F.gold, x + 34, -228, 40, 5, 2);
}

function uhr(c, x) {
    // Spiegel mit Konsole, darüber die Uhr: 19.29 Uhr
    weg(c, goldQuer(c, x, 104), k => bogen(k, x, 104, -58, -196)); c.save(); c.beginPath(); bogen(c, x + 7, 90, -64, -189); c.clip();
    kasten(c, verlauf(c, x, -190, x + 90, -64, '#8794ab', '#dfe4ea', '#8e8a9b', '#b9b3bd'), x, -196, 104, 140);
    weg(c, 'rgba(255,255,255,.4)', k => { k.moveTo(x + 20, -64); k.lineTo(x + 66, -196); k.lineTo(x + 84, -196); k.lineTo(x + 38, -64); }); c.restore();
    kasten(c, F.creme, x - 8, -58, 120, 7, 2); kasten(c, F.gold, x - 8, -51, 120, 3); for (const p of [4, 92]) strich(c, F.gold, 5, x + p, -48, x + p + (p > 50 ? 6 : -6), -26, x + p, -4);
    kreis(c, F.goldD, x + 52, -222, 25); kreis(c, F.goldH, x + 52, -222, 23); kreis(c, F.creme, x + 52, -222, 19);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; strich(c, F.schwarz, i % 3 ? 1 : 2, x + 52 + Math.sin(a) * 15, -222 - Math.cos(a) * 15, x + 52 + Math.sin(a) * 17, -222 - Math.cos(a) * 17); }
    const st = (19.483 % 12) / 12 * TAU, mi = 29 / 60 * TAU;
    strich(c, F.schwarz, 2.6, x + 52, -222, x + 52 + Math.sin(st) * 9, -222 - Math.cos(st) * 9); strich(c, F.rot, 1.8, x + 52, -222, x + 52 + Math.sin(mi) * 14, -222 - Math.cos(mi) * 14);
}

function saeule(c, x) {
    kasten(c, 'rgba(20,0,8,.35)', x + 16, -252, 12, 252);
    kasten(c, verlauf(c, x - 17, 0, x + 17, 0, '#a8916b', '#fff6e2', '#e6d3ad', '#8d7550'), x - 17, -240, 34, 228);
    for (const i of [-9, -3, 3, 9]) kasten(c, 'rgba(120,90,50,.22)', x + i - .7, -236, 1.6, 220);
    kasten(c, goldQuer(c, x - 23, 46), x - 23, -254, 46, 8, 2); kasten(c, goldQuer(c, x - 20, 40), x - 20, -246, 40, 8, 3); kasten(c, goldQuer(c, x - 22, 44), x - 22, -16, 44, 16, 2);
    // Wandleuchter
    schein(c, x, -170, 74, '255,214,130', .55); strich(c, F.gold, 3, x, -150, x - 12, -156, x - 12, -164); strich(c, F.gold, 3, x, -150, x + 12, -156, x + 12, -164);
    for (const s of [-12, 12]) { kasten(c, '#fffbe9', x + s - 2, -176, 4, 11); weg(c, '#ffd36b', k => k.ellipse(x + s, -181, 2.6, 5, 0, 0, TAU)); }
}

function rang(c, x, hoch) {
    // Gesims, Brüstung und Logen darüber
    kasten(c, verlauf(c, 0, -276, 0, -252, F.goldH, F.gold, F.goldD), x, -272, FACH, 18);
    for (let i = 0; i < 25; i++) kasten(c, F.goldD, x + i * 12 + 3, -262, 6, 5);
    kasten(c, 'rgba(0,0,0,.28)', x, -252, FACH, 7);
    if (hoch < 290) return;
    kasten(c, verlauf(c, 0, -470, 0, -272, '#210710', '#4a0f1c'), x, -480, FACH, 208);
    for (let i = 0; i < 2; i++) {
        const lx = x + 22 + i * 150;
        weg(c, goldQuer(c, lx - 5, 116), k => bogen(k, lx - 5, 116, -290, -452)); c.save(); c.beginPath(); bogen(c, lx, 106, -290, -446); c.clip();
        kasten(c, verlauf(c, 0, -446, 0, -290, '#12060b', '#5c1522'), lx, -450, 106, 170); schein(c, lx + 53, -372, 56, '255,200,120', .4);
        // Gäste, die längst da sind
        for (const [dx, h] of i ? [[30, 0], [70, 6]] : [[48, 3]]) { kreis(c, '#1a0a10', lx + dx, -350 - h, 9); weg(c, '#1a0a10', k => { k.moveTo(lx + dx - 19, -290); k.quadraticCurveTo(lx + dx - 17, -340 - h, lx + dx, -341 - h); k.quadraticCurveTo(lx + dx + 17, -340 - h, lx + dx + 19, -290); }); }
        weg(c, '#a8263b', k => { k.moveTo(lx, -450); k.lineTo(lx + 106, -450); k.lineTo(lx + 106, -400); k.quadraticCurveTo(lx + 90, -424, lx + 53, -426); k.quadraticCurveTo(lx + 16, -424, lx, -400); }); c.restore();
    }
    kasten(c, F.creme, x, -318, FACH, 7); kasten(c, verlauf(c, 0, -311, 0, -276, '#8f1f33', '#5f1322'), x, -311, FACH, 36);
    for (let i = 0; i < 15; i++) { const bx = x + i * 20 + 10; weg(c, F.gold, k => { k.moveTo(bx - 3, -311); k.quadraticCurveTo(bx + 7, -292, bx - 2.5, -276); k.lineTo(bx + 2.5, -276); k.quadraticCurveTo(bx - 7, -292, bx + 3, -311); }); }
    if (hoch < 480) return;
    kasten(c, verlauf(c, 0, -500, 0, -470, F.goldH, F.gold, F.goldD), x, -492, FACH, 16);
    // Decke mit Kassetten
    for (let r = 0; r * 74 < hoch - 490; r++) for (let i = 0; i < 4; i++) { const kx = x + i * 75 + 5, ky = -500 - r * 74; c.globalAlpha = Math.max(.18, .75 - r * .13); kasten(c, F.goldD, kx, ky - 64, 65, 60, 5); kasten(c, '#3a0c17', kx + 3, ky - 61, 59, 54, 4); kreis(c, F.goldD, kx + 32.5, ky - 34, 9); kreis(c, F.gold, kx + 32.5, ky - 34, 4); c.globalAlpha = 1; }
}

function foyer(c, hoch) {
    const b = FACH * FAECHER;
    kasten(c, verlauf(c, 0, -270, 0, 0, F.wand1, F.wand2, F.wand1), 0, -hoch, b, hoch);
    if (hoch > 480) kasten(c, F.wand0, 0, -hoch, b, hoch - 480);
    // Seidentapete
    for (let x = 0; x < b; x += 30) { kasten(c, 'rgba(255,200,170,.05)', x, -256, 15, 256); for (let y = -240; y < -40; y += 28) weg(c, 'rgba(255,214,150,.1)', k => { k.moveTo(x + 7.5, y - 8); k.quadraticCurveTo(x + 14, y, x + 7.5, y + 8); k.quadraticCurveTo(x + 1, y, x + 7.5, y - 8); }); }
    kasten(c, verlauf(c, 0, -34, 0, 0, '#5a1120', '#3b0a15'), 0, -34, b, 34); kasten(c, F.gold, 0, -36, b, 3);
    for (let i = 0; i < FAECHER; i++) {
        const x = i * FACH;
        rang(c, x, hoch);
        if (i % 2 === 0) fenster(c, x + 90); else if (i === 1) plakat(c, x + 40, 'Tosca', 'heute, 19.30 Uhr', ['#1f4f66', '#0e2733', '#fff4df']), plakat(c, x + 162, 'Lohengrin', 'morgen, 17 Uhr', ['#23406e', '#f7f3ea', '#f7f3ea']); else uhr(c, x + 98);
    }
    for (let i = 0; i <= FAECHER; i++) saeule(c, i * FACH);
}

function boden(c, sicht, tief, strecke) {
    kasten(c, verlauf(c, 0, 0, 0, tief, '#4c1a22', '#241016'), 0, 0, sicht, tief);
    // Marmor in der Tiefe: die Platten laufen auf einen Punkt über dem Boden zu.
    const reihen = [10, 34, 66, 112, 176, 262, 380], f = 74, versatz = strecke % (f * 2), mitte = sicht * .42;
    for (let r = 0; r + 1 < reihen.length && reihen[r] < tief; r++) {
        const y0 = reihen[r], y1 = reihen[r + 1], s0 = 1 + y0 / 150, s1 = 1 + y1 / 150, n = Math.ceil(sicht / f) + 6;
        c.fillStyle = 'rgba(246,226,196,.16)'; c.beginPath();
        for (let i = -6; i < n; i++) if ((i + r) & 1) { const a = i * f - versatz - mitte + f, e = a + f; c.moveTo(mitte + a * s0, y0); c.lineTo(mitte + e * s0, y0); c.lineTo(mitte + e * s1, y1); c.lineTo(mitte + a * s1, y1); }
        c.fill();
    }
    // Der rote Läufer, auf dem gerannt wird
    kasten(c, 'rgba(0,0,0,.35)', 0, 12, sicht, 7); kasten(c, verlauf(c, 0, -7, 0, 13, '#d8354c', '#a01d33'), 0, -7, sicht, 20); kasten(c, F.goldH, 0, -7, sicht, 1.8); kasten(c, F.gold, 0, 9.5, sicht, 2.4);
    c.fillStyle = 'rgba(246,221,148,.75)'; c.beginPath();
    for (let x = -(strecke % 46); x < sicht + 20; x += 46) { c.moveTo(x, 2); c.lineTo(x + 9, -1.6); c.lineTo(x + 18, 2); c.lineTo(x + 9, 5.6); c.closePath(); }
    c.fill();
}

/* ── Hindernisse: x links, Boden bei 0 ──────────────────────────────── */

const MALEN = {
    opernglas(c) {
        for (const x of [0, 13]) { kasten(c, goldQuer(c, x, 13), x + 1, -16, 12, 5, 1.5); weg(c, verlauf(c, x, 0, x + 13, 0, '#d9c8c4', '#fffaf5', '#e8cfe0', '#b9a7b8'), k => { k.moveTo(x + 2, -11); k.lineTo(x + 12, -11); k.lineTo(x + 14, -2); k.lineTo(x, -2); }); kasten(c, goldQuer(c, x, 14), x - .5, -3.5, 15, 3.5, 1); }
        kasten(c, F.gold, 11, -9, 5, 3);
    },
    hefte(c) {
        [['#f4e9d2', 0, 36], ['#2d6f8f', 3, 32], ['#f4e9d2', -1, 35], ['#d8a73a', 2, 33]].forEach(([f, x, b], i) => { const y = -6.5 * (i + 1); kasten(c, f, x, y, b, 6, 1); kasten(c, 'rgba(0,0,0,.18)', x, y + 4.4, b, 1.6); });
        weg(c, '#fffaf0', k => { k.moveTo(5, -26); k.lineTo(31, -26); k.lineTo(28, -29); k.lineTo(8, -29); }); strich(c, F.rot, 1.2, 12, -27.6, 24, -27.6);
    },
    geige(c) {
        weg(c, verlauf(c, 0, -24, 0, 0, '#a5632c', '#5d3115'), k => { k.moveTo(3, 0); k.quadraticCurveTo(-3, -13, 8, -22); k.quadraticCurveTo(18, -27, 27, -20); k.quadraticCurveTo(34, -17, 42, -17); k.lineTo(60, -14); k.quadraticCurveTo(66, -8, 62, 0); k.closePath(); });
        strich(c, '#d99655', 1.6, 6, -16, 15, -22.5, 26, -18.5, 40, -14.6, 59, -12); strich(c, '#3e1f0c', 1.4, 2, -8, 63, -8);
        for (const x of [14, 47]) kasten(c, F.goldH, x, -10.5, 5, 5, 1); c.strokeStyle = F.schwarz; c.lineWidth = 2.6; c.beginPath(); c.arc(32, -18, 5.5, Math.PI, 0); c.stroke();
    },
    tisch(c) {
        weg(c, verlauf(c, 0, 0, 38, 0, '#d9d3c6', '#ffffff', '#cfc6b6'), k => { k.moveTo(0, -33); k.quadraticCurveTo(19, -38, 38, -33); k.lineTo(35, 0); k.quadraticCurveTo(30, -5, 25, 0); k.quadraticCurveTo(19, -5, 13, 0); k.quadraticCurveTo(8, -5, 3, 0); k.closePath(); });
        for (const x of [9, 17, 28]) strich(c, 'rgba(120,105,85,.35)', 1.2, x, -30, x - 1, -5);
        for (const x of [9, 21]) { weg(c, 'rgba(255,255,255,.65)', k => { k.moveTo(x, -52); k.lineTo(x + 8, -52); k.quadraticCurveTo(x + 8, -41, x + 4, -40); k.quadraticCurveTo(x, -41, x, -52); }); weg(c, '#ffd75e', k => { k.moveTo(x + .4, -48); k.lineTo(x + 7.6, -48); k.quadraticCurveTo(x + 7, -41.5, x + 4, -41); k.quadraticCurveTo(x + 1, -41.5, x + .4, -48); }); strich(c, '#fff', 1.2, x + 4, -40, x + 4, -35.5); strich(c, '#fff', 1.4, x + 1.5, -35, x + 6.5, -35); }
    },
    kordel(c) {
        c.strokeStyle = '#7d1022'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(6, -31); c.quadraticCurveTo(33, -8, 60, -31); c.stroke(); c.strokeStyle = '#e2465c'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(6, -32); c.quadraticCurveTo(33, -9, 60, -32); c.stroke();
        for (const x of [6, 60]) { kasten(c, goldQuer(c, x - 3, 6), x - 3, -34, 6, 32); kasten(c, goldQuer(c, x - 8, 16), x - 8, -4, 16, 4, 2); kreis(c, F.gold, x, -36, 5); kreis(c, F.goldH, x - 1.4, -37.5, 1.8); }
    },
    garderobe(c) {
        strich(c, F.goldH, 3, 3, -2, 3, -56, 43, -56, 43, -2); for (const x of [3, 43]) { strich(c, F.gold, 3, x - 5, -3, x + 5, -3); kreis(c, F.schwarz, x - 5, -1.8, 1.8); kreis(c, F.schwarz, x + 5, -1.8, 1.8); }
        [['#2c5b7a', 5], ['#e2c48c', 16], ['#3f7a55', 27]].forEach(([f, x], i) => { strich(c, '#fff', 1.2, x + 6, -56, x + 6, -53); weg(c, f, k => { k.moveTo(x + 6, -54); k.quadraticCurveTo(x + 14, -50, x + 14, -42); k.lineTo(x + 13, -9 - i * 3); k.lineTo(x - 1, -9 - i * 3); k.lineTo(x - 2, -42); k.quadraticCurveTo(x - 2, -50, x + 6, -54); }); strich(c, 'rgba(0,0,0,.28)', 1.2, x + 6, -48, x + 6, -12 - i * 3); });
        weg(c, F.schwarz, k => { k.rect(13, -61, 20, 2.6); k.rect(17, -68, 12, 8); }); kasten(c, F.rot, 17, -63.5, 12, 2);
    },
    leuchter(c, t) {
        // hängt an der Kette; Unterkante bei 102
        c.save(); c.translate(38, -420); c.rotate(Math.sin(t * 2.2) * .022); c.translate(-38, 420);
        schein(c, 38, -126, 95, '255,216,130', .55); strich(c, F.gold, 2.6, 38, -1600, 38, -150);
        for (const s of [-1, 1]) for (const [r, h] of [[34, 122], [19, 116]]) { c.strokeStyle = F.gold; c.lineWidth = 3.2; c.beginPath(); c.moveTo(38, -128); c.quadraticCurveTo(38 + s * r * .8, -h + 14, 38 + s * r, -h); c.stroke(); kasten(c, F.goldH, 38 + s * r - 4, -h - 2, 8, 3, 1); kasten(c, '#fffaf0', 38 + s * r - 1.8, -h - 12, 3.6, 10); weg(c, '#ffe08a', k => k.ellipse(38 + s * r, -h - 17, 2.6, 5.4, 0, 0, TAU)); }
        kreis(c, F.goldD, 38, -122, 9); kreis(c, F.goldH, 36, -124, 5); weg(c, F.gold, k => { k.moveTo(32, -115); k.lineTo(44, -115); k.lineTo(38, -103); });
        for (const x of [12, 24, 52, 64]) weg(c, 'rgba(225,240,255,.9)', k => { k.moveTo(x, -111); k.lineTo(x + 2.2, -106); k.lineTo(x, -101); k.lineTo(x - 2.2, -106); });
        c.restore();
    },
};

/* ── Der Besucher, die Besucherin ───────────────────────────────────── */

function beinpunkte(schenkel, knie) {
    const hx = 0, hy = -38, kx = hx + Math.sin(schenkel) * 19, ky = hy + Math.cos(schenkel) * 19, s = schenkel - knie;
    return [hx, hy, kx, ky, kx + Math.sin(s) * 19, ky + Math.cos(s) * 19, s];
}

function bein(c, p, farbe, schuh, absatz) {
    strich(c, farbe, absatz ? 5 : 7.5, p[0], p[1], p[2], p[3], p[4], p[5]);
    c.save(); c.translate(p[4], p[5]); c.rotate(-p[6] * .8);
    weg(c, schuh, k => { k.moveTo(-3.5, -3); k.lineTo(4, -3); k.quadraticCurveTo(11, -1.5, 11, 2.2); k.lineTo(-3.5, 2.2); });
    if (absatz) kasten(c, schuh, -3.5, 0, 2, 4); c.restore();
}

function besucher(c, { art, t, lauf, luft, stand }) {
    const phase = lauf / 30;
    let a, b;
    if (stand) { a = beinpunkte(.12, .06); b = beinpunkte(-.1, .02); }
    else if (luft) { a = beinpunkte(1.05, .75); b = beinpunkte(-.75, .75); }
    else { const bild = f => beinpunkte(.82 * Math.sin(f) + .1, .28 + 1.15 * Math.max(0, Math.cos(f))); a = bild(phase); b = bild(phase + Math.PI); }
    // Der tiefere Fuß steht auf dem Boden.
    const ab = luft ? 4 : -Math.max(a[5], b[5]) - 2.2;
    const w = Math.sin(t * 11), arm = stand ? 0 : Math.sin(phase);
    c.save(); c.translate(0, ab);
    const dame = art === 'dame', bf = dame ? F.haut : F.schwarz, sf = dame ? F.goldH : '#05070a';
    const armlinie = (x, y, w1, w2, farbe, hand) => { const ex = x + Math.sin(w1) * 13, ey = y + Math.cos(w1) * 13, hx = ex + Math.sin(w2) * 12, hy = ey + Math.cos(w2) * 12; strich(c, farbe, 5.6, x, y, ex, ey, hx, hy); kreis(c, hand, hx, hy, 3.2); return [hx, hy]; };
    // hinten: Arm und Bein
    if (stand) armlinie(1, -61, -.25, .1, dame ? '#e8dccb' : '#1b222b', dame ? '#fff' : F.haut); else armlinie(1, -61, -1.05 - arm * .5, -.1 + arm * .4 + .9, dame ? '#e8dccb' : '#1b222b', dame ? '#fff' : F.haut);
    bein(c, b, dame ? '#c98f6c' : '#1b222b', sf, dame);
    c.save(); c.translate(0, -38); if (!stand) c.rotate(.17); c.translate(0, 38);
    if (dame) {
        bein(c, a, bf, sf, true);
        const z = stand ? 0 : 1;
        weg(c, verlauf(c, -30, 0, 12, 0, F.gruenD, F.gruen, '#36b58c'), k => { k.moveTo(-6, -48); k.lineTo(6.5, -48); k.quadraticCurveTo(13 + arm * 3 * z, -34, 12 + arm * 5 * z, z ? -20 : -5); k.quadraticCurveTo(2, (z ? -17 : -3) + w * z, -8, z ? -16 : -4); k.quadraticCurveTo(-20 * z - 8, -14 * z - 2 + w * 3 * z, -34 * z - 11 * (1 - z), -19 * z - 4 * (1 - z) - w * 4 * z); k.quadraticCurveTo(-16 * z - 9 * (1 - z), -30, -6, -48); });
        strich(c, 'rgba(255,255,255,.28)', 1.4, 3, -44, 6 + arm * 3 * z, z ? -23 : -8); strich(c, 'rgba(0,0,0,.2)', 1.4, -3, -44, -14 * z - 5, -21 * z - 8 * (1 - z) + w * z);
        weg(c, F.gruen, k => { k.moveTo(-6, -47); k.quadraticCurveTo(-7, -56, -5.5, -61); k.quadraticCurveTo(1, -57, 7.5, -61); k.quadraticCurveTo(9.5, -54, 6.5, -47); }); kasten(c, F.goldH, -6, -49, 12.5, 2.4, 1);
        weg(c, F.haut, k => { k.moveTo(-5.5, -61); k.quadraticCurveTo(0, -66, 7, -62); k.lineTo(7.5, -60.5); k.quadraticCurveTo(1, -56, -5.5, -60.5); }); kasten(c, F.haut, -1, -69, 5, 7);
        strich(c, '#fff', 1.6, -1.6, -63.4, 1.6, -62.2, 5, -63.2);
        kreis(c, F.haut, 3, -73.5, 7.2); weg(c, '#5b2a17', k => { k.moveTo(8.5, -77); k.quadraticCurveTo(4, -84, -3, -80.5); k.quadraticCurveTo(-8, -76, -4, -68); k.quadraticCurveTo(-1, -69, -1, -73); k.quadraticCurveTo(3, -75, 8.5, -77); }); kreis(c, '#5b2a17', -6.5, -80 + (stand ? 0 : w * .6), 5); kreis(c, F.goldH, -4, -76.5, 1.5);
        kreis(c, F.schwarz, 6.6, -73.6, 1); strich(c, '#b3273d', 1.6, 7.4, -69.6, 9, -70);
    } else {
        bein(c, a, bf, sf, false);
        const z = stand ? .25 : 1;
        weg(c, '#0a0d12', k => { k.moveTo(-6, -46); k.quadraticCurveTo(-14 * z - 2, -40, -25 * z - 3, -31 + w * 3.4 * z + 9 * (1 - z)); k.lineTo(-20 * z - 3, -25 + w * 3.4 * z + 7 * (1 - z)); k.quadraticCurveTo(-9, -31, 2, -36); k.closePath(); });
        weg(c, verlauf(c, -9, 0, 11, 0, '#0b0f14', '#1d2630', '#2c3947'), k => { k.moveTo(-7, -36); k.quadraticCurveTo(-10, -52, -6, -62); k.quadraticCurveTo(1, -66, 8, -62); k.quadraticCurveTo(12, -50, 7, -36); });
        weg(c, '#fff', k => { k.moveTo(2, -64); k.lineTo(8.5, -62); k.quadraticCurveTo(11, -53, 8.6, -44); k.closePath(); }); weg(c, F.rot, k => { k.moveTo(5.5, -61.6); k.lineTo(2, -64.4); k.lineTo(2, -59); k.closePath(); k.moveTo(5.5, -61.6); k.lineTo(9.6, -64); k.lineTo(9.6, -59); k.closePath(); });
        kasten(c, F.haut, 0, -69, 5, 6); kreis(c, F.haut, 3.4, -73, 7); weg(c, '#3a2318', k => { k.moveTo(9, -76.5); k.lineTo(-3, -78); k.quadraticCurveTo(-6, -72, -2.5, -67.5); k.quadraticCurveTo(0, -69, .6, -74); });
        kreis(c, F.schwarz, 7.2, -73, 1); strich(c, '#3a2318', 1.8, 5.6, -69.8, 9.6, -70.4);
        c.save(); c.translate(2.6, -78 - (luft ? 4 : stand ? 0 : Math.abs(w) * .7)); c.rotate(-.1 - (luft ? .14 : 0)); kasten(c, '#05070a', -9, -2.4, 18, 3, 1.5); kasten(c, verlauf(c, -6, 0, 6, 0, '#05070a', '#2a3542'), -6, -14, 12, 12.5, 1); kasten(c, F.rot, -6, -5, 12, 2.6); c.restore();
    }
    // vorn: der Arm mit der Karte – im Stehen der Blick auf die Uhr
    const [hx, hy] = stand ? armlinie(1, -61, .35, 2.35, dame ? '#fff' : '#26313d', dame ? '#fff' : F.haut) : armlinie(1, -61, .95 + arm * .3, 1.75 + arm * .25, dame ? '#fff' : '#26313d', dame ? '#fff' : F.haut);
    if (stand) { kreis(c, F.goldH, hx + 1, hy - 3, 3.6); kreis(c, '#fff', hx + 1, hy - 3, 2.3); }
    else { c.save(); c.translate(hx, hy); c.rotate(-.35 + w * .05); kasten(c, F.goldH, 0, -7, 15, 8, 1); kasten(c, F.rot, 2, -5, 7, 1.3); kasten(c, F.rot, 2, -2.6, 5, 1.3); kasten(c, F.goldD, 11, -7, 1, 8); c.restore(); }
    c.restore(); c.restore();
}

/* ── Saaltüren: schließen sich, wenn es vorbei ist ──────────────────── */

function tuer(c, b, h, zu) {
    if (zu <= 0) return;
    for (const s of [-1, 1]) {
        c.save(); c.translate(b / 2 + s * (b / 2 + 14) * (1 - zu), 0); if (s < 0) c.scale(-1, 1);
        const w = b / 2 + 14, r = Math.min(34, w * .1);
        kasten(c, verlauf(c, 0, 0, w, 0, '#6d1526', '#8d2036', '#5a101f'), 0, 0, w, h); kasten(c, 'rgba(0,0,0,.5)', 0, 0, 2, h);
        for (const [y0, y1] of [[.035, .3], [.33, .72], [.75, .965]]) {
            c.strokeStyle = F.goldD; c.lineWidth = 6; c.strokeRect(r, h * y0, w - 2 * r, h * (y1 - y0)); c.strokeStyle = F.goldH; c.lineWidth = 1.6; c.strokeRect(r - 2, h * y0 - 2, w - 2 * r, h * (y1 - y0));
            kasten(c, 'rgba(255,190,170,.05)', r + 8, h * y0 + 8, w - 2 * r - 16, h * (y1 - y0) - 16);
        }
        kasten(c, goldQuer(c, 9, 9), 9, h * .44, 9, h * .14, 4.5); c.restore();
    }
}

/* ── Alles zusammen ─────────────────────────────────────────────────── */

/**
 * Öffnet das Spiel in einem Fenster über der App.
 * @param {{ zufall?: () => number }} [optionen]
 */
export function zuSpaetOeffnen({ zufall = Math.random } = {}) {
    const vorher = document.activeElement;
    const fenster = document.createElement('div');
    fenster.className = 'modal modal--active zuspaet';
    fenster.innerHTML = `
        <style>${STIL}</style>
        <div class="modal__overlay"></div>
        <div class="zuspaet__buehne" role="dialog" aria-modal="true" aria-label="Zu spät! Ein kleines Laufspiel" tabindex="-1">
            <canvas class="zuspaet__bild" role="img" aria-label="Ein Besucher rennt durchs Opernfoyer"></canvas>
            <div class="zuspaet__stand" hidden><strong class="zuspaet__meter">0 m</strong><span class="zuspaet__rekord"></span></div>
            <div class="zuspaet__gongs" aria-hidden="true" hidden><i></i><i></i><i></i></div>
            <button type="button" class="zuspaet__ton" aria-label="Musik und Geräusche"></button>
            <button type="button" class="zuspaet__zu" aria-label="Schließen">×</button>
            <p class="zuspaet__ruf" aria-hidden="true"></p>
            <div class="zuspaet__schild">
                <h2>Zu spät!</h2>
                <p class="zuspaet__text">Die Vorstellung beginnt gleich. Lauf!</p>
                <p class="zuspaet__ergebnis" hidden><strong></strong><span></span></p>
                <button type="button" class="zuspaet__los">Loslaufen</button>
                <p class="zuspaet__hilfe"></p>
            </div>
            <p class="zuspaet__ansage" role="status"></p>
        </div>`;
    document.body.appendChild(fenster);
    const $ = (s) => fenster.querySelector(s);
    const buehne = $('.zuspaet__buehne'), bild = $('canvas'), c = bild.getContext('2d'), schild = $('.zuspaet__schild'), los = $('.zuspaet__los'), ruf = $('.zuspaet__ruf'), tonKnopf = $('.zuspaet__ton');
    const ton = zuSpaetTon();
    function tonZeigen() { tonKnopf.setAttribute('aria-pressed', String(ton.an)); tonKnopf.innerHTML = icon(ton.an ? 'volume' : 'volumeX'); }
    tonZeigen();
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maus = matchMedia('(hover: hover) and (pointer: fine)').matches;
    $('.zuspaet__hilfe').textContent = maus ? 'Leertaste springt. Kurz drücken: kleiner Sprung.' : 'Tippen springt. Kurz tippen: kleiner Sprung.';

    let s, wand, breit = 0, hoch = 0, skala = 1, sicht = 520, bodenY = 0, dpr = 1;
    let art = zufall() < .5 ? 'herr' : 'dame', rekord = lies(), zu = 0, dunkel = 0, gongRing = 1, ausSeit = 0, schildSeit = 0, gezeigt = -1, letzte = 0, rest = 0, laeuft = 0, offen = true;

    function messen() {
        breit = buehne.clientWidth; hoch = buehne.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
        if (!breit || !hoch) return;
        bild.width = Math.round(breit * dpr); bild.height = Math.round(hoch * dpr);
        const wunsch = breit < 600 ? 520 : Math.min(800, 520 + (breit - 600) * .4);
        skala = Math.min(breit / wunsch, hoch / 330); sicht = breit / skala; bodenY = Math.round(hoch / skala * (hoch > breit ? .74 : .83));
        if (s) s.sicht = sicht;
        // Höchstens zwölf Millionen Bildpunkte, sonst frisst ein großer Monitor Speicher.
        // Jedes Wandfeld ist eine ganze Zahl Bildpunkte breit, sonst sieht man Nähte.
        const fein = Math.floor(FACH * Math.min(skala * dpr, Math.sqrt(12e6 / (FACH * FAECHER * bodenY)))) / FACH;
        wand = document.createElement('canvas'); wand.width = Math.round(FACH * FAECHER * fein); wand.height = Math.round(bodenY * fein);
        const w = wand.getContext('2d'); w.scale(wand.width / (FACH * FAECHER), wand.height / bodenY); w.translate(0, bodenY); foyer(w, bodenY);
    }

    function malen(t) {
        const m = skala * dpr, tief = hoch / skala - bodenY + 1;
        const b = Math.round(FACH * FAECHER * m), h0 = Math.round(bodenY * m);
        c.setTransform(1, 0, 0, 1, 0, 0);
        for (let x = -Math.round(((s.weg * .4 + 40) * m) % b); x < bild.width; x += b) c.drawImage(wand, x, 0, b, h0);
        c.setTransform(m, 0, 0, m, 0, h0); boden(c, sicht, tief, s.weg);
        // Das Saallicht geht mit jedem Gong etwas weiter aus.
        const x = laeuferX();
        if (dunkel > .01) { kasten(c, `rgba(9,6,20,${dunkel})`, 0, -bodenY, sicht, bodenY + tief); schein(c, x + 10, -44, 150, '255,214,140', dunkel * .75); }
        if (gongRing < 1 && !ruhig) { c.strokeStyle = `rgba(246,221,148,${(1 - gongRing) * .8})`; c.lineWidth = 10 * (1 - gongRing) + 1; c.beginPath(); c.arc(sicht / 2, -bodenY * .55, gongRing * sicht * .8, 0, TAU); c.stroke(); }
        for (const h of s.hindernisse) { c.save(); c.translate(h.x, 0); if (!h.unten) weg(c, 'rgba(0,0,0,.3)', k => k.ellipse(h.b / 2, 2, h.b * .58, 4, 0, 0, TAU)); else weg(c, 'rgba(0,0,0,.18)', k => k.ellipse(h.b / 2, 2, h.b * .5, 3, 0, 0, TAU)); MALEN[h.art](c, ruhig ? 0 : t); c.restore(); }
        weg(c, `rgba(0,0,0,${.34 - Math.min(.2, s.y / 500)})`, k => k.ellipse(x, 2, 19 - s.y * .07, 4, 0, 0, TAU));
        c.save(); c.translate(x, -s.y);
        if (s.phase === 'aus') { const f = ruhig ? 1 : Math.min(1, (t - ausSeit) / .32); c.translate(f * 14, f * -4); c.rotate(f * 1.35); }
        besucher(c, { art, t, lauf: s.weg, luft: s.y > 0 || s.phase === 'aus', stand: s.phase === 'start' }); c.restore();
        c.setTransform(dpr, 0, 0, dpr, 0, 0); tuer(c, breit, hoch, zu);
    }

    const zahl = () => { const n = meter(s); if (n !== gezeigt) { gezeigt = n; $('.zuspaet__meter').textContent = `${n} m`; } };
    const gongs = () => fenster.querySelectorAll('.zuspaet__gongs i').forEach((g, i) => g.classList.toggle('an', s.phase !== 'start' && i <= s.gong));
    function rufen(text) { ruf.textContent = text; ruf.classList.remove('an'); void ruf.offsetWidth; ruf.classList.add('an'); }

    function bildFuerBild(jetzt) {
        laeuft = 0;
        if (!offen) return;
        const t = jetzt / 1000, dt = Math.min(.05, Math.max(0, t - letzte)); letzte = t; rest += dt;
        while (rest >= 1 / 120) {
            rest -= 1 / 120;
            const was = schritt(s, 1 / 120);
            if (was === 'gong') { gongRing = 0; rufen(GONG_TEXT[s.gong]); gongs(); ton.gong(s.gong); }
            if (was === 'platz') { rufen('Platz erreicht. Zugabe!'); ton.zugabe(); }
            if (was === 'aus') { ausSeit = t; ton.aus(); vorbei(); }
        }
        const ziel = s.phase === 'start' ? 0 : s.amPlatz ? .16 : [0, .3, .56][s.gong];
        dunkel += (ziel - dunkel) * Math.min(1, dt * 2.5); gongRing = Math.min(1, gongRing + dt * 1.3);
        if (s.phase === 'aus') zu = ruhig ? 1 : Math.min(1, Math.max(0, (t - ausSeit - .35) / .4)) ** 2; else zu = Math.max(0, zu - dt * 3.2);
        zahl(); malen(t);
        if (s.phase === 'aus' && zu >= 1 && schild.hidden) { ton.tuer(); schildZeigen(); }
        // Nichts bewegt sich mehr: Rechner und Akku ausruhen lassen.
        if (s.phase === 'pause' || (s.phase === 'aus' && zu >= 1) || (s.phase === 'start' && zu <= 0 && dunkel < .01)) return;
        weiter();
    }
    function weiter() { if (!laeuft) laeuft = requestAnimationFrame(bildFuerBild); }

    function neu(phase) {
        s = neuesSpiel({ sicht, zufall }); s.phase = phase; gezeigt = -1; rest = 0;
        $('.zuspaet__stand').hidden = $('.zuspaet__gongs').hidden = phase === 'start';
        schildSeit = 0; $('.zuspaet__rekord').textContent = rekord ? `Rekord ${rekord} m` : ''; gongs();
    }
    function start() { if (performance.now() - schildSeit < 450) return; if (s.phase === 'aus') art = art === 'herr' ? 'dame' : 'herr'; neu('laeuft'); schild.hidden = true; $('.zuspaet__ansage').textContent = ''; letzte = performance.now() / 1000; buehne.focus({ preventScroll: true }); if (!ruhig) rufen('Erster Gong'); ton.start(); weiter(); }

    function vorbei() {
        const m = meter(s), neuerRekord = m > rekord;
        if (neuerRekord) { rekord = m; merke(m); }
        schild.querySelector('h2').textContent = s.amPlatz ? 'Da capo!' : 'Die Türen sind geschlossen.';
        $('.zuspaet__text').textContent = s.amPlatz ? 'Platz erreicht und trotzdem weitergerannt.' : 'Einlass erst nach der Pause.';
        const e = $('.zuspaet__ergebnis'); e.hidden = false; e.firstChild.textContent = `${m} m`; e.lastChild.textContent = neuerRekord ? 'Neuer Rekord' : `Rekord ${rekord} m`;
        los.textContent = 'Nochmal'; $('.zuspaet__hilfe').textContent = GRUND[s.grund];
        $('.zuspaet__ansage').textContent = `${m} Meter. ${GRUND[s.grund]}`;
        ruf.classList.remove('an');
    }
    // Kurz gesperrt: Wer noch hektisch springt, soll das Ergebnis nicht wegtippen.
    function schildZeigen() { schildSeit = performance.now(); $('.zuspaet__stand').hidden = $('.zuspaet__gongs').hidden = true; schild.hidden = false; schild.classList.add('zuspaet__schild--aus'); los.focus({ preventScroll: true }); }

    function pause() { if (s.phase !== 'laeuft') return; s.phase = 'pause'; loslassen(s); ton.pause(); rufen(maus ? 'Pause. Leertaste läuft weiter.' : 'Pause. Tippen läuft weiter.'); ruf.classList.add('bleibt'); }
    function fortsetzen() { s.phase = 'laeuft'; ton.weiter(); ruf.classList.remove('an', 'bleibt'); letzte = performance.now() / 1000; rest = 0; weiter(); }

    function druck() {
        if (s.phase === 'laeuft') springen(s);
        else if (s.phase === 'pause') fortsetzen();
        else if (!schild.hidden) start();
    }
    function schliessen() {
        if (!offen) return;
        offen = false; cancelAnimationFrame(laeuft); waechter.disconnect();
        document.removeEventListener('keydown', taste); document.removeEventListener('keyup', tasteHoch); document.removeEventListener('visibilitychange', sichtbar); removeEventListener('blur', pause);
        for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, fingerWeg);
        document.documentElement.classList.remove('zuspaet-offen'); fenster.remove();
        ton.beenden();
        if (vorher?.isConnected) vorher.focus?.({ preventScroll: true });
    }

    // Tab bleibt im Fenster: dahinter liegt die App, die man gerade nicht sieht.
    function reihum(e) {
        const knoepfe = [tonKnopf, $('.zuspaet__zu'), ...(schild.hidden ? [] : [los])];
        const i = knoepfe.indexOf(document.activeElement), n = knoepfe.length;
        e.preventDefault();
        knoepfe[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    }

    const SPRUNGTASTEN = ['Space', 'ArrowUp', 'KeyW'];
    function taste(e) {
        if (e.code === 'Escape') { e.preventDefault(); return schliessen(); }
        if (e.code === 'Tab') return reihum(e);
        if (e.metaKey || e.ctrlKey || e.altKey || !(SPRUNGTASTEN.includes(e.code) || (e.code === 'Enter' && e.target === los)) || e.target.closest?.('.zuspaet__zu, .zuspaet__ton')) return;
        e.preventDefault();                                  // sonst rollt die Seite, oder der Knopf klickt doppelt
        if (!e.repeat) druck();
    }
    function tasteHoch(e) { if (SPRUNGTASTEN.includes(e.code)) { loslassen(s); if (e.target === los) e.preventDefault(); } }
    function fingerWeg() { loslassen(s); }
    function sichtbar() { if (document.hidden) pause(); }

    document.addEventListener('keydown', taste); document.addEventListener('keyup', tasteHoch); document.addEventListener('visibilitychange', sichtbar); addEventListener('blur', pause);
    buehne.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('.zuspaet__zu, .zuspaet__ton, .zuspaet__los')) return; if (s.phase === 'laeuft' || s.phase === 'pause') { e.preventDefault(); druck(); } });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, fingerWeg);
    buehne.addEventListener('contextmenu', e => e.preventDefault());
    los.addEventListener('click', () => { if (!schild.hidden) start(); });
    // Danach liegt der Fokus wieder auf der Bühne, sonst schaltete die Leertaste
    // beim nächsten Sprung den Ton um.
    tonKnopf.addEventListener('click', () => { ton.umschalten(s.phase === 'pause'); tonZeigen(); (schild.hidden ? buehne : los).focus({ preventScroll: true }); });
    $('.zuspaet__zu').addEventListener('click', schliessen); $('.modal__overlay').addEventListener('click', schliessen);

    document.documentElement.classList.add('zuspaet-offen');
    neu('start');
    const waechter = new ResizeObserver(() => { messen(); if (breit && hoch) { malen(performance.now() / 1000); } });
    messen(); neu('start'); waechter.observe(buehne);
    document.fonts?.load("700 17px 'Playfair Display'").then(() => { if (offen) { messen(); malen(letzte); } }).catch(() => {});
    buehne.focus({ preventScroll: true }); letzte = performance.now() / 1000; weiter();
    return { schliessen, spiel: () => s };
}
