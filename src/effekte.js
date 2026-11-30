// Kleine Auftritte an besonderen Stellen (Jonas, 30.11.2026, nach Vorschau):
// Standing Ovation bei fünf Sternen, Vorhang nach dem Speichern, Plakette für
// eine vollständige Sammlung, Pausensekt bei einer neuen Freundschaft,
// Fallblatt-Zahlen, abgerissene Eintrittskarte beim Vormerken, Besetzung wie
// gedruckt, Lichtreflex auf dem Werkplakat, Scheinwerfer auf der 404-Seite.
// Der Gong (Laden) und der Souffleur (leeres Tagebuch) sind reines CSS.
//
// Grundsätze:
//  - Nichts wartet auf eine Animation, außer dem Vorhang, der den
//    Seitenwechsel selbst ist. Alles andere läuft neben der Bedienung her.
//  - Mit "Bewegung reduzieren" gibt es keine davon (effekteAn), das
//    Ergebnis steht dann sofort da.
//  - In automatisierten Läufen (navigator.webdriver, also die Browser-Tests)
//    auch nicht – sonst warteten 480 Tests auf Vorhänge. Ein Test, der eine
//    Animation prüfen will, setzt window.__effekteAn.
//  - Geladen wird diese Datei erst, wenn sie gebraucht wird (import()), nicht
//    beim Start (tests/checks/startModule.test.js).

/** Darf sich gerade etwas bewegen? */
export function effekteAn() {
    try {
        if (window.__effekteAn) return true;
        if (navigator.webdriver) return false;
        return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    } catch {
        return false;
    }
}

const warte = (ms) => new Promise(r => setTimeout(r, ms));
const WEICH = 'cubic-bezier(.2,.7,.3,1)';
const FEDERND = 'cubic-bezier(.3,1.6,.5,1)';

/** Eine Ebene über allem, die Klicks durchlässt; sie räumt sich selbst weg. */
function ebene(klasse = '') {
    const el = document.createElement('div');
    el.className = `effekt-ebene ${klasse}`.trim();
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    return el;
}

/** Ein sichtbares Ziel in der Navigation (unten die Leiste, sonst das Menü). */
function navZiel(hash) {
    const kandidaten = [...document.querySelectorAll(`[data-nav="${hash}"]`)];
    return kandidaten.find(el => el.offsetParent !== null && el.getBoundingClientRect().width > 0) || null;
}

/** Ein Element fliegt im Bogen zum Ziel und wird dabei klein. */
async function fliegen(el, ziel, { drehen = 0, dauer = 800 } = {}) {
    const z = ziel.getBoundingClientRect();
    const q = el.getBoundingClientRect();
    const dx = z.left + z.width / 2 - (q.left + q.width / 2);
    const dy = z.top + z.height / 2 - (q.top + q.height / 2);
    await el.animate([
        { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.2 - 50}px) rotate(${drehen * 0.4}deg) scale(.75)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${drehen}deg) scale(.15)`, opacity: 0.2 },
    ], { duration: dauer, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).finished;
    ziel.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 380, easing: FEDERND });
}

// ── 1 · Fünf Sterne: Standing Ovation ───────────────────────────────────

/** Nach dem Tipp auf den fünften Stern: Scheinwerfer, Rosenblätter, "Bravo!". */
export function standingOvation(sternBereich) {
    if (!effekteAn() || !sternBereich?.isConnected) return;
    const sterne = [...sternBereich.querySelectorAll('.star')];
    sterne.forEach((s, i) => s.animate(
        [{ transform: 'scale(1)', filter: 'none' }, { transform: 'scale(1.45)', filter: 'drop-shadow(0 0 10px rgba(223,192,106,.9))' }, { transform: 'scale(1)', filter: 'none' }],
        { duration: 420, delay: i * 110, easing: FEDERND }));

    const lage = ebene('effekt-ovation');
    const r = sternBereich.getBoundingClientRect();
    const bravo = document.createElement('div');
    bravo.className = 'effekt-bravo';
    bravo.textContent = 'Bravo!';
    bravo.style.top = `${Math.max(12, r.top - 70)}px`;
    lage.appendChild(bravo);
    bravo.animate([
        { opacity: 0, transform: 'translate(-50%, 16px) scale(.6)' },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1.06)', offset: 0.35 },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.75 },
        { opacity: 0, transform: 'translate(-50%, -10px) scale(1)' },
    ], { duration: 1900, delay: 550, easing: WEICH, fill: 'both' });

    const hoehe = window.innerHeight;
    for (let i = 0; i < 22; i++) {
        const b = document.createElement('div');
        b.className = 'effekt-blatt';
        b.style.left = `${Math.random() * 100}%`;
        lage.appendChild(b);
        const x = (Math.random() - 0.5) * 120;
        b.animate([
            { transform: 'translate(0, 0) rotate(0deg)', opacity: 0.95 },
            { transform: `translate(${x}px, ${hoehe * (0.55 + Math.random() * 0.45)}px) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 },
        ], { duration: 1700 + Math.random() * 900, delay: 450 + Math.random() * 400, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
    }
    setTimeout(() => lage.remove(), 3400);
}

