// „Zu spät!“ – die Regeln des kleinen Laufspiels, ohne Bild und ohne Browser.
//
// Ein Besucher rennt durchs Foyer, der Gong läuft. Gemessen wird in
// Einheiten: Der Läufer ist 78 hoch, 45 sind ein Meter, der Boden liegt bei 0.
// Alles hier ist rechnerisch und mit eigenem Zufall prüfbar; gezeichnet wird
// in ZuSpaet.js.

export const METER = 45;
export const LAEUFER = { breite: 26, hoehe: 78 };
export const SPRUNG = { kraft: 640, schwere: 2000, abbruch: 260, mindest: 0.07, vorlauf: 0.12 };

/** Ab wie vielen Metern der Gong schlägt, und wo der Platz im Saal wartet. */
export const GONGS = [0, 100, 250];
export const PLATZ = 500;

// unten: hängt von oben, der Läufer passt nur ungesprungen darunter durch.
export const HINDERNISSE = {
    opernglas: { b: 28, h: 16, ab: 0 },
    hefte: { b: 36, h: 26, ab: 0 },
    geige: { b: 64, h: 24, ab: 0 },
    tisch: { b: 38, h: 50, ab: 0 },
    kordel: { b: 66, h: 40, ab: 1 },
    garderobe: { b: 46, h: 62, ab: 1 },
    leuchter: { b: 76, unten: 102, ab: 2 },
};

/** Lauftempo in Einheiten je Sekunde: Stufe je Gong, nach dem Platz immer weiter. */
export function tempoBei(meter) {
    const stufe = meter < GONGS[1] ? 280 + meter * 0.2 : meter < GONGS[2] ? 345 + (meter - 100) * 0.15 : 415 + (meter - 250) * 0.18;
    return Math.min(580, stufe);
}

export function neuesSpiel({ sicht = 520, zufall = Math.random } = {}) {
    return { phase: 'start', sicht, zufall, zeit: 0, weg: 0, tempo: 0, y: 0, vy: 0, wunsch: -1, absprung: 0, haelt: false, gong: 0, amPlatz: false, hindernisse: [], naechstes: 1.4, letztes: null, grund: null };
}

export const meter = (s) => Math.floor(s.weg / METER);

export function springen(s) { s.wunsch = s.zeit; s.haelt = true; }
export function loslassen(s) { s.haelt = false; }

function naechstesHindernis(s) {
    const arten = Object.keys(HINDERNISSE).filter(a => HINDERNISSE[a].ab <= s.gong && a !== s.letztes);
    const art = arten[Math.floor(s.zufall() * arten.length)];
    s.letztes = art;
    s.hindernisse.push({ art, x: s.sicht + 60, ...HINDERNISSE[art] });
    // Der Abstand ist eine Zeit, keine Strecke: so bleibt jeder Sprung schaffbar.
    const eng = [1.15, 1.02, 0.95][s.gong];
    s.naechstes = eng + s.zufall() * (s.gong === 2 ? 0.75 : 1) + (art === 'leuchter' || art === 'kordel' ? 0.1 : 0);
}

const LAEUFER_X = 84;
export const laeuferX = () => LAEUFER_X;

/** Berührt der Läufer etwas? Mit etwas Nachsicht an allen Kanten. */
export function beruehrt(s, h) {
    const links = LAEUFER_X - LAEUFER.breite / 2 + 5, rechts = LAEUFER_X + LAEUFER.breite / 2 - 3;
    if (h.x + 5 >= rechts || h.x + h.b - 5 <= links) return false;
    return h.unten ? s.y + LAEUFER.hoehe - 4 > h.unten : s.y < h.h - 5;
}

/** Ein Rechenschritt. Gibt zurück, was dabei geschah: 'gong', 'platz', 'aus' oder null. */
export function schritt(s, dt) {
    if (s.phase !== 'laeuft') return null;
    s.zeit += dt;
    const m = s.weg / METER;
    s.tempo += (tempoBei(m) - s.tempo) * Math.min(1, dt * 3);
    // Dasselbe Tempo auf jedem Bildschirm: so ist ein Meter am Handy und am
    // Laptop gleich schwer. Breitere Bildschirme sehen nur weiter voraus.
    const vor = s.tempo * dt;
    s.weg += vor;

    if (s.y <= 0 && s.wunsch >= 0 && s.zeit - s.wunsch <= SPRUNG.vorlauf) { s.vy = SPRUNG.kraft; s.wunsch = -1; s.absprung = s.zeit; }
    // Auch ein blitzschnelles Tippen trägt über die niedrigen Sachen.
    if (s.vy > SPRUNG.abbruch && !s.haelt && s.zeit - s.absprung >= SPRUNG.mindest) s.vy = SPRUNG.abbruch;
    if (s.y > 0 || s.vy > 0) {
        s.y += s.vy * dt;
        s.vy -= SPRUNG.schwere * dt;
        if (s.y <= 0) { s.y = 0; s.vy = 0; }
    }

    for (const h of s.hindernisse) h.x -= vor;
    if (s.hindernisse[0]?.x < -120) s.hindernisse.shift();
    s.naechstes -= dt;
    if (s.naechstes <= 0) naechstesHindernis(s);

    const treffer = s.hindernisse.find(h => beruehrt(s, h));
    if (treffer) { s.phase = 'aus'; s.grund = treffer.art; return 'aus'; }
    const jetzt = s.weg / METER;
    if (s.gong < 2 && jetzt >= GONGS[s.gong + 1]) { s.gong++; return 'gong'; }
    if (!s.amPlatz && jetzt >= PLATZ) { s.amPlatz = true; return 'platz'; }
    return null;
}
