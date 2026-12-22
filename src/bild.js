// Fotos für die Andenken vorbereiten, bevor sie das Gerät verlassen:
// verkleinern und als JPEG neu schreiben.
//
// Neu schreiben heißt: nur die Bildpunkte gehen mit. Was eine Kamera sonst
// in die Datei legt – Aufnahmeort, Uhrzeit, Gerät –, fällt dabei weg. Das
// ist Absicht; ein Foto vom Schlussapplaus soll nicht verraten, wo man wohnt,
// falls es zu Hause entstanden ist.

export const HOECHSTENS = 1600;
// Die Vorschau für Feed und Mosaik. 720 px genügen für eine Kachel auch auf
// scharfen Bildschirmen und wiegen etwa ein Siebtel des Fotos – das schont
// den Datenverkehr beim Blättern und das Kontingent bei Supabase.
export const VORSCHAU = 720;

/** Zielgröße: die längere Seite höchstens `max`, nie größer als das Original. */
export function zielGroesse(breite, hoehe, max = HOECHSTENS) {
    const faktor = Math.min(1, max / Math.max(breite, hoehe));
    return {
        breite: Math.max(1, Math.round(breite * faktor)),
        hoehe: Math.max(1, Math.round(hoehe * faktor)),
    };
}

/** Das Bild dekodiert und nach seiner EXIF-Ausrichtung gedreht. */
async function lesen(datei) {
    if (typeof createImageBitmap === 'function') {
        try {
            const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
            return { bild, breite: bild.width, hoehe: bild.height, freigeben: () => bild.close?.() };
        } catch { /* weiter mit dem Rückfall */ }
    }
    // Rückfall über ein <img>: Browser drehen dabei ebenfalls nach EXIF.
    const url = URL.createObjectURL(datei);
    const bild = new Image();
    bild.src = url;
    try {
        await bild.decode();
    } catch {
        URL.revokeObjectURL(url);
        throw Object.assign(new Error('Bild nicht lesbar'), {
            userMessage: 'Dieses Bildformat kann dein Browser nicht öffnen – versuch es als JPEG oder PNG.',
        });
    }
    return { bild, breite: bild.naturalWidth, hoehe: bild.naturalHeight, freigeben: () => URL.revokeObjectURL(url) };
}

function alsJpeg(bild, breite, hoehe, qualitaet) {
    const leinwand = document.createElement('canvas');
    leinwand.width = breite;
    leinwand.height = hoehe;
    leinwand.getContext('2d').drawImage(bild, 0, 0, breite, hoehe);
    return new Promise((ok, fehl) => leinwand.toBlob(
        b => (b ? ok(b) : fehl(new Error('JPEG erzeugen fehlgeschlagen'))), 'image/jpeg', qualitaet));
}

/**
 * Ein Foto aus einem Dateifeld, verkleinert als JPEG ohne Metadaten, dazu
 * die Vorschau. Beide aus demselben dekodierten Bild.
 * @returns {Promise<{blob: Blob, breite: number, hoehe: number, vorschau: Blob}>}
 */
export async function fotoVorbereiten(datei, { max = HOECHSTENS, qualitaet = 0.82 } = {}) {
    const quelle = await lesen(datei);
    try {
        const { breite, hoehe } = zielGroesse(quelle.breite, quelle.hoehe, max);
        const blob = await alsJpeg(quelle.bild, breite, hoehe, qualitaet);
        const klein = zielGroesse(quelle.breite, quelle.hoehe, VORSCHAU);
        const vorschau = await alsJpeg(quelle.bild, klein.breite, klein.hoehe, 0.78);
        return { blob, breite, hoehe, vorschau };
    } finally {
        quelle.freigeben();
    }
}

// ── Zoomen in ein vergrößertes Foto (src/components/Andenken.js) ──────────
//
// Nur die Rechnung, ohne DOM, damit sie sich ohne Browser prüfen lässt. Hier
// und nicht in einem eigenen Modul: die App lädt beim Start höchstens 65
// Module (tests/checks/startModule.test.js), und dieses lädt sie ohnehin.
//
// Der Zustand ist { s, x, y }: Faktor und Verschiebung in Pixeln, auf das
// Bild angewandt als `translate(x, y) scale(s)` um seine Mitte. s = 1 heißt
// ungezoomt; dann ist auch nichts verschoben.

export const ZOOM_MAX = 4;
export const DOPPELTIPP_ZOOM = 2.5;

const klemmen = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Faktor zwischen 1 und `max`; verschoben nur so weit, dass keine Kante des
 * Bildes weiter hereinrückt als ungezoomt – man schiebt das Foto nicht aus
 * dem Bild.
 */
export function begrenzt({ s, x, y }, breite, hoehe, max = ZOOM_MAX) {
    const f = klemmen(s, 1, max);
    const rx = (f - 1) * breite / 2;
    const ry = (f - 1) * hoehe / 2;
    // "|| 0": aus -0 wird 0, aus NaN (Bild ohne Maße) auch.
    return { s: f, x: klemmen(x, -rx, rx) || 0, y: klemmen(y, -ry, ry) || 0 };
}

/**
 * Auf Faktor `s` zoomen, so dass der Punkt des Fotos, der bei `basis` unter
 * `von` lag, danach unter `nach` liegt – unter den Fingern bleibt, was dort
 * war, auch wenn sie dabei wandern. Punkte in Bildschirmkoordinaten;
 * `mitte` ist die Mitte des Bildes ungezoomt, `breite`/`hoehe` seine Maße.
 */
export function zoomen(basis, s, { von, nach = von, mitte, breite, hoehe, max = ZOOM_MAX }) {
    const f = klemmen(s, 1, max);
    const ux = (von.x - mitte.x - basis.x) / basis.s;
    const uy = (von.y - mitte.y - basis.y) / basis.s;
    return begrenzt({ s: f, x: nach.x - mitte.x - f * ux, y: nach.y - mitte.y - f * uy }, breite, hoehe, max);
}

/**
 * Wie stark ein Mausrad-Ereignis zoomt. Mit Strg kommt es vom Trackpad
 * (Chrome, Firefox: zwei Finger auseinander) – feine Schritte, also
 * stärker gewichtet. Zeilen und Seiten (Firefox mit Mausrad) in Pixel.
 */
export function radFaktor({ deltaY = 0, deltaMode = 0, ctrlKey = false }) {
    const px = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 800 : 1);
    return Math.exp(-px * (ctrlKey ? 0.01 : 0.002));
}
