// OpernLog Service Worker – Offline Caching
//
// Der Cache trägt die Version aus src/version.js. Das ist keine Zierde: activate
// löscht jeden Cache, der anders heißt, und der Name ist damit der einzige
// Hebel, mit dem eine neue App-Shell bei den Nutzern ankommt. Vorher stand hier
// eine feste Nummer, die seit dem ersten PWA-Commit nie erhöht wurde – der
// Aufräumschritt lief also ins Leere.
//
// Von Hand nachgeführt, weil ein klassischer Worker kein ES-Modul importieren
// kann. tests/checks/version.test.js hält beide Stellen zusammen.
const CACHE_NAME = 'opernlog-2026.12.30';

// Unter der alten Adresse leitet vercel.json seit dem 22.12.2026 alles fest
// auf opernlog.de um, nur diese Datei nicht: ein umgeleiteter Worker lässt
// sich nicht aktualisieren, und der alte bliebe mit seinem Cache für immer.
// Dort räumt der Worker nur noch auf und lässt jede Anfrage durch. Er bleibt
// angemeldet, weil an ihm die Mitteilungen hängen – Tippen öffnet opernlog.de.
const UMGEZOGEN = self.location.hostname === 'opernlog.vercel.app';
const NEUE_ADRESSE = 'https://opernlog.de/';

// Getrennter Cache für Bilder: er überlebt eine Versionserhöhung der App-Shell,
// damit ein Code-Update nicht 175 mühsam geladene Bilder wegwirft.
//
// v2 seit dem Wechsel auf CORS (siehe holeBild): in v1 lagen die Bilder als
// opaque Responses, und die belegten das Kontingent um ein Vielfaches. activate
// räumt v1 weg; die Bilder werden einmal neu geholt, zusammen rund 17 MB.
const IMAGE_CACHE = 'opernlog-images-v2';

// Sämtliche Opern- und Hausbilder liegen bei Wikimedia. Ohne diese Ausnahme
// überspringt der Fetch-Handler sie als fremden Host – die installierte PWA
// zeigte den Katalog offline dann als leere Karten.
const IMAGE_HOSTS = ['upload.wikimedia.org'];

// Obergrenze, damit der Cache nicht unbegrenzt wächst.
//
// 264 Adressen führt der Katalog inzwischen: 121 Werke, 92 Häuser und 51
// Komponistenporträts. Bei 260 hätte der Cache genau die zuletzt geladenen
// wieder weggeworfen und sie beim nächsten Blick erneut geholt. Seit der
// Umstellung auf 500px sind das rund 17 MB statt der früheren 200.
const IMAGE_CACHE_LIMIT = 320;