// ── 2 · Gespeichert: der Vorhang ────────────────────────────────────────

/**
 * Schließt einen Vorhang, führt wechsel() aus (etwa den Sprung ins Tagebuch)
 * und öffnet ihn wieder. Ohne Bewegung: nur wechsel().
 */
export async function vorhangWechsel(wechsel) {
    if (!effekteAn()) { await wechsel(); return; }
    const lage = ebene('effekt-vorhang');
    lage.innerHTML = '<div class="effekt-vorhang__halb effekt-vorhang__halb--l"></div><div class="effekt-vorhang__halb effekt-vorhang__halb--r"></div>';
    const [l, r] = lage.children;
    const zu = { duration: 520, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' };
    try {
        await Promise.all([
            l.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(0)' }], zu).finished,
            r.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], zu).finished,
        ]);
        await wechsel();
        // Die neue Seite steht erst nach dem nächsten Zeichnen.
        await new Promise(fertig => requestAnimationFrame(() => requestAnimationFrame(fertig)));
        await warte(180);
        const auf = { duration: 640, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' };
        await Promise.all([
            l.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], auf).finished,
            r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], auf).finished,
        ]);
    } finally {
        lage.remove();
    }
}

/** Der gerade gespeicherte Abend im Tagebuch: einmal golden aufleuchten. */
export function eintragHervorheben(visitId) {
    if (!effekteAn() || !visitId) return;
    const eintrag = document.getElementById(`rating-${visitId}`)?.closest('.diary-entry');
    if (!eintrag) return;
    eintrag.scrollIntoView({ block: 'center' });
    eintrag.animate([
        { transform: 'translateY(-18px) scale(1.03)', boxShadow: '0 0 0 2px rgba(223,192,106,.9), 0 0 30px rgba(223,192,106,.5)' },
        { transform: 'translateY(0) scale(1)', boxShadow: '0 0 0 2px rgba(223,192,106,.6), 0 0 18px rgba(223,192,106,.3)', offset: 0.4 },
        { transform: 'none', boxShadow: '0 0 0 0 rgba(223,192,106,0)' },
    ], { duration: 1600, easing: WEICH });
}

// ── 4 · Sammlung komplett: die Plakette ─────────────────────────────────

/** Eine goldene Plakette fällt, ein Glanz läuft darüber. Antippen schließt. */
export function plakette(titel, unterzeile = '') {
    if (!effekteAn()) return;
    const lage = ebene('effekt-buehne');
    lage.innerHTML = `
      <div class="effekt-plakette"><span class="effekt-plakette__innen">★<br><small>Komplett</small></span><span class="effekt-plakette__glanz"></span></div>
      <div class="effekt-buehne__text"><strong></strong><span></span></div>`;
    lage.querySelector('strong').textContent = titel;
    lage.querySelector('.effekt-buehne__text span').textContent = unterzeile;
    const p = lage.querySelector('.effekt-plakette');
    const text = lage.querySelector('.effekt-buehne__text');
    lage.addEventListener('click', () => lage.remove());
    (async () => {
        await lage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'forwards' }).finished;
        await p.animate([
            { transform: 'translateY(-110vh) rotate(-25deg)' },
            { transform: 'translateY(18px) rotate(6deg)', offset: 0.7 },
            { transform: 'translateY(-6px) rotate(-2deg)', offset: 0.85 },
            { transform: 'translateY(0) rotate(0deg)' },
        ], { duration: 1050, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'both' }).finished;
        lage.querySelector('.effekt-plakette__glanz').animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
        await text.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, fill: 'forwards' }).finished;
        await warte(2200);
        if (lage.isConnected) await lage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished;
        lage.remove();
    })().catch(() => lage.remove());
}

// ── 5 · Freundschaft angenommen: Pausensekt ─────────────────────────────

