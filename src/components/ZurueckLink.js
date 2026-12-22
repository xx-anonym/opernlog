// Der Zurück-Pfeil oben auf jeder Seite, die nicht in der Leiste unten steht.
//
// Ein neues Mitglied vermisste ihn auf manchen Seiten (14.11.2026). In der
// installierten App gibt es keinen Zurück-Knopf des Browsers, und vom Menü
// aus erreichte Seiten wie Wunschliste oder Freunde hatten keinen eigenen.
// Die fünf Seiten der Leiste (Feed, Opernwerke, Loggen, Tagebuch, eigenes
// Profil) brauchen ihn nicht: zu ihnen kommt man mit einem Tipp.
//
// Zurück heißt: eine Seite zurück in der App. Kam man von außen – ein
// geteilter Link, ein frisch geöffnetes Lesezeichen –, gibt es in der App
// kein "davor"; history.back() verließe sie dann oder täte nichts. Dann
// führt der Pfeil zu einer passenden Seite (ersatz).
//
// Ob es ein "davor" gibt, steht als Tiefe im Verlaufseintrag selbst
// (history.state.opernlogTiefe): jede neue Seite bekommt die Tiefe der
// vorigen plus eins, der erste Eintrag 0. Ein bloßer Zähler der
// Seitenwechsel irrte sich nach Hin und Zurück; die Tiefe stimmt auch nach
// dem Neuladen und mit den Fenstern, die src/zurueckGeste.js in den Verlauf
// legt (sie übernehmen den Zustand, also auch die Tiefe).

const TIEFE = 'opernlogTiefe';

const tiefe = () => {
    const t = Number(history.state?.[TIEFE]);
    return Number.isFinite(t) ? t : null;
};

const tiefeSetzen = (t) => {
    try { history.replaceState({ ...(history.state || {}), [TIEFE]: t }, ''); } catch { /* dann eben ohne */ }
};

let letzte = 0;

/**
 * @param {string} [ersatz]  wohin, wenn es in der App kein "davor" gibt
 * @returns {string} HTML
 */
export function zurueckLink(ersatz = '#/') {
    return `<a href="${ersatz}" class="back-link" data-zurueck>← Zurück</a>`;
}

/** Ob history.back() innerhalb der App bleibt. */
export function zurueckMoeglich() {
    return (tiefe() ?? 0) > 0;
}

/** Einmal beim Start: Tiefe führen und die Pfeile bedienen. */
export function zurueckEinrichten() {
    if (tiefe() === null) {
        verlaufStand.neu(0);
        tiefeSetzen(0);
    }
    letzte = tiefe() ?? 0;
    window.addEventListener('hashchange', () => {
        const t = tiefe();
        // Ohne Tiefe ist der Eintrag neu, sonst kam man vor oder zurück.
        if (t === null) {
            verlaufStand.neu(letzte + 1);
            tiefeSetzen(letzte + 1);
        }
        letzte = tiefe() ?? letzte;
    });
    document.addEventListener('click', (e) => {
        const link = e.target instanceof Element ? e.target.closest('a[data-zurueck]') : null;
        if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        if (!zurueckMoeglich()) return; // der Link selbst führt zum Ersatz
        e.preventDefault();
        history.back();
    });
}

// ── Wie eine Seite zuletzt aussah ───────────────────────────────────────
//
// Der Router baut jede Seite beim Zurückkommen neu. Was man dort eingestellt
// hatte (Suchtext, Reiter, gewähltes Haus, Scrollposition), muss deshalb
// irgendwo stehen. Hier steht es bei dem Eintrag im Verlauf, zu dem es
// gehört: "Zurück" zeigt die Seite, wie man sie verlassen hat; öffnet man
// dieselbe Seite über einen Link neu, beginnt sie frisch und oben (Jonas,
// 22.12.2026). Bis dahin hing die Scrollposition an der Adresse, und ein
// neuer Besuch landete mitten auf der Seite.
//
// Einträge erkennt man an der Tiefe (oben). Sie ist im Verlauf eindeutig:
// legt man auf Tiefe 3 eine neue Seite an, wirft der Browser die alten ab 3
// weg – und neu() hier auch.
//
// Im sessionStorage, nicht nur im Speicher: das iPhone lädt die App nach
// einem kurzen Wechsel in eine andere App oft neu.
//
// Für Aufgeklapptes, das die ganze Sitzung offen bleiben soll, egal wie man
// zur Seite kommt, gibt es sitzungsMenge in src/utils.js.

const STAND_SPEICHER = 'opernlog:verlauf';
// Weiter als so viele Seiten geht niemand zurück.
const HOECHSTENS = 50;

export function verlaufStandAnlegen(umgebung = globalThis) {
    let staende = null;   // { [tiefe]: { weg, werte: { [name]: wert } } }

    const alle = () => {
        if (staende) return staende;
        try { staende = JSON.parse(umgebung.sessionStorage?.getItem(STAND_SPEICHER) || '{}') || {}; } catch { staende = {}; }
        return staende;
    };
    const sichern = () => {
        try { umgebung.sessionStorage?.setItem(STAND_SPEICHER, JSON.stringify(staende)); } catch { /* dann nur im Speicher */ }
    };
    const entfernen = (weg) => {
        for (const t of Object.keys(alle())) if (weg(Number(t))) delete staende[t];
    };

    /** Der Eintrag, auf dem man gerade steht – oder null, wenn er keine Tiefe hat. */
    function hier() {
        const tiefe = umgebung.history?.state?.[TIEFE];
        return Number.isInteger(tiefe) ? { tiefe, weg: umgebung.location?.hash || '#/' } : null;
    }

    return {
        hier,

        /** Ein neuer Eintrag auf dieser Tiefe: was dort und darüber lag, gibt es nicht mehr. */
        neu(tiefe) {
            entfernen(t => t >= tiefe);
            sichern();
        },

        lesen(name, vorgabe = null) {
            const eintrag = hier();
            const stand = eintrag && alle()[eintrag.tiefe];
            return stand && stand.weg === eintrag.weg ? stand.werte[name] ?? vorgabe : vorgabe;
        },

        /** eintrag: nur nötig, wenn man die Seite schon verlässt (Scrollposition). */
        merken(name, wert, eintrag = hier()) {
            if (!eintrag) return;
            const { tiefe, weg } = eintrag;
            if (alle()[tiefe]?.weg !== weg) staende[tiefe] = { weg, werte: {} };
            staende[tiefe].werte[name] = wert;
            entfernen(t => t <= tiefe - HOECHSTENS);
            sichern();
        },

        /** Beim Abmelden. */
        vergessen() {
            staende = {};
            try { umgebung.sessionStorage?.removeItem(STAND_SPEICHER); } catch { /* egal */ }
        },
    };
}

export const verlaufStand = verlaufStandAnlegen();