// App shell files to cache for offline use
//
// Diese Liste schreibt auf, was ohnehin schon im Verzeichnis steht – und genau
// solche Doppelungen gehen auseinander: Icon.js und Toast.js haben monatelang
// gefehlt. Wer sie einmal online geladen hatte, merkte nichts, weil der
// fetch-Handler unten nachträglich zwischenspeichert; wer die App installierte
// und beim ersten Start offline war, bekam einen fehlgeschlagenen Import und
// damit eine leere Seite.
//
// Deshalb prüft tests/checks/appShell.test.js die Liste gegen den Dateibaum.
// Neue Datei unter src/ angelegt? Dann schlägt der Test fehl, bis sie hier
// steht.
const APP_SHELL = [
    './',
    './index.html',
    './analytik.js',
    './style.css',
    './fonts/schriften.css',
    // Die Schriften gehören in den Cache, sonst bleibt die App offline bei der
    // Systemschrift – genau die Lücke, die das Selbst-Hosten schließen soll.
    './fonts/dm-sans-normal-latin.woff2',
    './fonts/dm-sans-normal-latin-ext.woff2',
    './fonts/dm-sans-italic-latin.woff2',
    './fonts/dm-sans-italic-latin-ext.woff2',
    './fonts/playfair-display-normal-latin.woff2',
    './fonts/playfair-display-normal-latin-ext.woff2',
    './fonts/playfair-display-italic-latin.woff2',
    './fonts/playfair-display-italic-latin-ext.woff2',
    './manifest.json',
    // Die Supabase-Bibliothek. Sie kam vorher vom CDN und war damit die eine
    // Datei, ohne die die App nicht startet – und die einzige, die offline
    // fehlte. Siehe den Kopf von vendor/supabase-js.js.
    './vendor/supabase-js.js',
    './src/main.js',
    './src/config.js',
    './src/version.js',
    './src/pages/Auth.js',
    './src/pages/Community.js',
    './src/pages/Home.js',
    './src/components/Anfragen.js',
    './src/components/EinladungQr.js',
    './src/components/QrBuehne.js',
    './src/qrcode.js',
    './src/pages/HouseDetail.js',
    './src/pages/Houses.js',
    './src/pages/Invite.js',
    './src/pages/Lists.js',
    './src/pages/ListDetail.js',
    './src/pages/LogVisit.js',
    './src/pages/OperaDetail.js',
    './src/pages/ComposerDetail.js',
    './src/pages/PersonDetail.js',
    './src/pages/Personen.js',
    './src/data/personenIndex.js',
    './src/pages/Datenschutz.js',
    './src/pages/Abbestellen.js',
    './src/pages/Operas.js',
    './src/pages/Profile.js',
    './src/pages/Einstellungen.js',
    './src/pages/ProfileSetup.js',
    './src/pages/Diary.js',
    './src/pages/SeasonReview.js',
    './src/pages/Sammlungen.js',
    './src/pages/VisitDetail.js',
    './src/pages/Wishlist.js',
    './src/components/Navigation.js',
    './src/components/PersonBild.js',
    './src/components/ZurueckLink.js',
    './src/components/StimmenWalze.js',
    './src/components/ReviewCard.js',
    './src/components/BlindSpots.js',
    './src/components/HouseMap.js',
    './src/components/Icon.js',
    './src/components/ListModal.js',
    './src/components/RatingsHistogram.js',
    './src/components/StarRating.js',
    './src/components/KatalogKopf.js',
    './src/components/Toast.js',
    './src/store/store.js',
    './src/store/supabase.js',
    './src/data/operaHouses.js',
    './src/data/operas.js',
    './src/data/composers.js',
    './src/data/composerFarben.js',
    './src/data/blindSpots.js',
    './src/data/favorites.js',
    './src/data/personBild.js',
    './src/data/season.js',
    './src/data/sammlungen.js',
    './src/data/spielplan.js',
    './src/data/spielplanAbfrage.js',
    './src/data/tagebuch.js',
    './src/data/seenOperas.js',
    './src/data/visitedHouses.js',
    './src/data/werkVerlauf.js',
    './src/data/profileIcons.js',
    './src/data/brandMark.js',
    './src/utils.js',
    './src/anmeldecode.js',
    './src/einladung.js',
    './src/einladenHinweis.js',
    './src/umzug.js',
    './src/mailAnmeldung.js',
    './src/feedVorrat.js',
    './src/entdecken.js',
    './src/components/UmzugHinweis.js',
    './src/data/spielplanLauf.js',
    './src/ziehenZumAktualisieren.js',
    './src/passkey.js',
    './src/googleKnopf.js',
    './src/push.js',
    './src/installHinweis.js',
    './src/zurueckGeste.js',
    './src/data/katalogRegeln.js',
    './src/data/katalogZusatz.js',
    './src/components/KatalogFormular.js',
    './src/components/KatalogLoeschen.js',
    './src/components/BildAusschnitt.js',
    './src/datenExport.js',
    './src/formular.js',
    './src/standortFrage.js',
    './src/fehlerprotokoll.js',
    './src/data/besetzung.js',
    './src/data/hausBesetzung.js',
    './src/data/geplant.js',
    './src/data/abendListe.js',
    './src/data/abende.js',
    './src/data/abendRang.js',
    './src/data/hausOrt.js',
    './src/data/logTag.js',
    './src/data/loeschFrage.js',
    './src/components/AbendStempel.js',
    './src/entwurf.js',
    './src/data/folgen.js',
    './src/components/DatenExport.js',
    './src/components/SammlungBalken.js',
    './src/components/Andenken.js',
    './src/components/AbendWahl.js',
    './src/components/SpeicherHinweis.js',
    './src/components/SimulationsLeiste.js',
    './src/simulation.js',
    './src/components/Leer.js',
    './src/components/Bildnachweis.js',
    './src/haptik.js',
    './src/effekte.js',
    './src/spiel/ZuSpaet.js',
    './src/spiel/zuSpaetLogik.js',
    './src/spiel/zuSpaetTon.js',
    './src/spiel/zuSpaetStil.js',
    './src/data/jahrestag.js',
    './src/components/Story.js',
    './src/components/Willkommen.js',
    './src/components/Landing.js',
    './src/willkommen.js',
    './src/data/beliebt.js',
    './src/components/StoryMusik.js',
    './src/components/Reiseweg.js',
    './src/components/Teilbild.js',
    './src/teilen.js',
    './src/data/werkTexte.js',
    './src/abendTeilen.js',
    './src/listenKalender.js',
    './src/data/musik.js',
    './src/data/bildnachweise.js',
    './src/data/bildnachweisRegeln.js',
    './src/pages/Bildnachweise.js',
    './src/data/speicher.js',
    './src/bild.js',
    './src/components/KontoLoeschen.js',
    './src/components/Passkeys.js',
    './src/components/SpielplanBlock.js',
    './src/components/Neuigkeit.js',
    './src/components/KalenderWahl.js',
    './src/components/AbendBesetzung.js',
    './src/kalender.js',
    './src/neuigkeiten.js',
    './src/components/Mitteilungen.js',
    './src/components/MailEinstellungen.js',
    './src/components/MitteilungenFrage.js',
    './src/components/InstallHinweis.js',
    './src/pages/Naehe.js',
    './src/data/landkarte.js',
];

