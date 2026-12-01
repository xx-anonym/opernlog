// QR-Codes, selbst erzeugt (seit 1.12.2026) – für die Einladung zum Scannen.
//
// Bewusst ohne fremden Dienst und ohne Bibliothek von außen: der
// Einladungslink soll nirgendwohin geschickt werden, und die App lädt keinen
// Code aus fremden Quellen nach. Der Aufbau folgt der Norm ISO/IEC 18004 im
// Byte-Modus, Versionen 1 bis 40, wie die bekannte Referenz-Umsetzung von
// Project Nayuki (MIT). Rein rechnend, ohne DOM; qrSvg() macht ein Bild daraus.

// Fehlerkorrektur: L, M, Q, H. Gewählt wird M: hält einen Kratzer oder eine
// Spiegelung auf dem Display aus, ohne den Code unnötig groß zu machen.
const STUFEN = { L: 0, M: 1, Q: 2, H: 3 };
const FORMAT_BITS = [1, 0, 3, 2];   // L, M, Q, H wie in der Format-Information

const ECC_JE_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const BLOECKE = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

/** Module für Daten und Fehlerkorrektur zusammen, ohne die festen Muster. */
function rohModule(ver) {
    let n = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const ausrichtung = Math.floor(ver / 7) + 2;
        n -= (25 * ausrichtung - 10) * ausrichtung - 55;
        if (ver >= 7) n -= 36;
    }
    return n;
}

function datenBytes(ver, stufe) {
    return Math.floor(rohModule(ver) / 8) - ECC_JE_BLOCK[stufe][ver] * BLOECKE[stufe][ver];
}

// ── Reed-Solomon über GF(2^8), Polynom 0x11D ───────────────────────────

function mal(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
        z = (z << 1) ^ ((z >>> 7) * 0x11D);
        z ^= ((y >>> i) & 1) * x;
    }
    return z;
}

function rsTeiler(grad) {
    const t = new Array(grad - 1).fill(0);
    t.push(1);
    let wurzel = 1;
    for (let i = 0; i < grad; i++) {
        for (let j = 0; j < t.length; j++) {
            t[j] = mal(t[j], wurzel);
            if (j + 1 < t.length) t[j] ^= t[j + 1];
        }
        wurzel = mal(wurzel, 0x02);
    }
    return t;
}

function rsRest(daten, teiler) {
    const rest = teiler.map(() => 0);
    for (const b of daten) {
        const faktor = b ^ rest.shift();
        rest.push(0);
        teiler.forEach((k, i) => { rest[i] ^= mal(k, faktor); });
    }
    return rest;
}

/** Daten in Blöcke, je Block die Fehlerkorrektur, dann verschränkt. */
function mitFehlerkorrektur(daten, ver, stufe) {
    const anzahl = BLOECKE[stufe][ver];
    const eccLaenge = ECC_JE_BLOCK[stufe][ver];
    const roh = Math.floor(rohModule(ver) / 8);
    const kurze = anzahl - roh % anzahl;
    const kurzLaenge = Math.floor(roh / anzahl);
    const teiler = rsTeiler(eccLaenge);
    const bloecke = [];
    for (let i = 0, k = 0; i < anzahl; i++) {
        const dat = daten.slice(k, k + kurzLaenge - eccLaenge + (i < kurze ? 0 : 1));
        k += dat.length;
        const ecc = rsRest(dat, teiler);
        if (i < kurze) dat.push(0);
        bloecke.push(dat.concat(ecc));
    }
    const ergebnis = [];
    for (let i = 0; i < bloecke[0].length; i++) {
        bloecke.forEach((b, j) => {
            if (i !== kurzLaenge - eccLaenge || j >= kurze) ergebnis.push(b[i]);
        });
    }
    return ergebnis;
}

// ── Das Raster ──────────────────────────────────────────────────────────

function ausrichtungsPositionen(ver) {
    if (ver === 1) return [];
    const anzahl = Math.floor(ver / 7) + 2;
    const schritt = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (anzahl * 2 - 2)) * 2;
    const pos = [6];
    for (let p = ver * 4 + 10; pos.length < anzahl; p -= schritt) pos.splice(1, 0, p);
    return pos;
}

