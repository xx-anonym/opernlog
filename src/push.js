// Push-Mitteilungen auf diesem Gerät: kann der Browser sie, sind sie an,
// und das Ein- und Ausschalten.
//
// Die Oberfläche steht in components/Mitteilungen.js, der Versand auf dem
// Server (supabase/functions/push-senden). Alles, was hier den Browser
// anfasst, bekommt ihn als "umgebung" hinein – so lässt es sich ohne echten
// Push-Dienst prüfen.

import * as sb from './store/supabase.js';

/**
 * Was dieses Gerät kann:
 *
 *   'unmoeglich'   kein Push in diesem Browser – der Bereich bleibt weg
 *   'installieren' iPhone oder iPad im Safari-Tab: Push gibt es dort erst,
 *                  wenn OpernLog auf dem Home-Bildschirm liegt
 *   'verweigert'   in den Einstellungen des Geräts blockiert
 *   'bereit'       lässt sich einschalten (oder ist es schon)
 */
export function pushZustand(umgebung = globalThis) {
    const nav = umgebung.navigator || {};
    const ios = /iPad|iPhone|iPod/.test(nav.userAgent || '')
        // iPadOS gibt sich als Mac aus; verraten wird es durch den Touchscreen.
        || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
    const installiert = nav.standalone === true
        || !!umgebung.matchMedia?.('(display-mode: standalone)')?.matches;

    const kannPush = 'serviceWorker' in nav && 'PushManager' in umgebung && 'Notification' in umgebung;
    if (!kannPush) return ios && !installiert ? 'installieren' : 'unmoeglich';
    if (umgebung.Notification.permission === 'denied') return 'verweigert';
    return 'bereit';
}

/** Der öffentliche VAPID-Schlüssel (base64url) als Bytes für subscribe(). */
export function schluesselZuBytes(b64u) {
    const b64 = String(b64u).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return Uint8Array.from(bin, c => c.charCodeAt(0));
}

function gleicheBytes(a, b) {
    if (!a || !b) return false;
    const x = new Uint8Array(a), y = new Uint8Array(b);
    return x.length === y.length && x.every((v, i) => v === y[i]);
}

/** Das Abo, wie die Datenbank es erwartet. */
function aboDaten(abo) {
    const j = abo.toJSON();
    return { endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth };
}

async function registrierung(umgebung) {
    return umgebung.navigator.serviceWorker.ready;
}

const STANDARD = {
    schluessel: () => sb.pushSchluessel(),
    speichern: (abo) => sb.pushAboSpeichern(abo),
    loeschen: (endpoint) => sb.pushAboLoeschen(endpoint),
};

// ── An bleibt an ─────────────────────────────────────────────────────────
//
// Jonas, 4.12.2026: "Wer einmal Push-Mitteilungen erlaubt, für den sollen
// sie grundsätzlich an bleiben. Bis er sie wirklich in den Einstellungen
// ausschaltet." Bis dahin schaltete die App sie an drei Stellen selbst ab:
//   - Beim Abmelden kündigte sie das Abo im Browser; nach dem nächsten
//     Anmelden waren Mitteilungen aus.
//   - Scheiterte das Ablegen in der Datenbank, zeigten die Einstellungen
//     "ausgeschaltet", obwohl das Abo bestand.
//   - Ersetzte der Browser das Abo von sich aus, holte niemand es zurück.
// Seitdem merkt sich das Gerät den Wunsch (GEWOLLT). Nur der Knopf
// "Ausschalten" nimmt ihn zurück. Abmelden entfernt das Abo nur aus der
// Datenbank; beim nächsten Anmelden legt die App es wieder ab (pushAn beim
// Start, aus main.js) und erneuert es, wenn es im Browser fehlt.

const GEWOLLT = 'opernlog:mitteilungenGewollt';
// Wann welches Abo zuletzt abgelegt wurde: beim Start höchstens einmal am Tag.
const ABGELEGT = 'opernlog:pushAbgelegt';
const TAG = 24 * 3600 * 1000;

/** localStorage lesen (wert weggelassen), setzen oder löschen (null). Ohne Speicher: nichts. */
function merker(umgebung, schluessel, wert) {
    try {
        const speicher = umgebung.localStorage;
        if (!speicher) return null;
        if (wert === undefined) return speicher.getItem(schluessel);
        if (wert === null) speicher.removeItem(schluessel);
        else speicher.setItem(schluessel, wert);
    } catch {
        // Privates Fenster oder voll: dann eben ohne Merker.
    }
    return null;
}