// Install – cache app shell
//
// Scheitert addAll, muss die Installation mit scheitern. Hier stand bis
// 2026.11.23 ein catch, der den Fehler nur protokollierte: die Installation
// galt dann als gelungen, skipWaiting und clients.claim setzten einen Worker
// mit leerem Cache ein, und activate löschte obendrein den vollen Cache der
// Vorversion. addAll legt nämlich alles oder nichts ab – schon eine einzige
// Datei, die unterwegs abbricht (Funkloch während des Ladens, Flugmodus kurz
// nach dem Öffnen), lässt den Cache leer. Weil sw.js sich danach nicht mehr
// ändert, richtete sich der Worker bis zur nächsten Version nie neu ein, und
// jede nachgeladene Seite (SEITEN_MODULE in main.js) fehlte ohne Netz: "Die
// Seite ließ sich nicht laden". Aufgefallen ist es in offlineLoggen.test.js,
// das unter Last das Netz abschaltete, während addAll noch lief.
//
// Jetzt bleibt bei einem Fehler alles, wie es war: beim ersten Mal gibt es
// noch keinen Worker, und der nächste Start versucht es neu; bei einem Update
// bleibt die alte Version samt ihrem Cache in Kraft.
self.addEventListener('install', (event) => {
    if (UMGEZOGEN) {
        self.skipWaiting();
        return;
    }
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL))
            .catch((err) => {
                console.error('[SW] App-Shell nicht vollständig zwischengespeichert:', err);
                throw err;
            })
    );
    self.skipWaiting();
});

// Activate – clean up old caches (der Bild-Cache bleibt bewusst stehen)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys
                    .filter((key) => UMGEZOGEN || (key !== CACHE_NAME && key !== IMAGE_CACHE))
                    .map((key) => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// Ältestes zuerst entfernen, wenn die Obergrenze überschritten ist
async function trimCache(cacheName, limit) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - limit; i++) {
        await cache.delete(keys[i]);
    }
}