const MASKEN = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => x * y % 2 + x * y % 3 === 0,
    (x, y) => (x * y % 2 + x * y % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0,
];

class Raster {
    constructor(ver) {
        this.groesse = ver * 4 + 17;
        this.dunkel = Array.from({ length: this.groesse }, () => new Array(this.groesse).fill(false));
        this.fest = Array.from({ length: this.groesse }, () => new Array(this.groesse).fill(false));
    }

    setze(x, y, an) { this.dunkel[y][x] = an; this.fest[y][x] = true; }

    festeMuster(ver, stufe) {
        const g = this.groesse;
        for (let i = 0; i < g; i++) {
            this.setze(6, i, i % 2 === 0);
            this.setze(i, 6, i % 2 === 0);
        }
        for (const [cx, cy] of [[3, 3], [g - 4, 3], [3, g - 4]]) {
            for (let dy = -4; dy <= 4; dy++) {
                for (let dx = -4; dx <= 4; dx++) {
                    const x = cx + dx, y = cy + dy;
                    if (x < 0 || y < 0 || x >= g || y >= g) continue;
                    const abstand = Math.max(Math.abs(dx), Math.abs(dy));
                    this.setze(x, y, abstand !== 2 && abstand !== 4);
                }
            }
        }
        const pos = ausrichtungsPositionen(ver);
        const n = pos.length;
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) {
                        this.setze(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
                    }
                }
            }
        }
        this.format(stufe, 0);   // vorläufig, damit die Felder als fest gelten
        if (ver >= 7) {
            let rest = ver;
            for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1F25);
            const bits = ver << 12 | rest;
            for (let i = 0; i < 18; i++) {
                const an = ((bits >>> i) & 1) !== 0;
                const a = g - 11 + i % 3, b = Math.floor(i / 3);
                this.setze(a, b, an);
                this.setze(b, a, an);
            }
        }
    }

    format(stufe, maske) {
        const g = this.groesse;
        const daten = FORMAT_BITS[stufe] << 3 | maske;
        let rest = daten;
        for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
        const bits = (daten << 10 | rest) ^ 0x5412;
        const bit = i => ((bits >>> i) & 1) !== 0;
        for (let i = 0; i <= 5; i++) this.setze(8, i, bit(i));
        this.setze(8, 7, bit(6));
        this.setze(8, 8, bit(7));
        this.setze(7, 8, bit(8));
        for (let i = 9; i < 15; i++) this.setze(14 - i, 8, bit(i));
        for (let i = 0; i < 8; i++) this.setze(g - 1 - i, 8, bit(i));
        for (let i = 8; i < 15; i++) this.setze(8, g - 15 + i, bit(i));
        this.setze(8, g - 8, true);
    }

    daten(bytes) {
        const g = this.groesse;
        let i = 0;
        for (let rechts = g - 1; rechts >= 1; rechts -= 2) {
            if (rechts === 6) rechts = 5;
            for (let v = 0; v < g; v++) {
                for (let j = 0; j < 2; j++) {
                    const x = rechts - j;
                    const aufwaerts = ((rechts + 1) & 2) === 0;
                    const y = aufwaerts ? g - 1 - v : v;
                    if (!this.fest[y][x] && i < bytes.length * 8) {
                        this.dunkel[y][x] = ((bytes[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
                        i++;
                    }
                }
            }
        }
    }

    maskieren(maske) {
        const f = MASKEN[maske];
        for (let y = 0; y < this.groesse; y++) {
            for (let x = 0; x < this.groesse; x++) {
                if (!this.fest[y][x] && f(x, y)) this.dunkel[y][x] = !this.dunkel[y][x];
            }
        }
    }

    /** Strafpunkte nach der Norm (Regeln 1, 2 und 4; Regel 3 vereinfacht). */
    strafe() {
        const g = this.groesse, d = this.dunkel;
        let s = 0;
        const zeile = (lies) => {
            let lauf = 1;
            for (let i = 1; i < g; i++) {
                if (lies(i) === lies(i - 1)) {
                    lauf++;
                    if (lauf === 5) s += 3; else if (lauf > 5) s++;
                } else lauf = 1;
            }
            // Regel 3: dunkel-hell-dunkel-dunkel-dunkel-hell-dunkel mit vier hellen davor oder danach
            for (let i = 0; i + 10 < g; i++) {
                const m = [...Array(11)].map((_, k) => lies(i + k));
                const kern = m[4] && !m[5] && m[6] && m[7] && m[8] && !m[9] && m[10];
                const vor = !m[0] && !m[1] && !m[2] && !m[3];
                const kern2 = m[0] && !m[1] && m[2] && m[3] && m[4] && !m[5] && m[6];
                const nach = !m[7] && !m[8] && !m[9] && !m[10];
                if ((kern && vor) || (kern2 && nach)) s += 40;
            }
        };
        for (let y = 0; y < g; y++) zeile(i => d[y][i]);
        for (let x = 0; x < g; x++) zeile(i => d[i][x]);
        for (let y = 0; y < g - 1; y++) {
            for (let x = 0; x < g - 1; x++) {
                const c = d[y][x];
                if (c === d[y][x + 1] && c === d[y + 1][x] && c === d[y + 1][x + 1]) s += 3;
            }
        }
        let dunkle = 0;
        d.forEach(r => r.forEach(m => { if (m) dunkle++; }));
        const k = Math.ceil(Math.abs(dunkle * 20 - g * g * 10) / (g * g)) - 1;
        return s + k * 10;
    }
}

/**
 * Das Raster eines QR-Codes für einen Text: ein Feld von Feldern, true =
 * dunkel. Ohne Ruhezone.
 *
 * @param {string} text
 * @param {'L'|'M'|'Q'|'H'} [stufeName]
 * @returns {boolean[][]}
 */
export function qrRaster(text, stufeName = 'M') {
    const stufe = STUFEN[stufeName];
    const bytes = [...new TextEncoder().encode(String(text))];

    let ver = 1;
    const bitsFuer = v => 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
    while (ver <= 40 && bitsFuer(ver) > datenBytes(ver, stufe) * 8) ver++;
    if (ver > 40) throw new Error('Zu lang für einen QR-Code');

    // Bitfolge: Byte-Modus, Länge, Daten, Abschluss, Füllbytes.
    const kapazitaet = datenBytes(ver, stufe) * 8;
    const bits = [];
    const schreibe = (wert, laenge) => { for (let i = laenge - 1; i >= 0; i--) bits.push((wert >>> i) & 1); };
    schreibe(0b0100, 4);
    schreibe(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(b => schreibe(b, 8));
    schreibe(0, Math.min(4, kapazitaet - bits.length));
    schreibe(0, (8 - bits.length % 8) % 8);
    for (let fuell = 0xEC; bits.length < kapazitaet; fuell ^= 0xEC ^ 0x11) schreibe(fuell, 8);
    const daten = [];
    for (let i = 0; i < bits.length; i += 8) daten.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0));

    const codewoerter = mitFehlerkorrektur(daten, ver, stufe);

    // Die Maske mit den wenigsten Strafpunkten.
    let bestes = null, besteStrafe = Infinity;
    for (let m = 0; m < 8; m++) {
        const r = new Raster(ver);
        r.festeMuster(ver, stufe);
        r.daten(codewoerter);
        r.maskieren(m);
        r.format(stufe, m);
        const s = r.strafe();
        if (s < besteStrafe) { besteStrafe = s; bestes = r; }
    }
    return bestes.dunkel;
}

/**
 * Ein QR-Code als SVG-Text, schwarz auf weiß, mit der vorgeschriebenen
 * Ruhezone von vier Feldern. Skaliert ohne Unschärfe (shape-rendering).
 */
export function qrSvg(text, { stufe = 'M', titel = '' } = {}) {
    const raster = qrRaster(text, stufe);
    const rand = 4;
    const g = raster.length + rand * 2;
    let pfad = '';
    raster.forEach((zeile, y) => zeile.forEach((an, x) => {
        if (an) pfad += `M${x + rand} ${y + rand}h1v1h-1z`;
    }));
    const t = titel ? `<title>${titel.replace(/[<&>"]/g, c => `&#${c.charCodeAt(0)};`)}</title>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g} ${g}" shape-rendering="crispEdges" role="img">${t}`
        + `<rect width="${g}" height="${g}" fill="#fff"/><path d="${pfad}" fill="#000"/></svg>`;
}
