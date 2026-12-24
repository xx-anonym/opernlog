// Ton für „Zu spät!“ (ZuSpaet.js): Musik, Gong und Saaltüren.
//
// Alles entsteht im Gerät über Web Audio, wie bei einer Spieluhr – keine
// Tondatei, also auch keine Aufnahme mit eigenen Rechten, und ohne Netz geht
// es genauso. Die Melodie ist der Galopp aus Rossinis Ouvertüre zu "Guillaume
// Tell" (1829, gemeinfrei); das Zwischenspiel ist ein eigenes.
//
// Anfangs ist der Ton aus: niemand soll im Zug davon überrascht werden. Der
// Knopf neben × schaltet ihn ein, das merkt sich das Gerät. Wie bei der Story
// ist die Audio-Sitzung "ambient": der Stummschalter des iPhones gilt, und
// Musik anderer Apps läuft weiter.

const SCHLUESSEL = 'opernlog:zuSpaetTon';

// Viertel je Minute: nach dem ersten, zweiten, dritten Gong und als Zugabe.
export const TEMPI = [132, 150, 168, 178];

// Je Zeile ein Takt aus acht Sechzehnteln: Ton und Länge. Kleine Buchstaben
// liegen eine Oktave höher. Notiert in C, gespielt in E wie das Original.
const GALOPP = [
    'G2 G1 G1 G2 G1 G1', 'c2 d2 e2 G1 G1', 'G2 G1 G1 G2 G1 G1', 'c2 e1 e1 d2 B2',
    'G2 G1 G1 G2 G1 G1', 'c2 d2 e2 c1 e1', 'g5 f1 e1 d1', 'c2 e2 c2 G1 G1',
];
const ZWISCHENSPIEL = [
    'd2 d1 d1 d2 d1 d1', 'g2 f2 d2 B2', 'e2 e1 e1 e2 e1 e1', 'g2 e2 c2 G2',
    'd2 d1 d1 d2 d1 d1', 'g2 f2 d2 B2', 'c1 d1 e1 f1 g1 f1 e1 d1', 'c2 g2 c2 G1 G1',
];
// Die Begleitung, je Takt zwei Viertel: Tonika oder Dominante.
const GALOPP_BASS = ['CC', 'CC', 'CC', 'CG', 'CC', 'CC', 'CG', 'CC'];
const ZWISCHEN_BASS = ['GG', 'GG', 'CC', 'CC', 'GG', 'GG', 'CG', 'CC'];

const TON = { G: 67, A: 69, B: 71, c: 72, d: 74, e: 76, f: 77, g: 79 };
const NACH_E = 4;
const BASS = { C: [48, 43], G: [43, 50] };
const AKKORD = { C: [64, 67], G: [62, 65] };

/** Eine Strophe als Liste, je Sechzehntel die Töne, die dort beginnen. */
function setzen(takte, baesse, oktave = 0) {
    const schritte = [];
    takte.forEach((takt, t) => {
        const zeile = Array.from({ length: 8 }, () => []);
        let ort = 0;
        for (const note of takt.split(' ')) {
            const laenge = Number(note.slice(1));
            zeile[ort].push({ art: 'melodie', hoehe: TON[note[0]] + NACH_E + oktave * 12, laenge });
            ort += laenge;
        }
        if (ort !== 8) throw new Error(`Takt ${t + 1} hat ${ort} Sechzehntel`);
        for (const halb of [0, 1]) {
            const k = baesse[t][halb];
            zeile[halb * 4].push({ art: 'bass', hoehe: BASS[k][halb] + NACH_E, laenge: 2 });
            for (const h of AKKORD[k]) zeile[halb * 4 + 2].push({ art: 'akkord', hoehe: h + NACH_E, laenge: 1 });
        }
        schritte.push(...zeile);
    });
    return schritte;
}

/** Das ganze Stück, das sich wiederholt: Galopp, Galopp eine Oktave höher, Zwischenspiel. */
export const STUECK = [
    ...setzen(GALOPP, GALOPP_BASS),
    ...setzen(GALOPP, GALOPP_BASS, 1),
    ...setzen(ZWISCHENSPIEL, ZWISCHEN_BASS),
];

const frequenz = (hoehe) => 440 * 2 ** ((hoehe - 69) / 12);

function klang(ctx, ziel, form, f, t, laut, dauer) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = form;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(laut, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g).connect(ziel);
    o.start(t);
    o.stop(t + dauer + 0.02);
}

/** Alle Töne eines Sechzehntels anspielen. */
export function schrittSpielen(ctx, ziel, nr, t, sechzehntel) {
    for (const n of STUECK[nr % STUECK.length]) {
        const f = frequenz(n.hoehe);
        if (n.art === 'melodie') {
            const dauer = Math.max(0.24, n.laenge * sechzehntel * 1.5);
            klang(ctx, ziel, 'triangle', f, t, 0.3, dauer);
            klang(ctx, ziel, 'sine', f * 4, t, 0.05, 0.12);     // das Zupfen der Spieluhr
        } else if (n.art === 'bass') klang(ctx, ziel, 'triangle', f, t, 0.26, 0.22);
        else klang(ctx, ziel, 'triangle', f, t, 0.075, 0.1);
    }
}

/** Ein Gongschlag: unharmonische Teiltöne, die hohen verklingen zuerst. */
export function gongSchlagen(ctx, ziel, t) {
    for (const [v, laut, dauer] of [[1, 0.34, 2.8], [1.51, 0.24, 2.3], [2.03, 0.2, 1.9], [2.74, 0.13, 1.3], [3.76, 0.08, 0.8], [5.2, 0.05, 0.4]]) {
        klang(ctx, ziel, 'sine', 146 * v, t, laut, dauer);
    }
}