function frischAbgelegt(umgebung, endpoint, jetzt) {
    try {
        const m = JSON.parse(merker(umgebung, ABGELEGT) || 'null');
        return m?.endpoint === endpoint && jetzt - m.am < TAG;
    } catch {
        return false;
    }
}

/**
 * Sind Mitteilungen auf diesem Gerät an? Wenn ja, wird das Abo bei der
 * Gelegenheit noch einmal abgelegt: es kann in der Datenbank fehlen, etwa weil
 * man sich ab- und wieder angemeldet hat oder der Push-Dienst es verworfen
 * hat. Fehlt es im Browser, obwohl Mitteilungen gewollt sind, wird es
 * erneuert – ohne Frage, die Erlaubnis besteht ja.
 *
 * Scheitert nur das Ablegen, sind Mitteilungen trotzdem an: das Abo ist da,
 * und beim nächsten Start wird es wieder versucht.
 *
 * @param {object} [o]
 * @param {boolean} [o.wiederherstellen]  ein fehlendes Abo erneuern (nicht beim Umzug)
 * @param {boolean} [o.selten]  nicht ablegen, wenn dasselbe Abo heute schon abgelegt wurde (beim Start)
 */
export async function pushAn({ umgebung = globalThis, dienste = {}, wiederherstellen = true, selten = false, jetzt = Date.now() } = {}) {
    const d = { ...STANDARD, ...dienste };
    if (pushZustand(umgebung) !== 'bereit' || umgebung.Notification.permission !== 'granted') return false;
    const reg = await registrierung(umgebung);
    let abo = await reg.pushManager.getSubscription();
    if (abo) {
        // Auch wer vor dem 4.12.2026 eingeschaltet hat, gilt damit als gewollt.
        merker(umgebung, GEWOLLT, '1');
    } else if (wiederherstellen && merker(umgebung, GEWOLLT) === '1') {
        try {
            const s = schluesselZuBytes(await d.schluessel());
            abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: s });
        } catch (e) {
            console.warn('[Push] Abo ließ sich nicht erneuern', e);
            return false;
        }
    }
    if (!abo) return false;
    const daten = aboDaten(abo);
    if (selten && frischAbgelegt(umgebung, daten.endpoint, jetzt)) return true;
    try {
        await d.speichern(daten);
        merker(umgebung, ABGELEGT, JSON.stringify({ endpoint: daten.endpoint, am: jetzt }));
    } catch (e) {
        console.warn('[Push] Abo nicht abgelegt, beim nächsten Start wieder', e);
    }
    return true;
}

/**
 * Schaltet Mitteilungen ein. Muss aus einem Tippen heraus aufgerufen werden:
 * Safari fragt sonst gar nicht erst nach der Erlaubnis.
 *
 * @param {string} [schluessel]  vorab geholter VAPID-Schlüssel. Vorab, weil
 *   Safari die Erlaubnisfrage nur unmittelbar nach dem Tippen stellt – ein
 *   Netzaufruf dazwischen kann das Tippen "verbrauchen".
 * @returns {Promise<'an'|'aus'|'verweigert'>}
 */
export async function pushEinschalten({ schluessel, umgebung = globalThis, dienste = {} } = {}) {
    const d = { ...STANDARD, ...dienste };
    const erlaubnis = await umgebung.Notification.requestPermission();
    if (erlaubnis === 'denied') return 'verweigert';
    if (erlaubnis !== 'granted') return 'aus';

    const s = schluesselZuBytes(schluessel || await d.schluessel());
    const reg = await registrierung(umgebung);
    let abo = await reg.pushManager.getSubscription();
    // Ein altes Abo mit einem anderen Schlüssel taugt nicht: der Push-Dienst
    // nähme unsere Mitteilungen dafür nicht an.
    if (abo && !gleicheBytes(abo.options?.applicationServerKey, s)) {
        await abo.unsubscribe();
        abo = null;
    }
    if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: s });
    const daten = aboDaten(abo);
    await d.speichern(daten);
    merker(umgebung, GEWOLLT, '1');
    merker(umgebung, ABGELEGT, JSON.stringify({ endpoint: daten.endpoint, am: Date.now() }));
    return 'an';
}

