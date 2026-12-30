// Utility functions shared across OpernLog

import { geraetArt } from './installHinweis.js';
import { SUPPORT_ADRESSE } from './config.js';
import { VERSION } from './version.js';

/**
 * Baut den Hintergrund für Karten- und Kopfbilder aus drei Ebenen:
 * Abdunklung, Foto, farbiger Verlauf.
 *
 * Der Verlauf liegt unter dem Foto statt in einem else-Zweig. Scheitert das
 * Laden – Netz weg, Host blockiert, Bild verschwunden – malt die Foto-Ebene
 * einfach nichts und der Verlauf wird sichtbar. Vorher stand der Verlauf im
 * else-Zweig einer Bedingung, die prüfte, ob eine URL existiert; da alle
 * Einträge eine haben, war er unerreichbar und an der Stelle blieb ein
 * schwarzes Loch.
 *
 * @param {string} url         Bild-URL (darf leer sein)
 * @param {string} fallback    CSS-Verlauf, z.B. linear-gradient(...)
 * @param {string} scrim       Farbstopps der Abdunklung über dem Bild
 * @param {{x: number, y: number}} [ausschnitt]  welcher Teil des Bildes zu
 *                             sehen ist, in Prozent (siehe bildPosition)
 */
export function coverBackground(url, fallback, scrim = 'rgba(0,0,0,0.15), rgba(20,24,28,0.85)', ausschnitt) {
    const layers = [];
    if (scrim) layers.push(`linear-gradient(to bottom, ${scrim})`);
    if (url) layers.push(`url('${cssUrl(url)}')`);
    layers.push(fallback);
    return `background-image: ${layers.join(', ')}; background-size: cover; background-position: ${bildPosition(ausschnitt)};`;
}

/**
 * Der Bildausschnitt als Wert für background-position.
 *
 * Ein Admin legt ihn fest (bild_ausschnitte in der Datenbank); fehlt er, ist
 * es die Mitte. Die Zahlen kommen aus der Datenbank und landen in einem
 * style-Attribut – deshalb hier als Zahlen gelesen und auf 0 bis 100
 * begrenzt, nie als Text durchgereicht. Die Verläufe darüber und darunter
 * füllen die Fläche ganz aus; für sie spielt die Position keine Rolle.
 */
export function bildPosition(ausschnitt) {
    const prozent = (w) => {
        const n = Number(w);
        return Number.isFinite(n) ? Math.round(Math.min(100, Math.max(0, n)) * 10) / 10 : 50;
    };
    if (!ausschnitt) return 'center';
    return `${prozent(ausschnitt.x)}% ${prozent(ausschnitt.y)}%`;
}

// Nur die Zeichen maskieren, die url('...') aufbrechen könnten. Bewusst kein
// encodeURI: die Wikimedia-Adressen sind bereits prozentkodiert und würden
// dabei ein zweites Mal kodiert.
function cssUrl(url) {
    return String(url).replace(/['"()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'));
}

/**
 * Escapes HTML special characters to prevent XSS attacks.
 * Use this for ALL user-generated content before inserting into innerHTML.
 */
/**
 * Verzögerung für das Einblenden einer Karte in einer langen Liste.
 *
 * Gestaffelt wird nur das erste Bildschirmfoto voll – danach ist die
 * Verzögerung gedeckelt. Ungedeckelt war sie der Grund, warum die Rückkehr in
 * eine Liste "lange lud": bei 106 Werken startete die letzte Karte nach 3,2
 * Sekunden, und wer an Position 12000 zurückkam, sah dort gemessen 1,9
 * Sekunden lang nichts. Karten unterhalb des sichtbaren Bereichs haben von der
 * Staffelung ohnehin nichts – dort ist längst niemand mehr, wenn sie an die
 * Reihe kommen.
 *
 * @param {number} i        Position in der Liste
 * @param {number} schritt  Abstand zwischen zwei Karten in Sekunden
 * @param {number} maxIndex ab hier laufen alle gemeinsam los
 * @returns {string}        Wert für style.animationDelay
 */