const GLAS = `<svg viewBox="0 0 60 140" class="effekt-glas"><path d="M12 4 L48 4 L44 70 Q30 86 16 70 Z" fill="rgba(240,220,150,.25)" stroke="#dfc06a" stroke-width="2"/><path d="M15 30 L45 30 L43 68 Q30 82 17 68 Z" fill="rgba(240,205,110,.7)"/><line x1="30" y1="80" x2="30" y2="126" stroke="#dfc06a" stroke-width="2"/><path d="M14 132 Q30 124 46 132" stroke="#dfc06a" stroke-width="2" fill="none"/></svg>`;

/** Zwei Gläser stoßen an, Bläschen steigen. */
export function pausensekt(text = 'Ihr seid jetzt befreundet') {
    if (!effekteAn()) return;
    const lage = ebene('effekt-buehne');
    lage.innerHTML = `<div class="effekt-sekt">${GLAS}${GLAS}</div><div class="effekt-buehne__text"><strong></strong></div>`;
    lage.querySelector('strong').textContent = text;
    lage.addEventListener('click', () => lage.remove());
    const [a, b] = lage.querySelectorAll('.effekt-glas');
    (async () => {
        await lage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'forwards' }).finished;
        await Promise.all([
            a.animate([{ transform: 'translateX(-45vw) rotate(0deg)' }, { transform: 'translateX(0) rotate(14deg)' }], { duration: 750, easing: WEICH, fill: 'both' }).finished,
            b.animate([{ transform: 'scaleX(-1) translateX(-45vw) rotate(0deg)' }, { transform: 'scaleX(-1) translateX(0) rotate(14deg)' }], { duration: 750, easing: WEICH, fill: 'both' }).finished,
        ]);
        const sekt = lage.querySelector('.effekt-sekt');
        const funke = document.createElement('span');
        funke.className = 'effekt-funke';
        sekt.appendChild(funke);
        funke.animate([{ opacity: 1, transform: 'translate(-50%, 0) scale(.2)' }, { opacity: 0, transform: 'translate(-50%, 0) scale(2.4)' }], { duration: 500, fill: 'forwards' });
        for (let i = 0; i < 16; i++) {
            const bl = document.createElement('span');
            bl.className = 'effekt-blase';
            bl.style.left = `calc(50% + ${(Math.random() - 0.5) * 80}px)`;
            sekt.appendChild(bl);
            bl.animate([
                { transform: 'translate(0, 0)', opacity: 0 }, { opacity: 1, offset: 0.2 },
                { transform: `translate(${(Math.random() - 0.5) * 30}px, -${110 + Math.random() * 110}px)`, opacity: 0 },
            ], { duration: 1400 + Math.random() * 700, delay: Math.random() * 400, fill: 'both' });
        }
        await lage.querySelector('.effekt-buehne__text').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: 150, fill: 'both' }).finished;
        await warte(1800);
        if (lage.isConnected) await lage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished;
        lage.remove();
    })().catch(() => lage.remove());
}

// ── 6 · Zahlen als Fallblattanzeige ─────────────────────────────────────

const schonGeklappt = new Set();

/**
 * Die Ziffern eines Elements rattern bis zu ihrem Wert hoch, je Sitzung und
 * Schlüssel einmal. Satzzeichen ("4,3") bleiben stehen. Der Text selbst
 * steht danach wieder unverändert im Element.
 */
export async function fallblatt(el, schluessel) {
    if (!effekteAn() || !el || schonGeklappt.has(schluessel)) return;
    const text = el.textContent.trim();
    // Eine Null zählt nicht: das Profil steht zuerst mit leeren Zahlen da und
    // wird neu gezeichnet, sobald die echten kommen – dann soll es rattern.
    if (!/[1-9]/.test(text)) return;
    schonGeklappt.add(schluessel);
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const zellen = [...text].map((z) => {
        const s = document.createElement('span');
        s.setAttribute('aria-hidden', 'true');
        s.className = /\d/.test(z) ? 'fallblatt' : '';
        s.textContent = /\d/.test(z) ? '0' : z;
        el.appendChild(s);
        return { s, ziel: /\d/.test(z) ? Number(z) : null };
    });
    await Promise.all(zellen.filter(z => z.ziel !== null).map(async ({ s, ziel }, i) => {
        const schritte = ziel + 10 * (i === 0 ? 0 : 1);
        for (let n = 1; n <= schritte; n++) {
            s.textContent = String(n % 10);
            s.animate([{ transform: 'rotateX(80deg)', opacity: 0.4 }, { transform: 'rotateX(0)', opacity: 1 }], { duration: 70, easing: 'ease-out' });
            await warte(75);
        }
    }));
    el.textContent = text;
    el.removeAttribute('aria-label');
}

// ── 9 · Vormerken: die Eintrittskarte ───────────────────────────────────