/**
 * Schaltet Mitteilungen auf diesem Gerät aus – im Browser und in der
 * Datenbank. Nur der Knopf "Ausschalten" (und der Umzug) ruft das; danach
 * bleiben sie aus, bis man sie wieder einschaltet.
 */
export async function pushAusschalten({ umgebung = globalThis, dienste = {} } = {}) {
    const d = { ...STANDARD, ...dienste };
    const reg = await registrierung(umgebung);
    const abo = await reg.pushManager.getSubscription();
    merker(umgebung, GEWOLLT, null);
    merker(umgebung, ABGELEGT, null);
    if (!abo) return;
    const { endpoint } = aboDaten(abo);
    await d.loeschen(endpoint);
    await abo.unsubscribe();
}

/**
 * Beim Abmelden: das Gerät soll dem abgemeldeten Konto nichts mehr zeigen.
 * Dafür genügt es, das Abo aus der Datenbank zu nehmen. Im Browser bleibt es
 * (seit 4.12.2026): nach dem nächsten Anmelden legt pushAn es wieder ab, und
 * Mitteilungen sind ohne Zutun wieder an.
 *
 * Scheitert das, wird trotzdem abgemeldet – deshalb schluckt diese Funktion
 * jeden Fehler.
 */
export async function pushBeimAbmelden({ umgebung = globalThis, dienste = {} } = {}) {
    const d = { ...STANDARD, ...dienste };
    try {
        if (pushZustand(umgebung) !== 'bereit') return;
        const reg = await Promise.race([
            registrierung(umgebung),
            new Promise(fertig => setTimeout(() => fertig(null), 2000)),
        ]);
        if (!reg) return;
        const abo = await reg.pushManager.getSubscription();
        if (!abo) return;
        // Zuerst vergessen, dass es abgelegt ist: das nächste Anmelden soll
        // es sofort wieder ablegen, nicht erst morgen.
        merker(umgebung, ABGELEGT, null);
        await d.loeschen(aboDaten(abo).endpoint);
    } catch (e) {
        console.warn('[Push] Abmelden: Abo nicht entfernt', e);
    }
}

// ── Die Frage beim ersten Anmelden ──────────────────────────────────────

const GEFRAGT = 'opernlog:mitteilungenGefragt';
const NEU_TAGE = 30;

/**
 * Soll dieses Gerät jetzt fragen, ob Mitteilungen gewünscht sind?
 *
 * Nur bei neuen Konten (höchstens 30 Tage alt), nur einmal pro Gerät, und nur
 * wenn die Frage etwas bewirken kann: Push möglich, noch nie beantwortet,
 * nicht schon eingeschaltet. Das iPhone im Safari-Tab fragt deshalb nicht –
 * dort steht der Hinweis aufs Installieren, und gefragt wird beim ersten
 * Anmelden in der installierten App. Die hat ihren eigenen Speicher und
 * damit ihr eigenes "schon gefragt".
 *
 * @param {object} o
 * @param {string} o.profilErstellt  created_at des Profils
 * @param {boolean} [o.nachUmzug]    unter der alten Adresse waren Mitteilungen
 *   an (src/umzug.js): dann auch für ältere Konten fragen – die Erlaubnis
 *   gehört zur Adresse und muss unter opernlog.de neu erteilt werden.
 */
export function mitteilungenFrageFaellig({ umgebung = globalThis, profilErstellt, jetzt = Date.now(), nachUmzug = false } = {}) {
    if (pushZustand(umgebung) !== 'bereit') return false;
    if (umgebung.Notification.permission !== 'default') return false;
    const erstellt = Date.parse(profilErstellt || '');
    if (!nachUmzug && (!Number.isFinite(erstellt) || jetzt - erstellt > NEU_TAGE * 24 * 3600 * 1000)) return false;
    try {
        if (umgebung.localStorage?.getItem(GEFRAGT)) return false;
    } catch {
        // Ohne Speicher lieber nicht fragen: sonst käme die Frage bei jedem Start.
        return false;
    }
    return true;
}

/** Die Frage ist beantwortet – auf diesem Gerät nicht noch einmal stellen. */
export function mitteilungenFrageErledigt(umgebung = globalThis) {
    try {
        umgebung.localStorage?.setItem(GEFRAGT, new Date().toISOString());
    } catch {
        // siehe oben
    }
}