export function einblendVerzoegerung(i, schritt = 0.03, maxIndex = 10) {
    return `${(Math.min(i, maxIndex) * schritt).toFixed(2)}s`;
}

const MONATE_KURZ = ['Jan.', 'Feb.', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];

/**
 * Ein Besuchsdatum als "4. Jan. 2026".
 *
 * Über einen regulären Ausdruck und nicht über new Date(): "2026-01-04" gilt
 * als UTC-Mitternacht, und getDate() liefert daraus westlich von Greenwich den
 * dritten Januar. Ein Besuchsdatum hat keine Uhrzeit und keine Zeitzone – es
 * soll überall dastehen, wie es eingetragen wurde.
 *
 * @param {string} wert Datum als JJJJ-MM-TT
 * @returns {string} leer, wenn sich nichts lesen lässt
 */
export function datumKurz(wert) {
    const m = String(wert || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return `${Number(m[3])}. ${MONATE_KURZ[Number(m[2]) - 1]} ${m[1]}`;
}

/** Heute als JJJJ-MM-TT in Ortszeit – toISOString() läge nach 22 Uhr schon beim nächsten Tag. */
export function heuteIso(jetzt = new Date()) {
    return `${jetzt.getFullYear()}-${String(jetzt.getMonth() + 1).padStart(2, '0')}-${String(jetzt.getDate()).padStart(2, '0')}`;
}

/**
 * Ein Text in den Formen, in denen er gesucht wird: klein, ohne Akzente, ß
 * als ss. Umlaute zweimal, weil beides getippt wird – "Zauberflote" mit
 * weggelassenen Punkten und "Zauberfloete" umschrieben.
 */
export function suchFormen(text) {
    const klein = String(text ?? '').toLowerCase().replace(/ß/g, 'ss');
    const ohneAkzent = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return [ohneAkzent(klein), ohneAkzent(klein.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'))];
}

/**
 * Steckt die Anfrage in einem der Felder? Groß und klein, Akzente und
 * Umlaute spielen keine Rolle: "zurich" findet Zürich, "Hansel" wie
 * "Haensel" findet Hänsel und Gretel. Eine leere Anfrage passt immer.
 */
export function passtZurSuche(anfrage, ...felder) {
    const [q] = suchFormen(String(anfrage ?? '').trim());
    if (!q) return true;
    return felder.some(f => f && suchFormen(f).some(form => form.includes(q)));
}

/**
 * Kleine Marke für einen Besuch, der noch auf dem Gerät wartet (ohne Netz
 * geloggt, siehe store.addVisit). Lehnte der Server ihn ab, steht der Grund
 * dabei – dann lässt er sich korrigieren oder löschen.
 */
export function ausstehendMarke(visit) {
    if (!visit?.ausstehend) return '';
    return visit.uebertragungsfehler
        ? `<span class="ausstehend-marke ausstehend-marke--fehler">Nicht übertragen: ${escapeHTML(visit.uebertragungsfehler)}</span>`
        : '<span class="ausstehend-marke">Wartet auf Netz</span>';
}

/**
 * Ein mailto-Link an support@, für Feedback und Fehler (seit 17.11.2026).
 * Bewusst eine Mail aus dem eigenen Mailprogramm statt eines Formulars:
 * kein neuer Datenspeicher, und man sieht genau, was man schickt.
 *
 * Unten im Text stehen Version, Seite und Gerät – das ist fast immer die
 * erste Rückfrage. Bei einem Fehler auch die Meldung, die zu sehen war.
 */
export function supportMailLink({ fehler = '', umgebung = globalThis } = {}) {
    const zeilen = [
        fehler ? 'Was hast du gerade gemacht?' : '',
        '', '', '---',
        ...(fehler ? [`Fehler: ${fehler}`] : []),
        `Version: ${VERSION}`,
        `Seite: ${umgebung.location?.hash || '#/'}`,
        `Gerät: ${String(umgebung.navigator?.userAgent || '?').slice(0, 200)}`,
    ];
    const betreff = fehler ? 'OpernLog: Fehler' : 'OpernLog: Feedback';
    return `mailto:${SUPPORT_ADRESSE}?subject=${encodeURIComponent(betreff)}`
        + `&body=${encodeURIComponent(zeilen.join('\r\n'))}`;
}

/** Das Ereignis, auf das main.js nach dem Abmelden die Oberfläche neu baut. */
export const ABGEMELDET = 'opernlog:abgemeldet';

/**
 * Nach dem Abmelden (und nach "Konto löschen"): zur Anmeldung, ohne die
 * Seite neu zu laden. Bis 17.11.2026 lud die App hier neu, damit vom alten
 * Konto nichts im Speicher blieb. Man sah dabei die Anmeldung, dann einen
 * dunklen Moment oder den Ladebildschirm, dann wieder die Anmeldung. Was
 * vom Konto im Speicher liegt, räumen jetzt store.logout() und
 * App.nachAbmeldung() in main.js auf.
 */
export function nachDemAbmelden(umgebung = globalThis) {
    umgebung.dispatchEvent(new Event(ABGEMELDET));
}

/**
 * Eine Zahl mit deutschem Dezimalkomma: 4.5 → "4,5". Für Bewertungen und
 * Schnitte überall in der App (bis 25.11.2026 stand mal "4,3", mal "4.5").
 * Nimmt auch Zeichenketten ("4.5" aus der Datenbank); Unbrauchbares wird "".
 */
export function kommazahl(n, stellen = 1) {
    const z = typeof n === 'number' ? n : parseFloat(n);
    return Number.isFinite(z) ? z.toFixed(stellen).replace('.', ',') : '';
}

/**
 * Eine Menge, die für diese Sitzung im sessionStorage liegt: für alles
 * Aufgeklappte, das nach "Zurück" noch offen sein soll. Ein Set im Speicher
 * reichte nicht – lädt das iPhone die App neu (etwa nach einem kurzen
 * Wechsel in eine andere App), war es leer und alles wieder zu (Jonas,
 * 18.12.2026, "Aktuelle Termine"). Ohne sessionStorage gilt nur der Speicher.
 */
export function sitzungsMenge(schluessel, speicher = globalThis.sessionStorage) {
    let werte;
    try { werte = new Set(JSON.parse(speicher?.getItem(schluessel) || '[]')); } catch { werte = new Set(); }
    const sichern = () => {
        try { speicher?.setItem(schluessel, JSON.stringify([...werte])); } catch { /* dann nur im Speicher */ }
    };
    return {
        has: (wert) => werte.has(wert),
        add: (wert) => { werte.add(wert); sichern(); },
        delete: (wert) => { werte.delete(wert); sichern(); },
    };
}

/**
 * Hält in `menge` (sitzungsMenge) fest, welche <details> unter `wurzel`
 * offen sind. Es zählen nur die mit data-merken="<Kennung>"; `open` setzt
 * die Seite beim Bauen selbst, wenn die Kennung in der Menge steht.
 */
export function aufgeklapptMerken(wurzel, menge) {
    // toggle steigt nicht auf, deshalb in der Fangphase.
    wurzel.addEventListener('toggle', (e) => {
        const kennung = e.target.dataset?.merken;
        if (!kennung) return;
        if (e.target.open) menge.add(kennung);
        else menge.delete(kennung);
    }, true);
}

export function escapeHTML(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Kopiert Text in die Zwischenablage und meldet, ob es geklappt hat.
 *
 * Die Zwischenablage-API scheitert regelmäßig: in unsicheren Kontexten, ohne
 * Nutzergeste (Safari), bei verweigerter Berechtigung. Vorher hing der Aufruf
 * an einem .then() ohne .catch – schlug er fehl, passierte schlicht nichts und
 * der Nutzer stand ohne Rückmeldung da.
 *
 * Als Rückfallebene wird der Text im übergebenen Feld markiert, damit man ihn
 * von Hand kopieren kann.
 *
 * @param {string} text
 * @param {HTMLInputElement} [inputEl]  Feld, dessen Inhalt notfalls markiert wird
 * @returns {Promise<boolean>}
 */
export async function copyToClipboard(text, inputEl) {
    try {
        if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        console.error('[Zwischenablage] Kopieren fehlgeschlagen', e);
        if (inputEl) {
            inputEl.focus();
            inputEl.select();
        }
        return false;
    }
}

// ── Standort ──────────────────────────────────────────────
//
// Wird für die Vorauswahl des nächstgelegenen Opernhauses beim Loggen
// gebraucht. Zwei Eigenheiten bestimmen den Aufbau:
//
// 1. getCurrentPosition öffnet einen Berechtigungsdialog und kann Sekunden
//    dauern. Deshalb wird die letzte bekannte Position gespeichert: beim
//    nächsten Mal steht die Vorauswahl sofort, auch offline.
// 2. Eine einmal verweigerte Berechtigung soll nicht bei jedem Öffnen des
//    Formulars erneut erfragt werden. Chrome liefert das über die
//    Permissions-API, Safari nicht – dafür der gemerkte Vermerk.

const POSITION_KEY = 'opernlog:position';
const POSITION_DENIED_KEY = 'opernlog:positionDenied';
const POSITION_MAX_AGE = 12 * 60 * 60 * 1000;   // gespeicherte Position: 12 h
const DENIED_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // Vermerk „verweigert“: 7 Tage

function readStored(key) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        // localStorage fehlt im privaten Modus mancher Browser
        return null;
    }
}

function writeStored(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        /* ohne Speicher läuft alles weiter, nur ohne Gedächtnis */
    }
}

function positionDenied() {
    const mark = readStored(POSITION_DENIED_KEY);
    return !!mark && Number.isFinite(mark.at) && Date.now() - mark.at < DENIED_MAX_AGE;
}

function rememberDenied() {
    writeStored(POSITION_DENIED_KEY, { at: Date.now() });
}

function forgetDenied() {
    try {
        localStorage.removeItem(POSITION_DENIED_KEY);
    } catch (e) { /* siehe oben */ }
}

/**
 * Die zuletzt gespeicherte Position – ohne Nachfrage und ohne Wartezeit.
 * @returns {{lat: number, lon: number, cached: true}|null}
 */
export function getCachedPosition(maxAge = POSITION_MAX_AGE) {
    const p = readStored(POSITION_KEY);
    if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return null;
    if (!Number.isFinite(p.at) || Date.now() - p.at > maxAge) return null;
    return { lat: p.lat, lon: p.lon, cached: true };
}

let letzterStandortFehler = null;

/**
 * Warum die letzte Standortabfrage nichts brachte: 'verweigert',
 * 'nicht-ermittelbar', 'zeit', 'nicht-verfuegbar' – oder null, wenn sie
 * gelang. Für eine Meldung, die sagt, was zu tun ist.
 */
export function standortFehler() {
    return letzterStandortFehler;
}

/**
 * Fragt den aktuellen Standort ab. Scheitert das – kein Empfang, verweigert,
 * unsicherer Kontext –, kommt null zurück; die Stelle im Aufrufer verhält sich
 * dann so, als hätte es die Funktion nie gegeben. Den Grund nennt
 * standortFehler().
 *
 * Ein Vermerk "verweigert" hält die Seiten davon ab, bei jedem Aufruf von
 * selbst neu zu fragen. Er gilt aber nicht mehr, sobald der Browser die
 * Freigabe meldet, und nicht, wenn jemand ausdrücklich darum bittet
 * (nachfragen). Vorher prüfte die Funktion den Vermerk zuerst: wer einmal
 * abgelehnt und die Freigabe dann in Safari erteilt hatte, bekam eine Woche
 * lang "nicht freigegeben" zu hören – obwohl Safari "Erlauben" sagte.
 *
 * @returns {Promise<{lat: number, lon: number, cached: false}|null>}
 */
export async function requestPosition({ timeout = 8000, maximumAge = 10 * 60 * 1000, nachfragen = false } = {}) {
    letzterStandortFehler = null;
    // Geolocation gibt es nur in sicheren Kontexten (https bzw. localhost)
    if (!navigator.geolocation) {
        letzterStandortFehler = 'nicht-verfuegbar';
        return null;
    }

    let erteilt = false;
    if (navigator.permissions?.query) {
        try {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            if (status.state === 'denied') {
                rememberDenied();
                letzterStandortFehler = 'verweigert';
                return null;
            }
            if (status.state === 'granted') {
                // Nachträglich erteilt: den alten Vermerk wegräumen
                forgetDenied();
                erteilt = true;
            }
        } catch (e) {
            // Manche Browser kennen den Namen 'geolocation' nicht – dann eben fragen
        }
    }

    if (nachfragen) {
        forgetDenied();
    } else if (!erteilt && positionDenied()) {
        letzterStandortFehler = 'verweigert';
        return null;
    }

    return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                writeStored(POSITION_KEY, { lat, lon, at: Date.now() });
                resolve({ lat, lon, cached: false });
            },
            (err) => {
                // 1 verweigert, 2 nicht ermittelbar, 3 Zeit abgelaufen
                if (err?.code === 1) rememberDenied();
                letzterStandortFehler = err?.code === 1 ? 'verweigert' : err?.code === 3 ? 'zeit' : 'nicht-ermittelbar';
                console.warn('[Standort] nicht ermittelbar:', err?.message || err);
                resolve(null);
            },
            { enableHighAccuracy: false, timeout, maximumAge }
        );
    });
}

