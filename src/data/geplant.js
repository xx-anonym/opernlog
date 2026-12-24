// Geplante Besuche: Abende, die man sich aus dem Spielplan vorgemerkt hat.
//
// Ein Plan ist { id, operaId, houseId, datum, zeit }. Die Startseite zeigt
// die kommenden; ist ein Abend vorbei und noch nicht geloggt, fragt sie, wie
// er war. Gespeichert werden Pläne privat (geplante_besuche), siehe
// supabase/migrations/geplante_besuche_migration.sql.

const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Aus "2026-11-14" ein Datum um die Mittagszeit – keine Zeitzone verschiebt den Tag. */
const tag = iso => new Date(`${iso}T12:00:00`);
const tageZwischen = (von, bis) => Math.round((tag(bis) - tag(von)) / 86400000);

/** Die kommenden Pläne, der nächste zuerst. Heute zählt dazu. */
export function kommendePlaene(plaene, heute) {
    return (plaene || []).filter(p => p.datum >= heute)
        .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.zeit || '').localeCompare(String(b.zeit || '')));
}

/** Gibt es zu diesem Plan schon einen geloggten Abend – gleiches Werk, Haus, Datum? */
export function erledigt(plan, besuche) {
    return (besuche || []).some(v => v.operaId === plan.operaId && v.houseId === plan.houseId && v.date === plan.datum);
}

/** Vorbei und noch nicht geloggt – der jüngste zuerst. */
export function offenePlaene(plaene, besuche, heute) {
    return (plaene || []).filter(p => p.datum < heute && !erledigt(p, besuche))
        .sort((a, b) => b.datum.localeCompare(a.datum));
}

/** Der Plan, den ein gerade geloggter Abend erfüllt, falls es einen gibt. */
export function planZuBesuch(plaene, besuch) {
    return (plaene || []).find(p => p.operaId === besuch.operaId && p.houseId === besuch.houseId && p.datum === besuch.date) || null;
}

/**
 * Wann, in Worten, für "Wie war …?" und "Demnächst":
 * "heute", "gestern", "morgen", "am Samstag" (innerhalb einer Woche), sonst
 * "am 14. November".
 */
export function wannText(datum, heute) {
    const d = tageZwischen(heute, datum);
    if (d === 0) return 'heute';
    if (d === -1) return 'gestern';
    if (d === 1) return 'morgen';
    const t = tag(datum);
    if (Math.abs(d) < 7) return `am ${WOCHENTAGE[t.getDay()]}`;
    return `am ${t.getDate()}. ${MONATE[t.getMonth()]}`;
}

/**
 * Wie bald ein vorgemerkter Abend ist (seit 24.12.2026): "Heute Abend" (ab
 * 17 Uhr, sonst "Heute"), "Morgen", "In 5 Tagen". Später als in zwei Wochen
 * nichts: "In 73 Tagen" hilft niemandem, da sagt das Datum mehr.
 */
export function baldText(datum, heute, zeit = null) {
    const d = tageZwischen(heute, datum);
    if (d === 0) return String(zeit || '') >= '17' ? 'Heute Abend' : 'Heute';
    if (d === 1) return 'Morgen';
    return d > 1 && d <= 14 ? `In ${d} Tagen` : '';
}

// ── Vormerken von einer öffentlichen Seite aus ──────────────────────────
//
// Seit 23.12.2026 steht auf /haus/…, /oper/… und /stadt/… an jedem Termin
// "Vormerken" (tests/werkzeug/seiten-erzeugen.mjs). Der Verweis führt auf
// #/vormerken/<Werk>/<Haus>/<Datum>/<Uhrzeit>. main.js merkt sich den Abend
// auf dem Gerät und schickt Fremde zur Anmeldung; eingetragen wird er, sobald
// jemand angemeldet ist, egal auf welcher Seite er ankommt – wie bei
// Einladungen und beim Folgen (src/data/folgen.js).

export const VORMERKEN_OFFEN = 'opernlog:vormerken';
export const VORMERKEN_OFFEN_TAGE = 7;

const KENNUNG = /^[\w-]{1,80}$/;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const UHRZEIT = /^\d{1,2}:\d{2}(-\d{1,2}:\d{2})?$/;

/** Nur, was wie ein Abend aussieht: der Verweis kann von überall kommen. */
function alsAbend({ operaId, houseId, datum, zeit } = {}) {
    if (!KENNUNG.test(operaId || '') || !KENNUNG.test(houseId || '') || !DATUM.test(datum || '')) return null;
    if (Number.isNaN(tag(datum).getTime())) return null;
    return { operaId, houseId, datum, zeit: UHRZEIT.test(zeit || '') ? zeit : null };
}

/** Der Abend aus "tosca/semperoper/2027-01-02/19:00-22:30" – oder null. */
export function abendAusWeg(weg) {
    try {
        const [operaId, houseId, datum, zeit] = String(weg || '').split('/').map(decodeURIComponent);
        return alsAbend({ operaId, houseId, datum, zeit });
    } catch {
        return null;
    }
}

export function vormerkungMerken(abend, { umgebung = globalThis, jetzt = Date.now() } = {}) {
    try { umgebung.localStorage?.setItem(VORMERKEN_OFFEN, JSON.stringify({ ...abend, seit: jetzt })); } catch { /* ohne Speicher: nach der Anmeldung neu tippen */ }
}

export function vormerkungVergessen({ umgebung = globalThis } = {}) {
    try { umgebung.localStorage?.removeItem(VORMERKEN_OFFEN); } catch { /* egal */ }
}

/** Der wartende Abend: höchstens sieben Tage lang, und nur, solange er nicht vorbei ist. */
export function offeneVormerkung(heute, { umgebung = globalThis, jetzt = Date.now() } = {}) {
    try {
        const wert = JSON.parse(umgebung.localStorage?.getItem(VORMERKEN_OFFEN) || 'null');
        if (!wert) return null;
        const abend = alsAbend(wert);
        if (!abend || abend.datum < heute || !(jetzt - Number(wert.seit) < VORMERKEN_OFFEN_TAGE * 86400000)) {
            vormerkungVergessen({ umgebung });
            return null;
        }
        return abend;
    } catch {
        return null;
    }
}