// Bilder: erst der Cache, dann das Netz. Sie ändern sich nicht, also ist der
// zwischengespeicherte Stand immer richtig – und offline überhaupt der einzige.
async function serveImage(request) {
    const cache = await caches.open(IMAGE_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    let response;
    try {
        response = await holeBild(request);
    } catch (e) {
        // Kein Netz und nichts im Cache: die Bild-Ebene malt dann nichts und
        // der farbige Verlauf darunter wird sichtbar (siehe coverBackground).
        return Response.error();
    }

    // Eine opaque Response (Host ohne CORS) lässt sich nicht auf ok prüfen,
    // aber sehr wohl speichern und später ausliefern.
    if (response.ok || response.type === 'opaque') {
        // Scheitert das Speichern – Kontingent voll, Speicher gesperrt –, wird
        // das Bild trotzdem gezeigt. Vorher landete der Fehler im catch oben,
        // und das Bild fiel aus, obwohl es längst geladen war.
        try {
            await cache.put(request, response.clone());
            trimCache(IMAGE_CACHE, IMAGE_CACHE_LIMIT).catch(() => {});
        } catch (e) {
            console.warn('[SW] Bild nicht zwischengespeichert', e);
        }
    }
    return response;
}

// Wikimedia erlaubt den Abruf von fremden Seiten (Access-Control-Allow-Origin:
// *). Mit CORS geholt ist die Antwort lesbar und zählt mit ihrer echten Größe,
// rund 60 KB. Ohne CORS kommt sie opaque, und Chrome rechnet jede davon mit
// etwa 7 MB an: gemessen waren nach 92 Häuserbildern 712 MB belegt, nach gut
// 120 Bildern war das Kontingent voll, und jedes weitere Bild fiel aus.
async function holeBild(request) {
    try {
        return await fetch(request.url, { mode: 'cors', credentials: 'omit' });
    } catch (e) {
        // Ein Host ohne CORS: dann wie der Browser selbst, opaque.
        return fetch(request);
    }
}

// Fetch – network-first with cache fallback
self.addEventListener('fetch', (event) => {
    if (UMGEZOGEN) return;

    const url = new URL(event.request.url);

    // Skip non-GET requests and Supabase/external API calls
    if (event.request.method !== 'GET') return;

    // Teilstücke (Range) – so holen Browser Musik und Video. Eine Antwort
    // 206 lässt sich nicht in den Cache legen, und der Browser kann das
    // ohnehin selbst. Die Musik der Story (audio/) läuft so am Worker vorbei.
    if (event.request.headers?.has?.('range')) return;

    if (IMAGE_HOSTS.includes(url.hostname)) {
        event.respondWith(serveImage(event.request));
        return;
    }

    if (url.hostname !== self.location.hostname) return;

    // Kalenderdateien: Safari legt den Termin über die Seite, wenn die Datei
    // vom Server kommt. Hier dazwischen gäbe es ohne Netz statt der Datei die
    // Startseite unter falscher Adresse.
    if (url.pathname.endsWith('.ics')) return;

    // Die Besucherzählung von Vercel (analytik.js) läuft am Worker vorbei.
    if (url.pathname.startsWith('/_vercel/')) return;

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                // Cache successful responses
                if (response.ok) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                }
                return response;
            })
            .catch(() => {
                // Offline fallback – serve from cache
                return caches.match(event.request).then((cached) => {
                    if (cached) return cached;
                    // For navigation requests, serve index.html (SPA routing)
                    if (event.request.mode === 'navigate') {
                        return caches.match('./index.html');
                    }
                    return new Response('Offline', { status: 503 });
                });
            })
    );
});

// ── Push-Mitteilungen ────────────────────────────────────────────────────
//
// Die Nachricht kommt verschlüsselt von der Edge Function push-senden; der
// Browser entschlüsselt sie, bevor sie hier ankommt. Sie trägt titel, text,
// url (ein Pfad der App, etwa "#/visit/…") und tag. Mitteilungen mit
// demselben tag ersetzen einander – drei Kommentare unter derselben Review
// stehen dann als einer da, der neueste.

self.addEventListener('push', (event) => {
    let daten = {};
    try {
        daten = event.data ? event.data.json() : {};
    } catch (e) {
        daten = { text: event.data ? event.data.text() : '' };
    }
    event.waitUntil(self.registration.showNotification(daten.titel || 'OpernLog', {
        body: daten.text || '',
        icon: './icons/icon-any-192.png',
        tag: daten.tag || undefined,
        lang: 'de',
        data: { url: pushZiel(daten.url) },
    }));
});

// Ersetzt der Browser das Abo von sich aus (Chrome und Firefox tun das
// gelegentlich), gleich ein neues mit demselben Schlüssel – Mitteilungen
// bleiben an, bis man sie ausschaltet (src/push.js). In die Datenbank kommt
// das neue beim nächsten Start der App.
self.addEventListener('pushsubscriptionchange', (event) => {
    const schluessel = event.oldSubscription && event.oldSubscription.options
        && event.oldSubscription.options.applicationServerKey;
    if (!schluessel) return;
    event.waitUntil(self.registration.pushManager
        .subscribe({ userVisibleOnly: true, applicationServerKey: schluessel })
        .catch(() => {}));
});

// Nur Pfade innerhalb der App. Was nicht mit "#/" beginnt, führt zur Startseite.
function pushZiel(url) {
    return typeof url === 'string' && /^#\//.test(url) ? url : '#/';
}

// Tippen auf die Mitteilung: ist die App schon offen, wechselt sie dorthin,
// sonst öffnet sie sich an dieser Stelle.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const ziel = pushZiel(event.notification.data && event.notification.data.url);
    if (UMGEZOGEN) {
        event.waitUntil(self.clients.openWindow(new URL(ziel, NEUE_ADRESSE).href));
        return;
    }
    event.waitUntil((async () => {
        const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const offen = fenster.find(f => new URL(f.url).origin === self.location.origin);
        if (offen) {
            offen.postMessage({ typ: 'oeffne', url: ziel });
            return offen.focus();
        }
        return self.clients.openWindow(new URL(ziel, self.registration.scope).href);
    })());
});