// Wo man den Standort wieder freigibt – nur für das Gerät, auf dem man
// gerade ist. Bis 14.11.2026 stand hier für alle der Weg am Mac, auch auf
// dem iPhone. Die Home-Bildschirm-App auf dem iPhone hängt an derselben
// Freigabe wie Safari.
const FREIGEBEN = {
    ios: 'Am iPhone: Einstellungen → Datenschutz & Sicherheit → Ortungsdienste → Safari-Websites → „Beim Verwenden der App“.',
    android: 'Am Android-Handy: in Chrome auf das Symbol links neben der Adresse tippen → Berechtigungen → Standort erlauben.',
    mac: 'Am Mac: Systemeinstellungen → Datenschutz & Sicherheit → Ortungsdienste → Safari einschalten.',
};

/**
 * Was jemand tun kann, wenn der Standort nicht kam – je nach Grund und Gerät.
 * @param {string} [grund]
 * @param {'ios'|'android'|'mac'|'andere'} [geraet]
 */
export function standortHinweis(grund = letzterStandortFehler, geraet = geraetArt()) {
    switch (grund) {
        case 'verweigert':
            return 'Der Standort ist gesperrt – im Browser für diese Seite oder in den Ortungsdiensten des Geräts.'
                + (FREIGEBEN[geraet] ? ` ${FREIGEBEN[geraet]}` : '');
        case 'zeit':
            return 'Die Standortabfrage hat zu lange gedauert. Bitte noch einmal versuchen.';
        case 'nicht-verfuegbar':
            return 'Dieser Browser gibt keinen Standort heraus.';
        default:
            return 'Der Standort ließ sich gerade nicht ermitteln.'
                + (geraet === 'mac' ? ' Am Mac braucht das eingeschaltetes WLAN.' : ' Bitte gleich noch einmal versuchen.');
    }
}