/** Vom Knopf aus reißt ein Kartenabschnitt ab und fliegt zur Startseite. */
export async function ticketAbriss(knopf) {
    if (!effekteAn() || !knopf?.isConnected) return;
    const ziel = navZiel('#/');
    const r = knopf.getBoundingClientRect();
    const lage = ebene();
    const t = document.createElement('div');
    t.className = 'effekt-ticket';
    t.innerHTML = '<span class="effekt-ticket__haupt"></span><span class="effekt-ticket__abriss">Einlass</span>';
    t.style.left = `${r.left + r.width / 2 - 55}px`;
    t.style.top = `${r.top + r.height / 2 - 20}px`;
    lage.appendChild(t);
    const abriss = t.querySelector('.effekt-ticket__abriss');
    try {
        await t.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 200, fill: 'forwards' }).finished;
        await abriss.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-16deg)' }], { duration: 480, easing: 'ease-in-out', fill: 'forwards' }).finished;
        t.querySelector('.effekt-ticket__haupt').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
        if (ziel) await fliegen(abriss, ziel, { drehen: -300, dauer: 820 });
        else await abriss.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-40px) rotate(-40deg)' }], { duration: 500, fill: 'forwards' }).finished;
    } finally {
        lage.remove();
    }
}

// ── 13 · Besetzung wie gedruckt ─────────────────────────────────────────

/** Die Angaben eines Abends erscheinen Zeile für Zeile, wie eingedruckt. */
export function besetzungDrucken(bereich) {
    if (!effekteAn() || !bereich) return;
    const zeilen = [...bereich.querySelectorAll('.credit__label, .credit__value, .besetzung-liste__rolle, .besetzung-liste__name')]
        // Ein Wert, der eine ganze Besetzungsliste trägt, druckt sich Name für Name.
        .filter(el => !(el.classList.contains('credit__value') && el.querySelector('.besetzung-liste')));
    zeilen.forEach((z, i) => z.animate([
        { opacity: 0, transform: 'scale(1.08)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'scale(.98)', filter: 'blur(0)', offset: 0.6 },
        { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' },
    ], { duration: 320, delay: 120 + i * 90, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' }));
}

// ── 16 · Lichtreflex auf dem Werkplakat ─────────────────────────────────

/**
 * Ein goldener Reflex wandert über den Kopf der Werkseite: mit der Maus,
 * mit dem Finger, sonst beim Scrollen. Bewegungssensoren bräuchten auf dem
 * iPhone eine eigene Erlaubnis – das ist der Effekt nicht wert.
 */
export function plakatLicht(kopf) {
    if (!effekteAn() || !kopf) return;
    const reflex = document.createElement('span');
    reflex.className = 'effekt-reflex';
    reflex.setAttribute('aria-hidden', 'true');
    kopf.appendChild(reflex);
    const setzen = (x, y) => { reflex.style.setProperty('--reflex-x', `${x}%`); reflex.style.setProperty('--reflex-y', `${y}%`); };
    const zeiger = (e) => {
        const r = kopf.getBoundingClientRect();
        setzen(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    };
    kopf.addEventListener('pointermove', zeiger, { passive: true });
    let geplant = false;
    const rollen = () => {
        if (geplant) return;
        geplant = true;
        requestAnimationFrame(() => {
            geplant = false;
            if (!kopf.isConnected) { window.removeEventListener('scroll', rollen); return; }
            const r = kopf.getBoundingClientRect();
            const anteil = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
            setzen(30 + anteil * 50, 20 + anteil * 40);
        });
    };
    window.addEventListener('scroll', rollen, { passive: true });
    setzen(35, 25);
}

// ── 17 · 404: der suchende Scheinwerfer ─────────────────────────────────

/** Ein Lichtkegel folgt Maus oder Finger; ohne beides wandert er von selbst. */
export function scheinwerfer(buehne) {
    if (!effekteAn() || !buehne) return;
    const kegel = document.createElement('span');
    kegel.className = 'effekt-kegel effekt-kegel--wandert';
    kegel.setAttribute('aria-hidden', 'true');
    buehne.prepend(kegel);
    const folgen = (e) => {
        const r = buehne.getBoundingClientRect();
        kegel.classList.remove('effekt-kegel--wandert');
        kegel.style.setProperty('--kegel-x', `${e.clientX - r.left}px`);
        kegel.style.setProperty('--kegel-y', `${e.clientY - r.top}px`);
    };
    buehne.addEventListener('pointermove', folgen, { passive: true });
    buehne.addEventListener('pointerdown', folgen, { passive: true });
}