/** Zwei Türflügel fallen kurz nacheinander ins Schloss. */
export function tuerSchlagen(ctx, ziel, t) {
    const laenge = Math.round(ctx.sampleRate * 0.16);
    const rauschen = ctx.createBuffer(1, laenge, ctx.sampleRate), d = rauschen.getChannelData(0);
    for (let i = 0; i < laenge; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / laenge) ** 3;
    for (const [versatz, laut] of [[0, 0.9], [0.075, 0.6]]) {
        const q = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
        q.buffer = rauschen;
        filter.type = 'lowpass';
        filter.frequency.value = 520;
        g.gain.value = laut;
        q.connect(filter).connect(g).connect(ziel);
        q.start(t + versatz);
        klang(ctx, ziel, 'sine', 92, t + versatz, laut * 0.6, 0.26);
    }
}

function gemerkt() {
    try { return localStorage.getItem(SCHLUESSEL) === 'an'; } catch { return false; }
}

function merken(an) {
    try {
        if (an) localStorage.setItem(SCHLUESSEL, 'an');
        else localStorage.removeItem(SCHLUESSEL);
    } catch { /* dann eben nur für diesmal */ }
}

/** Der Ton eines geöffneten Spiels. Alles hier schweigt, solange er aus ist. */
export function zuSpaetTon() {
    let an = gemerkt();
    let ctx = null, haupt = null, musik = null;
    let laeuft = false, stufe = 0, nr = 0, naechster = 0, uhr = null;
    const sitzung = navigator.audioSession;
    const sitzungVorher = sitzung?.type;

    /** Legt den Ton beim ersten Bedarf an – der ist immer eine Nutzergeste, sonst spielt kein Browser. */
    function bereit() {
        if (!an) return false;
        if (!ctx) {
            const Kontext = window.AudioContext || window.webkitAudioContext;
            if (!Kontext) return false;
            // Wie in der Story (StoryMusik.js) auch bei stumm geschaltetem
            // iPhone: der Ton ist anfangs aus, und wer ihn einschaltet, will
            // ihn hören (Jonas, 24.12.2026). Musik anderer Apps hält dafür an.
            try {
                if (sitzung) sitzung.type = 'playback';
            } catch { /* ältere Browser */ }
            try {
                ctx = new Kontext();
                const grenze = ctx.createDynamicsCompressor();
                haupt = ctx.createGain();
                haupt.gain.value = 0.7;
                musik = ctx.createGain();
                musik.connect(haupt).connect(grenze).connect(ctx.destination);
            } catch {
                ctx = null;
                return false;
            }
        }
        ctx.resume().catch(() => {});
        return true;
    }

    // Ein kleines Stück im Voraus planen: setInterval ist zu ungenau für Musik.
    function planen() {
        const sechzehntel = 15 / TEMPI[stufe];
        while (naechster < ctx.currentTime + 0.2) {
            if (naechster >= ctx.currentTime) schrittSpielen(ctx, musik, nr, naechster, sechzehntel);
            nr++;
            naechster += sechzehntel;
        }
    }

    function musikAn(inSekunden) {
        clearInterval(uhr);
        musik.gain.cancelScheduledValues(ctx.currentTime);
        musik.gain.setValueAtTime(1, ctx.currentTime);
        nr = STUECK.length - 2;                             // mit dem Auftakt
        naechster = ctx.currentTime + inSekunden;
        uhr = setInterval(planen, 50);
        planen();
    }

    function musikAus() {
        clearInterval(uhr);
        uhr = null;
        if (!ctx) return;
        musik.gain.cancelScheduledValues(ctx.currentTime);
        musik.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    }

    /** So viele Schläge, wie es Gongs waren; die Musik tritt so lange zurück. */
    function gong(schlaege) {
        const t = ctx.currentTime + 0.03;
        for (let i = 0; i < schlaege; i++) gongSchlagen(ctx, haupt, t + i * 0.5);
        if (!uhr) return;
        musik.gain.cancelScheduledValues(t);
        musik.gain.setTargetAtTime(0.4, t, 0.04);
        musik.gain.setTargetAtTime(1, t + schlaege * 0.5 + 0.3, 0.25);
    }

    return {
        get an() { return an; },
        start() {
            laeuft = true;
            stufe = 0;
            if (!bereit()) return;
            musikAn(0.55);
            gong(1);
        },
        /** Der nächste Gong: 1 ist der zweite, 2 der dritte. */
        gong(neu) {
            stufe = neu;
            if (bereit()) gong(neu + 1);
        },
        zugabe() { stufe = 3; },
        /** Zusammenstoß: die Musik bricht ab. */
        aus() {
            laeuft = false;
            musikAus();
        },
        tuer() { if (bereit()) tuerSchlagen(ctx, haupt, ctx.currentTime + 0.01); },
        pause() { ctx?.suspend().catch(() => {}); },
        weiter() { bereit(); },
        /** Der Ton-Knopf; pausiert meldet, ob das Spiel gerade steht. */
        umschalten(pausiert = false) {
            an = !an;
            merken(an);
            if (!an) {
                musikAus();
                ctx?.suspend().catch(() => {});
            } else if (bereit()) {
                if (laeuft) musikAn(0.05);
                else gong(1);                               // zur Probe
                if (pausiert) ctx.suspend().catch(() => {});
            }
            return an;
        },
        beenden() {
            musikAus();
            const alt = ctx;
            ctx = null;
            an = false;
            setTimeout(() => {
                alt?.close().catch(() => {});
                try { if (alt && sitzung && sitzungVorher) sitzung.type = sitzungVorher; } catch { /* egal */ }
            }, 200);
        },
    };
}