// ── Grobe Ortung über die IP-Adresse ──────────────────────
//
// Nur als letzte Rückfallebene, wenn weder die Standortfreigabe noch das
// Tagebuch etwas hergeben. Der Browser kann seine eigene öffentliche IP nicht
// auslesen; es braucht dafür zwingend einen Dienst, der sie zurückspiegelt –
// der sieht dabei die IP. Deshalb wird er auch nur dann überhaupt gefragt.
//
// Die Genauigkeit ist stadtgenau im Festnetz und im Mobilfunk oft deutlich
// schlechter, weil Netze über zentrale Knoten leiten. Die Aufrufstelle
// kennzeichnet das Ergebnis entsprechend als Schätzung.

const IP_POSITION_KEY = 'opernlog:positionIP';
const IP_POSITION_MAX_AGE = 6 * 60 * 60 * 1000;

// Beide ohne Schlüssel und mit CORS-Freigabe. Der zweite wird nur gefragt,
// wenn der erste nicht antwortet – im Normalfall sieht also genau ein Dienst
// die IP.
const IP_SERVICES = [
    'https://ipwho.is/',
    'https://get.geojs.io/v1/ip/geo.json',
];

// Die Dienste schreiben die Felder unterschiedlich, geojs liefert sie zudem
// als Zeichenketten.
function readLatLon(data) {
    if (!data || data.success === false || data.error) return null;
    const lat = Number(data.latitude ?? data.lat);
    const lon = Number(data.longitude ?? data.lon ?? data.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    if (lat === 0 && lon === 0) return null;   // manche Dienste antworten so, wenn sie nichts wissen
    return { lat, lon };
}

/**
 * Ungefähre Position anhand der IP-Adresse.
 *
 * @returns {Promise<{lat: number, lon: number, approximate: true}|null>}
 */
export async function requestPositionByIP() {
    const cached = readStored(IP_POSITION_KEY);
    if (cached && Number.isFinite(cached.at) && Date.now() - cached.at < IP_POSITION_MAX_AGE) {
        const p = readLatLon(cached);
        if (p) return { ...p, approximate: true };
    }

    // Offline gibt es nichts zu holen – und der Dienst würde nur unnötig
    // in eine Zeitüberschreitung laufen.
    if (navigator.onLine === false) return null;

    for (const url of IP_SERVICES) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);
            let data;
            try {
                const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
                if (!res.ok) continue;
                data = await res.json();
            } finally {
                clearTimeout(timer);
            }

            const p = readLatLon(data);
            if (!p) continue;

            writeStored(IP_POSITION_KEY, { ...p, at: Date.now() });
            return { ...p, approximate: true };
        } catch (e) {
            console.warn(`[Standort] IP-Ortung über ${url} fehlgeschlagen:`, e?.message || e);
        }
    }
    return null;
}

/**
 * Die Mitwirkenden eines Besuchs: Dirigent, Regie, Besetzung. Alle drei sind
 * optional und können leer sein.
 *
 * Besuche kommen in zwei Schreibweisen daher – aus der Cloud in snake_case,
 * aus dem lokalen Speicher in camelCase. Diese Funktion ist die einzige
 * Stelle, die beide kennt. Sonst stünde `visit.castList || visit.cast_list`
 * über die halbe Oberfläche verteilt, und genau solche Doppelungen sind hier
 * schon zweimal der Grund gewesen, warum eine Änderung eine Stelle vergessen
 * hat.
 *
 * @returns {{conductor: string, director: string, castList: string, any: boolean}}
 */
export function visitCredits(visit = {}) {
    const text = (...werte) => String(werte.find(w => w != null) ?? '').trim();
    const conductor = text(visit.conductor);
    const director = text(visit.director);
    const castList = text(visit.castList, visit.cast_list);
    return { conductor, director, castList, any: !!(conductor || director || castList) };
}

// Ab so vielen Zeilen klappt die Besetzung in einer Karte ein. Zwei Zeilen
// nehmen kaum mehr Platz ein als die Kurzfassung, die an ihrer Stelle stünde –
// sie einzuklappen hieße nur, einen Klick zu verlangen, der nichts spart.
export const BESETZUNG_EINKLAPPEN_AB = 3;

/**
 * Die Besetzung für eine Karte: die einzelnen Zeilen, eine Kurzfassung für
 * den eingeklappten Zustand und ob überhaupt eingeklappt wird.
 *
 * Die Kurzfassung nennt die ersten beiden Namen ohne Rolle – "Ben Bliss
 * (Herzog von Mantua)" wird zu "Ben Bliss" – und zählt den Rest. Wer die
 * Besetzung nicht aufklappt, sieht so trotzdem, wer auf der Bühne stand.
 *
 * @param {string} castList die Besetzung, eine Person je Zeile
 * @returns {{zeilen: string[], kurz: string, einklappen: boolean}}
 */
export function besetzungKurz(castList) {
    // Wie besetzungLesen (data/besetzung.js): Zeilenumbruch oder Semikolon.
    const zeilen = String(castList ?? '').split(/[\n;]/).map(z => z.trim()).filter(Boolean);
    // Nur eine Rolle am Zeilenende fällt weg. Steht die Klammer mittendrin,
    // gehört sie vermutlich zum Namen.
    const name = z => z.replace(/\s*\([^()]*\)$/, '') || z;
    const vorn = zeilen.slice(0, 2).map(name).join(', ');
    const rest = zeilen.length - 2;
    return {
        zeilen,
        kurz: rest > 0 ? `${vorn} und ${rest === 1 ? 'eine weitere Person' : `${rest} weitere`}` : vorn,
        einklappen: zeilen.length >= BESETZUNG_EINKLAPPEN_AB,
    };
}

/**
 * Fünf Sterne als Text, "★★★★☆". Die Note wird auf 0 bis 5 begrenzt.
 *
 * Die Begrenzung ist kein Schmuck: '☆'.repeat() wirft bei einer negativen
 * Zahl. Eine Note über 5 – in der Datenbank bis zur Prüfung vom 22.09.2026
 * möglich, über die Schnittstelle an der App vorbei – riss so den ganzen
 * Freunde-Feed mit ("Invalid count value: -5").
 */
export function sterneText(note) {
    const n = Math.min(5, Math.max(0, Math.round(Number(note) || 0)));
    return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/**
 * Ob Supabase das Anmelden abgelehnt hat, weil es zu der Adresse kein Konto
 * gibt. Beim Anmelden legt codeAnfordern() bewusst keins an (shouldCreateUser
 * false), Supabase antwortet dann mit 422 "Signups not allowed for otp".
 * @param {unknown} err
 */
export function ohneKonto(err) {
    const code = err?.code || '';
    const text = String(err?.message || err || '');
    return code === 'otp_disabled' || /signups not allowed for otp/i.test(text);
}

/**
 * Ein Fehler beim Anmelden oder Registrieren als deutscher Satz.
 *
 * Supabase meldet auf Englisch, und die App zeigte das bisher roh an. Seit die
 * Mails über einen eigenen Postausgang gehen (Gmail, seit 17.11.2026 Resend), kann der Versand selbst
 * scheitern – dann stand "Error sending recovery email" im Formular. Erkannt
 * wird am Code, den supabase-js mitliefert; der Text ist nur der Rückfall.
 * Was hier nicht steht, bleibt, wie Supabase es schreibt.
 */
export function authFehlertext(err) {
    const code = err?.code || '';
    const text = String(err?.message || err || '');
    // Dieselbe Adresse zu schnell hintereinander: Supabase nennt die Wartezeit.
    const warten = text.match(/after (\d+) seconds?/i);
    if (warten) return `Bitte warte noch ${warten[1]} Sekunden und versuche es dann noch einmal.`;
    if (code === 'over_email_send_rate_limit' || /email rate limit/i.test(text)) {
        return 'Gerade wurden zu viele E-Mails verschickt. Bitte versuche es etwas später noch einmal.';
    }
    if (code === 'over_request_rate_limit') {
        return 'Zu viele Versuche in kurzer Zeit. Bitte warte ein paar Minuten.';
    }
    if (/error sending .*e-?mail/i.test(text)) {
        return 'Die E-Mail konnte gerade nicht verschickt werden. Bitte versuche es später noch einmal.';
    }
    // Der Einmalcode: falsch getippt, schon benutzt oder zu alt – Supabase
    // unterscheidet das nicht, damit sich Codes nicht erraten lassen.
    if (code === 'otp_expired' || /token has expired or is invalid/i.test(text)) {
        // Jede neue Mail macht die Codes davor ungültig. Ende Dezember 2026
        // versuchte es jemand zehnmal, wohl mit dem Code vom Vormittag.
        return 'Der Code stimmt nicht oder ist abgelaufen. Nur der neueste gilt: Nimm den aus der letzten E-Mail oder lass dir einen neuen schicken.';
    }
    // Anmelden mit einer Adresse, zu der es kein Konto gibt.
    if (ohneKonto(err)) {
        return 'Zu dieser E-Mail-Adresse gibt es kein Konto. Unter „Registrieren“ legst du eines an.';
    }
    if (code === 'signup_disabled' || /signups not allowed/i.test(text)) {
        return 'Neue Konten lassen sich gerade nicht anlegen.';
    }
    if (code === 'email_not_confirmed' || /email not confirmed/i.test(text)) {
        return 'Bitte bestätige zuerst deine E-Mail-Adresse – den Code haben wir dir geschickt.';
    }
    if (code === 'invalid_credentials' || text === 'Invalid login credentials') {
        return 'Ungültige Anmeldedaten';
    }
    if (code === 'user_already_exists' || /already registered/i.test(text)) {
        return 'Diese E-Mail ist bereits registriert';
    }
    return text;
}

/**
 * Setzt ein × in ein Suchfeld, das alles Getippte auf einmal löscht (seit
 * 23.12.2026, Jonas). Jedes Suchfeld der App bekommt es über diese Funktion,
 * dazu Dirigent und Regie beim Loggen – die mit suche: false, denn ihr Text
 * wird gespeichert und darf beim Neuladen nach einem Update nicht
 * verlorengehen (neuladenKostetEtwas in main.js).
 *
 * Gelöscht wird wie von Hand: mit "input" und "change", damit Trefferlisten
 * und gemerkte Auswahl mitgehen. Ob das × zu sehen ist, entscheidet allein
 * das CSS über :placeholder-shown – so stimmt es auch dann, wenn die App das
 * Feld selbst füllt oder leert. Das Feld braucht dafür einen Platzhalter.
 *
 * @param {HTMLInputElement} feld
 * @param {{suche?: boolean}} [optionen]
 */
export function leerbar(feld, { suche = true } = {}) {
    const huelle = document.createElement('div');
    huelle.className = suche ? 'leerbar leerbar--suche' : 'leerbar';
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'leerbar__knopf';
    knopf.title = 'Eingabe löschen';
    knopf.setAttribute('aria-label', 'Eingabe löschen');
    knopf.textContent = '×';
    // Das Feld behält den Fokus, am Handy bleibt damit die Tastatur offen.
    knopf.addEventListener('mousedown', (e) => e.preventDefault());
    knopf.addEventListener('click', () => {
        feld.value = '';
        feld.dispatchEvent(new Event('input', { bubbles: true }));
        feld.dispatchEvent(new Event('change', { bubbles: true }));
        feld.focus();
    });
    feld.replaceWith(huelle);
    huelle.append(feld, knopf);
}
