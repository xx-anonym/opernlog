// Main App – Router & Entry Point
import { Navigation } from './components/Navigation.js';
import { icon } from './components/Icon.js';
import { HomePage } from './pages/Home.js';
import { AuthPage } from './pages/Auth.js';
import { ProfileSetupPage } from './pages/ProfileSetup.js';
import { mitteilungenFrage } from './components/MitteilungenFrage.js';
import { mitteilungenFrageFaellig, pushAn, pushAusschalten } from './push.js';
import { neuigkeitFenster } from './components/Neuigkeit.js';
import { neuigkeitFaellig } from './neuigkeiten.js';
import { willkommenFenster } from './components/Willkommen.js';
import { willkommenFaellig } from './willkommen.js';
import { offeneEinladung, einladungVergessen, endgueltigGescheitert } from './einladung.js';
import { offenesFolgen, folgenVergessen } from './data/folgen.js';
import { abendAusWeg, vormerkungMerken, offeneVormerkung, vormerkungVergessen } from './data/geplant.js';
import { operas } from './data/operas.js';
import { operaHouses } from './data/operaHouses.js';
import { heuteIso, terminMitWochentag } from './data/spielplanAbfrage.js';
import { zurueckGesteEinrichten } from './zurueckGeste.js';
import { entdeckenEinrichten } from './entdecken.js';
import { haptikEinrichten } from './haptik.js';
import { zurueckEinrichten, verlaufStand } from './components/ZurueckLink.js';
import { ziehenZumAktualisieren } from './ziehenZumAktualisieren.js';
import { store } from './store/store.js';
import { isSupabaseConfigured } from './config.js';
import { VERSION } from './version.js';
import { ABGEMELDET, nachDemAbmelden } from './utils.js';
import { showError, showToast } from './components/Toast.js';
import { ladeKatalogZusatz } from './data/katalogZusatz.js';
import { getSession, getSupabase, getFeedCloud, waitForInitialSession, isProfileComplete, getKatalogZusatzCloud, fehlerMelden, acceptInvite, istVerbindungsfehler } from './store/supabase.js';
import { fehlerprotokollEinrichten } from './fehlerprotokoll.js';
import { umzugSchritt, umzugZiel, umzugEinloesen, istAlteAdresse, UMZUG_MITTEILUNGEN } from './umzug.js';
import { umzugHinweisFenster } from './components/UmzugHinweis.js';
import { mailLinkEinloesen, mailAnmeldungText } from './mailAnmeldung.js';
import * as feedVorrat from './feedVorrat.js';
import { istInstalliert } from './installHinweis.js';
import { LandingPage, landingZeigen } from './components/Landing.js';
import { simulation } from './simulation.js';
import { simulationsLeiste } from './components/SimulationsLeiste.js';

// Seiten, die erst beim Aufruf geladen werden (20.11.2026). Statisch geladen
// zog der Start 112 Module mit 1,4 MB nach sich, und Googles Abruf brach dabei
// regelmäßig ab ("Skript ließ sich nicht laden" im Fehlerprotokoll, nur von
// Googlebot und Googles Vorschau): Google sah die App nie gestartet. Statisch
// bleiben nur die Startseite, die Anmeldung und das Profil-Einrichten, die
// gleich beim Start gebraucht werden. tests/checks/startModule.test.js wacht
// darüber, dass das so bleibt.
//
// Je Pfad die Module, die route() braucht; geladen wird beim ersten Aufruf,
// danach steht alles in SEITEN_GELADEN und route() läuft wie früher ohne Warten.
// Ohne Netz kommen sie aus dem Service Worker (APP_SHELL in sw.js).
const SEITEN_MODULE = {
    houses: ['Houses'], house: ['HouseDetail'], operas: ['Operas'], opera: ['OperaDetail'],
    composer: ['ComposerDetail'], person: ['PersonDetail', 'Personen'], datenschutz: ['Datenschutz'],
    bildnachweise: ['Bildnachweise'], log: ['LogVisit'], diary: ['Diary'], visit: ['VisitDetail'],
    profile: ['Profile'], lists: ['Lists'], list: ['ListDetail'], wishlist: ['ListDetail', 'Wishlist'],
    community: ['Community'], naehe: ['Naehe'], sammlungen: ['Sammlungen'], season: ['SeasonReview'],
    invite: ['Invite'], einstellungen: ['Einstellungen'], personen: ['Personen', 'PersonDetail'],
    abbestellen: ['Abbestellen'],
};
const SEITEN_GELADEN = {};
// Seiten nur mit Konto. Die Einladung (#/invite) ist bewusst nicht dabei:
// sie zeigt Abgemeldeten selbst, worum es geht.
const GESCHUETZT = ['log', 'diary', 'profile', 'lists', 'wishlist', 'community', 'visit', 'season', 'sammlungen', 'einstellungen'];

// Deutsche Wege, wie sie die öffentlichen Seiten tragen (/oper/tosca/): wer
// sie als #/oper/tosca in die App tippt, landet auf der richtigen Seite statt
// auf der Startseite (Jonas, 27.11.2026).
const WEG_ALIAS = { oper: 'opera', opern: 'operas', haus: 'house', haeuser: 'houses', 'häuser': 'houses', komponist: 'composer', stadt: 'houses', tagebuch: 'diary', profil: 'profile' };
// Wege, die nur kurz im Hash stehen, bis die App sie einlöst (Mail-Knopf,
// Umzug) – sie sind keine unbekannte Seite.
const UEBERGANG = ['mail', 'umzug'];

const seiteLaden = (name) => import(`./pages/${name}.js`).then(m => Object.assign(SEITEN_GELADEN, m));
const seitenFehlen = (path) => (SEITEN_MODULE[path] || []).filter(n => !(`${n}Page` in SEITEN_GELADEN));

/**
 * Steht irgendwo Text, den jemand selbst eingegeben hat? Verglichen wird mit
 * dem Anfangswert des Felds: ein vorbelegter Name zählt nicht, eine
 * angefangene Eingabe schon – auch in einem offenen Fenster.
 * @param {(feld: HTMLElement) => boolean} [zaehlt]  welche Felder zählen
 */
function ungesicherteEingabe(zaehlt = () => true) {
    return [...document.querySelectorAll('input, textarea')].some(feld =>
        !['hidden', 'checkbox', 'radio', 'button', 'submit'].includes(feld.type)
        && feld.value.trim() !== ''
        && feld.value !== feld.defaultValue
        && zaehlt(feld));
}

/**
 * Ginge beim Neuladen etwas verloren? Nicht mitgezählt werden Suchfelder
 * (leerbar() in utils.js; das Haus beim Loggen füllt die App sogar selbst
 * aus), die Anmeldung und Formulare, die gerade abgeschickt sind: ihr Knopf
 * ist dann gesperrt, und solange noch geschrieben wird, sagt es der Store.
 */
function neuladenKostetEtwas() {
    return store.schreibtGerade() || ungesicherteEingabe(feld =>
        !feld.closest('.leerbar--suche')
        && !feld.closest('.auth-page')
        && !feld.form?.querySelector('[type="submit"]:disabled'));
}

// Wann diese App sich zuletzt selbst neu geladen hat (nachUpdateNeuLaden).
// Hilft das Neuladen nicht, käme sonst eine Schleife heraus.
const NEU_GELADEN = 'opernlog:neuGeladen';
const NEU_LADEN_PAUSE = 10 * 60 * 1000;

// Wer eines davon auslöst, will selbst bestimmen, wo die Seite steht.
const EINGABEN = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

class App {
    constructor() {
        if ('scrollRestoration' in history) {
            history.scrollRestoration = 'manual';
        }
        this.root = document.getElementById('app');
        this._splashStart = Date.now();
        this._aktuellerHash = null;
        // Der Eintrag im Verlauf, dessen Seite gerade zu sehen ist. Unter ihm
        // steht die Scrollposition (verlaufStand), damit die Rückkehr zu
        // einer Liste dort landet, wo man sie verlassen hat.
        this._aktuellerEintrag = null;
        // Wohin gerade noch gescrollt werden soll, solange die Seite dafür zu
        // kurz ist (stellePositionWiederher).
        this._positionsZiel = null;
        this.zeigeVersion();
        // "Zurück" schließt ein offenes Fenster, statt die Seite zu verlassen.
        zurueckGesteEinrichten();
        // Geheim: Strg/Cmd+E öffnet "Entdecken" (src/entdecken.js).
        entdeckenEinrichten();
        haptikEinrichten();
        zurueckEinrichten();
        window.addEventListener(ABGEMELDET, () => this.nachAbmeldung());
        // Das iPhone lädt die App nach einem Wechsel in eine andere App oft
        // neu, ohne sich vorher noch einmal zu melden: die Position sichern,
        // sobald die App in den Hintergrund geht.
        window.addEventListener('pagehide', () => this.positionSichern());
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') this.positionSichern();
        });
        this.init();
    }

    /**
     * Die Version steht im Ladebildschirm und sonst nirgends. Gefragt wird
     * danach in aller Regel dann, wenn etwas klemmt – "welchen Stand hast du
     * denn?" –, und der Ladebildschirm ist die eine Ansicht, die dabei jeder
     * ohne Anleitung erreicht: App zu, App auf.
     *
     * Fehlt das Feld, passiert nichts. Der Ladebildschirm ist eine
     * Bequemlichkeit, kein Teil der App; er darf den Start nie aufhalten.
     */
    zeigeVersion() {
        const feld = document.getElementById('splashVersion');
        if (feld) feld.textContent = `Version ${VERSION}`;
    }

    // Dismiss the opera curtain splash screen
    dismissSplash() {
        const splash = document.getElementById('splash');
        if (!splash || splash.classList.contains('splash--hidden')) return;

        // The reveal (logo, title, subtitle) finishes around 0.9s. Hold long
        // enough after that for the subtitle to actually be readable – at 500ms
        // it was often gone before it had finished fading in.
        const elapsed = Date.now() - this._splashStart;
        const delay = Math.max(0, 1800 - elapsed);

        setTimeout(() => {
            splash.classList.add('splash--hidden');
            // Remove from DOM after all transitions complete
            // (curtains 1s + fade 0.4s delayed 0.7s = ~1.5s total)
            setTimeout(() => {
                splash.remove();
                // Hand the canvas back to the app palette (the velvet was only
                // there to cover the first paint before any CSS had applied)
                document.documentElement.style.background = '#14181c';
            }, 1600);
        }, delay);
    }

    async init() {
        // Set a maximum splash timeout (4s) so users aren't stuck on slow connections
        const splashTimeout = setTimeout(() => this.dismissSplash(), 4000);

        // Der Start wartet höchstens so lange auf die Cloud. Danach wird die
        // Oberfläche aus dem gebaut, was lokal liegt – Katalog, eigenes
        // Tagebuch, eigenes Profil sind vollständig da und brauchen kein Netz.
        //
        // Vorher wurde der Abgleich abgewartet, bevor überhaupt etwas
        // gezeichnet wurde. Ohne Netz laufen dabei mehrere Abfragen samt
        // Wiederholungen ins Leere; der Vorhang ging nach vier Sekunden auf
        // und dahinter war noch nichts. Das war der graue Bildschirm.
        //
        // Auf der Startseite wartet der Vorhang außerdem auf den Feed der
        // Freunde (src/feedVorrat.js), in derselben Frist: er soll frisch
        // dastehen, wenn der Vorhang aufgeht, statt dass sich dahinter erst
        // der Spinner dreht. initCloudOrCarryOn() stößt die Anfrage an,
        // sobald die Sitzung feststeht; ohne Sitzung oder auf einer anderen
        // Seite gibt es nichts abzuwarten.
        const GEDULD = 3000;
        let cloudFertig = false;
        let feedMelden;
        const feedBereit = new Promise(r => { feedMelden = r; });
        this._feedMelden = feedMelden;

        const cloud = this.initCloudOrCarryOn()
            .then(() => { cloudFertig = true; })
            .catch(e => {
                cloudFertig = true;
                console.error('[App] Start ohne Cloud – weiter mit lokalen Daten', e);
                store.syncError = e;
            })
            // Hat der Start keinen Feed angestoßen, ist auch keiner abzuwarten.
            .finally(() => feedMelden(false));

        await Promise.race([Promise.all([cloud, feedBereit]), new Promise(r => setTimeout(r, GEDULD))]);

        clearTimeout(splashTimeout);

        // Anmeldung oder Profileinrichtung haben die Oberfläche schon selbst
        // übernommen – hier ist nichts mehr zu bauen.
        if (this._startAbgeschlossen) {
            this.dismissSplash();
            return;
        }

        // Dismiss splash first, then build layout with a slight delay
        // so content appears as the curtains open (synced reveal)
        this.dismissSplash();
        // Wait 600ms for curtains to be mostly open before showing content
        await new Promise(r => setTimeout(r, 600));
        this.buildLayout();
        // Die erste Ansicht hat den vorgeladenen Feed genommen – oder war
        // nicht die Startseite. Danach fragt jede Startseite frisch.
        feedVorrat.startVorbei();
        if (this._umzugHinweis) umzugHinweisFenster();
        cloud.then(() => this.mailAnmeldungMelden());

        // Was beim letzten Mal ohne Netz geloggt wurde, geht jetzt hoch –
        // sobald der Abgleich durch ist und damit die Sitzung steht.
        cloud.then(() => this.ausstehendeSenden());

        // Kam der Abgleich nicht rechtzeitig, wird nachgezeichnet, sobald er
        // da ist – dann stehen die frischen Daten in derselben Ansicht.
        if (!cloudFertig) {
            cloud.then(() => {
                if (this._startAbgeschlossen) return;
                this.route();
                this.reportSyncError();
            });
        }
    }

    /**
     * Der Cloud-Teil des Starts. Setzt _startAbgeschlossen, wenn er die
     * Oberfläche schon selbst übernommen hat (Auth-Rückleitung oder
     * Profileinrichtung) – dann ist init() fertig.
     */
    async initCloudOrCarryOn() {
        if (isSupabaseConfigured()) {
            // Die selbst angelegten Katalogeinträge. Läuft neben allem
            // anderen und darf den Start nicht aufhalten: der Katalog aus dem
            // Repo steht ohnehin, und der zuletzt gesehene Stand ist beim
            // Import schon aus dem localStorage dazugekommen.
            ladeKatalogZusatz(getKatalogZusatzCloud)
                .then(({ werke, haeuser, komponisten }) => {
                    // Nur neu zeichnen, wenn die Oberfläche schon steht –
                    // sonst baut init() sie gleich ohnehin.
                    // Nicht die Anmeldung: wer von einer öffentlichen Seite
                    // kommt, tippt dort vielleicht schon. Nur wenn der
                    // vorgemerkte Abend dort noch fehlt, weil sein Werk eben
                    // erst dazukam, lohnt es sich.
                    if (!(werke || haeuser || komponisten) || !this._layoutGebaut) return;
                    if (this.currentPath() === 'auth' && (ungesicherteEingabe()
                        || !offeneVormerkung(heuteIso()) || document.getElementById('authVorhaben'))) return;
                    this.route();
                })
                .catch(e => console.error('[App] Katalogzusatz nicht geladen', e));

            const handled = await this.handleAuthHash();
            if (handled) {
                this._startAbgeschlossen = true;
                return;
            }

            // Wait for Supabase to determine the initial session
            const initialSession = await waitForInitialSession();

            // Unter der alten Adresse: weiter nach opernlog.de (src/umzug.js).
            // Gelingt das, übernimmt die neue Seite; der Vorhang bleibt bis
            // dahin stehen.
            if (await this.vielleichtUmziehen(initialSession)) {
                this._startAbgeschlossen = true;
                return;
            }

            // Der Feed der Startseite, neben dem Abgleich unten (siehe init).
            if (initialSession && ['', 'home'].includes(this.currentPath())) {
                this._feedMelden?.(feedVorrat.vorladen(() => getFeedCloud(), initialSession.user.id));
            }

            // Auch dann abgleichen, wenn oben nichts kam. Dieser erste Blick
            // auf die Sitzung fällt in die Startphase der Bibliothek: findet
            // sie dort ein Token, das sie erneuern möchte, und ist kein Netz
            // da, gibt sie null zurück – obwohl im Speicher eine Sitzung
            // liegt. Das Ergebnis wird zudem für den ganzen Seitenaufruf
            // gemerkt. Wer sich darauf allein verließ, warf einen angemeldeten
            // Nutzer ohne Netz auf die Anmeldeseite.
            //
            // Der Start darf an einem Fehler hier nicht scheitern – sonst
            // bleibt die App im Splash stehen. Der Store merkt sich den
            // fehlgeschlagenen Abgleich, die Oberfläche weist darauf hin.
            try {
                await store.refreshSession();
            } catch (e) {
                console.error('[App] Abgleich beim Start fehlgeschlagen', e);
                store.syncError = e;
            }

            if (initialSession) {
                // Check if this is a new Google user who needs to set up their profile
                let profileDone = true;
                try {
                    profileDone = await isProfileComplete(initialSession.user.id);
                } catch (e) {
                    // Im Zweifel NICHT in die Profileinrichtung zwingen: ein
                    // vorübergehender Fehler darf bestehende Nutzer nicht
                    // durch ein Setup schicken, das sie längst hinter sich haben.
                    console.error('[App] Profilstatus konnte nicht geprüft werden', e);
                }

                // Nur wenn die Oberfläche noch nicht steht: kommt der
                // Abgleich erst nach der Geduldsfrist zurück, ist die App
                // längst sichtbar, und ein Einrichtungsbildschirm darüber wäre
                // ein Sprung mitten in der Benutzung.
                if (!profileDone && !this._layoutGebaut) {
                    this.showProfileSetup(initialSession);
                    this._startAbgeschlossen = true;
                    return;
                }
            }
        }
    }

    /**
     * Der Umzug unter der alten Adresse. true, wenn die Seite gerade
     * verlassen wird. Scheitert etwas (kein Netz, Abende warten noch), bleibt
     * die App hier und versucht es beim nächsten Start wieder.
     */
    async vielleichtUmziehen(session) {
        const schritt = umzugSchritt({
            alteAdresse: istAlteAdresse(), installiert: istInstalliert(), angemeldet: !!session,
        });
        // Kein Umzug mitten in einer Simulation: er nähme das Konto des
        // Admins mit, und die Simulation (nur dieser Tab) bliebe zurück.
        if (schritt === 'nichts' || simulation()) return false;
        if (schritt === 'hinweis') {
            this._umzugHinweis = true;
            return false;
        }
        // Ohne Netz lädt die neue Adresse nicht (ihr Service Worker ist noch
        // nicht da), und wartende Abende lägen danach unerreichbar hier.
        if (navigator.onLine === false) return false;
        if (schritt === 'weiter') {
            if (store.getAusstehendeBesuche().length) return false;
            window.location.replace(umzugZiel({ hash: window.location.hash }));
            return true;
        }
        try {
            // Ohne Netz geloggte Abende liegen nur hier; erst wenn sie oben
            // sind, darf die App die Adresse wechseln.
            await store.refreshSession();
            await store.ausstehendeUebertragen().catch(() => {});
            if (store.getAusstehendeBesuche().length) return false;
            const { data, error } = await getSupabase().functions.invoke('umzug', { method: 'POST' });
            if (error || !data?.code) throw error || new Error('kein Code');
            // Mitteilungen hier aus, dort wieder anbieten (src/umzug.js).
            const push = await pushAn({ wiederherstellen: false }).catch(() => false);
            if (push) await pushAusschalten().catch(e => console.warn('[Umzug] Abo nicht entfernt', e));
            window.location.replace(umzugZiel({ hash: window.location.hash, code: data.code, push }));
            return true;
        } catch (e) {
            console.warn('[Umzug] bleibt vorerst unter der alten Adresse', e);
            return false;
        }
    }

    /**
     * Nach dem Knopf in einer Mail: sagen, als wer man jetzt angemeldet ist –
     * mit "Abmelden", falls die Mail nicht die eigene war. Oder, dass der
     * Link abgelaufen ist, damit niemand rätselt, warum die Anmeldung kommt.
     */
    mailAnmeldungMelden() {
        const ergebnis = this._mailAnmeldung;
        this._mailAnmeldung = null;
        if (ergebnis === 'angemeldet' && store.isCloud) {
            showToast(mailAnmeldungText(store.getCurrentUser()?.name), 'info', {
                aktion: {
                    text: 'Nicht du? Abmelden',
                    ausfuehren: async () => {
                        await store.logout();
                        nachDemAbmelden();
                    },
                },
            });
        } else if (ergebnis === 'abgelaufen' && !store.isCloud) {
            showToast('Der Link aus der Mail ist abgelaufen – melde dich bitte kurz an.', 'error');
        }
    }

    async handleAuthHash() {
        // Umzug: die Anmeldung von opernlog.vercel.app mitgebracht
        // (src/umzug.js). Danach steht die Adresse auf der alten Stelle, und
        // der Start läuft normal weiter – mit Sitzung.
        await umzugEinloesen({
            einloesen: async (code) => {
                const { error } = await getSupabase().auth.verifyOtp({ token_hash: code, type: 'email' });
                if (error) throw error;
            },
        });

        // Knopf in einer Mail (src/mailAnmeldung.js): mit Einmal-Code, wenn
        // auf dem Gerät noch niemand angemeldet ist. Der Hinweis dazu kommt,
        // wenn die Oberfläche steht (mailAnmeldungMelden).
        this._mailAnmeldung = await mailLinkEinloesen({
            angemeldet: async () => !!(await getSession()),
            einloesen: async (code) => {
                const { error } = await getSupabase().auth.verifyOtp({ token_hash: code, type: 'email' });
                if (error) throw error;
            },
        });

        const hash = window.location.hash;
        if (!hash) return false;

        // Check for Supabase error params (e.g. expired OTP)
        if (hash.includes('error=') && hash.includes('error_code=')) {
            // Clear the hash so the router doesn't choke on it
            window.location.hash = '#/auth';
            return false;
        }

        // Ein alter Link "Passwort zurücksetzen" (bis 9.11.2026 verschickt).
        // Passwörter gibt es nicht mehr; der Link meldet nur noch an – die
        // Sitzung daraus liest die Bibliothek beim Start selbst. Hier wird
        // nur die Adresse aufgeräumt, damit der Router nicht daran hängt.
        if (hash.includes('access_token=') && hash.includes('type=recovery')) {
            const params = new URLSearchParams(hash.substring(1));
            const accessToken = params.get('access_token');
            const refreshToken = params.get('refresh_token');
            if (accessToken && refreshToken) {
                try {
                    await getSupabase().auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
                } catch (e) {
                    console.error('[Anmeldung über alten Link]', e);
                }
            }
            window.location.hash = '#/';
        }

        return false;
    }

    /**
     * Gleich nach dem Anmelden – mit Code, Google oder Passkey, egal auf
     * welcher Seite. Wer noch keinen Namen gewählt hat, tut das jetzt; sonst
     * geht es mit weiter() dorthin, wo er hinwollte.
     *
     * Bis 30.12.2026 fragte nur der Start danach. Das reichte, solange Google
     * zurück auf eine neu geladene App leitete. Googles eigener Knopf
     * (src/googleKnopf.js, seit 20.11.) meldet ohne Neuladen an: die Frage
     * kam erst beim nächsten Öffnen, und bis dahin sahen alle den Namen aus
     * dem Google-Konto.
     */
    async nachAnmeldung(weiter) {
        // refreshSession() hat Auth.js schon abgewartet, das Profil ist frisch.
        const session = store.profilUnfertig ? await getSession() : null;
        if (!session) return weiter();
        this.showProfileSetup(session);
        // Ohne Neuladen merkt ein Vorleseprogramm vom Wechsel sonst nichts.
        // Nicht ins Namensfeld: das klappte am Handy gleich die Tastatur auf.
        this.root.querySelector('h1')?.focus({ preventScroll: true });
    }

    showProfileSetup(session) {
        // Solange zeichnet route() nichts: "Zurück" oder ein Abgleich nach
        // Googles Fenster liefe sonst in eine Seite, die niemand sieht.
        this._einrichtung = true;
        document.body.classList.remove('mit-landing');
        window.scrollTo(0, 0);
        this.root.innerHTML = '';
        const setupPage = ProfileSetupPage(session, () => {
            // Profile setup complete — smooth transition to app
            store.refreshSession().then(() => {
                // Fade out the setup page
                setupPage.classList.add('page--leaving');
                setTimeout(() => {
                    this._einrichtung = false;
                    // Weiter, wohin er wollte (Tagebuch, Einladung) – nur nicht
                    // zurück zur Anmeldung.
                    if (this.currentPath() === 'auth') history.replaceState(history.state, '', '#/');
                    this.buildLayout();
                    // Fade in the new layout
                    this.root.classList.add('app--entering');
                    setTimeout(() => this.root.classList.remove('app--entering'), 500);
                }, 400);
            });
        });
        this.root.appendChild(setupPage);
    }

    /**
     * Nach dem Abmelden (nachDemAbmelden() in utils.js): die Oberfläche neu
     * bauen statt die Seite neu zu laden. Das Neuladen zeigte einen dunklen
     * Moment zwischen zwei Anmeldemasken.
     *
     * Die Daten des Kontos hat store.logout() schon geleert. Hier geht, was
     * die Oberfläche selbst sich gemerkt hat: die Leiste (mit dem Punkt für
     * offene Anfragen), der Stand der besuchten Seiten (Scrollposition,
     * Suchtexte) und die Sperre für den nächsten Abgleich. Was je Konto
     * gemerkt ist (_einladungGeprueft und Co., istAdmin), gilt für das
     * nächste Konto ohnehin nicht.
     *
     * pushState statt location.hash: das löst kein hashchange aus, sonst
     * würde die Anmeldung gleich zweimal gezeichnet. Ohne eigenen Zustand,
     * wie ein Wechsel über location.hash auch.
     */
    nachAbmeldung() {
        this._einrichtung = false;
        this.positionsLaufBeenden();
        verlaufStand.vergessen();
        this._aktuellerHash = null;
        this._aktuellerEintrag = null;
        this._lastRefresh = 0;
        // Meldet sich dasselbe Konto gleich wieder an, soll das Abo wieder
        // in die Datenbank (mitteilungenWachhalten) – store.logout() hat es
        // dort entfernt.
        this._pushGeprueft = null;
        history.pushState(null, '', '#/auth');
        window.scrollTo(0, 0);
        this.buildLayout();
    }

    buildLayout() {
        this._layoutGebaut = true;
        this.root.innerHTML = '';

        // Ganz oben, über der Navigation: wessen Sicht gerade zu sehen ist.
        // Erst nachdem getSession() die Simulation bestätigt hat – den
        // Eintrag im sessionStorage kann jeder selbst setzen.
        if (simulation()) {
            getSession().then((sitzung) => {
                if (sitzung?.simuliert && simulation() && !this.root.querySelector('.simulations-leiste')) {
                    this.root.prepend(simulationsLeiste(simulation()));
                }
            }).catch(() => {});
        }

        const nav = Navigation();
        this.root.appendChild(nav);

        this.content = document.createElement('main');
        this.content.className = 'main-content';
        this.root.appendChild(this.content);

        // Listen for hash changes (remove old listener to prevent leaks on re-auth)
        if (this._routeHandler) window.removeEventListener('hashchange', this._routeHandler);
        this._routeHandler = () => this.route();
        window.addEventListener('hashchange', this._routeHandler);

        // Re-sync when the app becomes visible again. Without this, data is only
        // fetched on cold start and on route changes – a device that keeps the app
        // open in the background (installed PWA) would show a stale view forever,
        // even after someone edited a visit on another device.
        if (this._visibilityHandler) document.removeEventListener('visibilitychange', this._visibilityHandler);
        this._visibilityHandler = () => {
            if (document.visibilityState === 'visible') this.refreshFromCloud();
        };
        document.addEventListener('visibilitychange', this._visibilityHandler);

        // Netz ist wieder da: wartende Besuche hochschicken. Ohne Sitzung (sie
        // ließ sich offline nicht erneuern) erst den Abgleich, der sie holt.
        if (this._onlineHandler) window.removeEventListener('online', this._onlineHandler);
        this._onlineHandler = async () => {
            if (!store.isCloud && isSupabaseConfigured()) {
                try { await store.refreshSession(); } catch (e) { console.warn('[App] Abgleich nach Rückkehr des Netzes', e); }
            }
            this.ausstehendeSenden();
        };
        window.addEventListener('online', this._onlineHandler);

        this.route();
        this.reportSyncError();
    }

    /**
     * Ohne Netz geloggte Besuche übertragen und sagen, wie es ausging. Neu
     * gezeichnet wird nur, wenn sich etwas getan hat und niemand gerade tippt.
     */
    async ausstehendeSenden({ neuZeichnen = true } = {}) {
        let ergebnis;
        try {
            ergebnis = await store.ausstehendeUebertragen();
        } catch (e) {
            console.error('[App] Wartende Besuche übertragen', e);
            return;
        }
        if (!ergebnis?.uebertragen) return;
        const n = ergebnis.uebertragen;
        showToast(n === 1
            ? 'Der ohne Netz geloggte Besuch ist jetzt gespeichert.'
            : `${n} ohne Netz geloggte Besuche sind jetzt gespeichert.`);
        if (neuZeichnen && this._layoutGebaut && !['log', 'auth'].includes(this.currentPath()) && !ungesicherteEingabe()) {
            this.route();
        }
    }

    // Weist darauf hin, wenn angezeigte Daten aus dem lokalen Zwischenspeicher
    // stammen, weil der Abgleich mit der Cloud fehlgeschlagen ist. Ohne diesen
    // Hinweis wäre Veraltetes von Aktuellem nicht zu unterscheiden.
    reportSyncError() {
        if (!store.syncError) return;
        const message = store.syncError.userMessage || store.syncError.message;
        store.syncError = null;
        showError(message);
    }

    /** Neuer Besuch, oder Änderung an einem, der noch auf dem Gerät wartet. */
    offlineLoggenErlaubt(params) {
        if (!store.kannSpaeterUebertragen) return false;
        if (!params.edit) return true;
        return !!store.getAusstehendeBesuche().find(v => v.id === params.edit);
    }

    // Current route path, e.g. "diary" for "#/diary" or "log" for "#/log?edit=1"
    currentPath() {
        return (window.location.hash || '#/').slice(2).split('?')[0].split('/')[0];
    }

    /**
     * @param {object} [o]
     * @param {boolean} [o.erzwingen]  von Hand angestoßen (Ziehen im Feed):
     *   ohne die 30-Sekunden-Sperre
     */
    async refreshFromCloud({ erzwingen = false } = {}) {
        // Never blow away a half-filled form or an auth flow in progress
        if (['log', 'auth'].includes(this.currentPath())) return;
        if (this._refreshing) return;
        // Throttle so quick app switches don't cause a burst of requests
        if (!erzwingen && Date.now() - (this._lastRefresh || 0) < 30000) return;

        this._refreshing = true;
        try {
            if (isSupabaseConfigured()) await store.refreshSession();
            this._lastRefresh = Date.now();
            await this.ausstehendeSenden({ neuZeichnen: false });
            // Wer gerade etwas tippt, verliert es nicht: ein halber Kommentar,
            // eine Suche. Die Daten sind trotzdem frisch, zu sehen sind sie
            // beim nächsten Seitenwechsel.
            if (!ungesicherteEingabe()) this.route();
            this.reportSyncError();
        } catch (e) {
            console.error('[App] Abgleich beim Zurückkehren fehlgeschlagen', e);
            showError('Daten konnten nicht aktualisiert werden – der angezeigte Stand ist möglicherweise veraltet.');
        } finally {
            this._refreshing = false;
        }
    }

    /**
     * Seite für die Stellen, die ohne Netz nicht gehen. Besser als die
     * Anmeldemaske: die schlägt jemandem eine Anmeldung vor, der längst
     * angemeldet ist und sie ohne Netz gar nicht durchführen könnte.
     */
    offlineHinweis(path, params = {}) {
        const box = document.createElement('div');
        box.className = 'page empty-state offline-hinweis';
        box.innerHTML = `
            <p class="offline-hinweis__titel">${icon('globe', { className: 'icon--meta' })}Dafür fehlt gerade das Netz</p>
            <p>${path !== 'log'
                ? 'Diese Seite lädt Daten anderer Nutzer und braucht dafür eine Verbindung.'
                : params.edit
                    ? 'Einen gespeicherten Besuch ändern geht nur mit Verbindung – die Änderung soll ja auch auf deinen anderen Geräten ankommen. Neue Besuche kannst du auch ohne Netz loggen.'
                    : 'Zum Loggen brauchst du ein Konto. Melde dich an, sobald du wieder Netz hast.'}</p>
            <p class="text-muted">Dein Tagebuch, dein Profil und der Katalog sind auch ohne Netz da.</p>
            <a class="btn btn--primary" href="#/diary">Zum Tagebuch</a>
        `;
        // Versteckt: ein Tipp auf den Globus startet ein kleines Laufspiel, wie
        // das Dino-Spiel in Chrome. Es liegt im Service Worker bereit.
        box.querySelector('.offline-hinweis__titel').addEventListener('click', () => {
            import('./spiel/ZuSpaet.js').then(m => m.zuSpaetOeffnen()).catch(() => {});
        });
        return box;
    }

    /** Die Seite für einen unbekannten Weg in der App, wie 404.html. */
    nichtGefunden() {
        const box = document.createElement('div');
        box.className = 'page empty-state nicht-gefunden';
        box.innerHTML = `
            <p class="nicht-gefunden__zahl">404</p>
            <h1 class="nicht-gefunden__titel">Der Vorhang bleibt zu</h1>
            <p class="nicht-gefunden__witz">Diese Seite hat ihren Auftritt verpasst. Wie bei Lohengrin gilt: Nie sollst du nach ihr fragen.</p>
            <a class="btn btn--primary" href="#/">Zur Startseite</a>
            <p class="nicht-gefunden__wege"><a href="#/operas">Opern</a> · <a href="#/houses">Häuser</a> · <a href="#/diary">Tagebuch</a></p>
        `;
        // Ein Scheinwerfer sucht die leere Bühne ab (src/effekte.js).
        import('./effekte.js').then(m => m.scheinwerfer(box)).catch(() => {});
        return box;
    }

    /** Führt dieser Weg ohne Sitzung zur Anmeldung statt zur Seite? (siehe Auth-Wächter in route) */
    zurAnmeldung(path) {
        return isSupabaseConfigured() && !store.isCloud && GESCHUETZT.includes(path) && !store.isOfflineWithLocalUser;
    }

    /**
     * War die App schon offen, als eine neue Fassung herauskam, liegen ihre
     * Startmodule noch in der alten im Speicher. Eine Seite, die erst jetzt
     * geladen wird, ist dagegen neu – fehlt ihr dort etwas, geht sie nicht
     * auf (SyntaxError beim Import, 23.12.2026: 8 von 11 Seiten). Abhilfe ist
     * nur ein Neuladen, und das macht die App selbst.
     *
     * Ginge dabei etwas verloren, bleibt die alte Seite stehen, und ein
     * Hinweis bietet das Neuladen an. Die Adresse geht dann auf die alte
     * Seite zurück: ein zweites Tippen auf denselben Link löst sonst kein
     * hashchange mehr aus.
     *
     * @param {string} ziel  der Weg, der sich nicht öffnen ließ
     * @returns {boolean}  false: gerade erst neu geladen, daran liegt es nicht
     */
    nachUpdateNeuLaden(ziel) {
        // Schon dabei, oder inzwischen auf einer anderen Seite.
        if (this._laedtNeu || (window.location.hash || '#/') !== ziel) return true;
        try {
            if (Date.now() - Number(sessionStorage.getItem(NEU_GELADEN) || 0) < NEU_LADEN_PAUSE) return false;
        } catch { return false; }

        const neuLaden = () => {
            // Ohne den Vermerk kein Neuladen: er verhindert die Schleife.
            try { sessionStorage.setItem(NEU_GELADEN, String(Date.now())); } catch { return false; }
            this._laedtNeu = true;
            history.replaceState(history.state, '', ziel);
            window.location.reload();
            return true;
        };
        if (!this._aktuellerHash || !neuladenKostetEtwas()) return neuLaden();

        history.replaceState(history.state, '', this._aktuellerHash);
        showToast('OpernLog wurde aktualisiert. Speichere erst, was noch offen ist, und lade dann neu.', 'info', {
            aktion: { text: 'Neu laden', ausfuehren: neuLaden },
        });
        return true;
    }

    route(nachLaden = false) {
        if (this._einrichtung) return;

        // Das Menü schließt beim Seitenwechsel – gleich zu Beginn, nicht erst,
        // wenn die Seite steht: sonst klappte ein Menü, das man öffnet,
        // während eine Seite noch lädt (SEITEN_MODULE), unter dem Finger zu.
        if (!nachLaden) document.querySelector('.nav-links')?.classList.remove('nav-links--open');
        if (!nachLaden) document.body.classList.remove('mit-landing');

        // Deutsche Kurzform (#/oper/tosca): auf den Weg der App umschreiben,
        // ohne neuen Eintrag im Verlauf; hashchange ruft route() dann erneut.
        const alias = /^#\/([^/?]+)(.*)$/.exec(window.location.hash || '');
        if (alias && Object.hasOwn(WEG_ALIAS, decodeURIComponent(alias[1]).toLowerCase())) {
            let weg = WEG_ALIAS[decodeURIComponent(alias[1]).toLowerCase()];
            const rest = alias[2].replace(/^\/$/, '');
            // Ohne Kennung (#/oper/): die Übersicht statt "nicht gefunden".
            if (!rest || rest.startsWith('?')) weg = { opera: 'operas', house: 'houses', composer: 'operas' }[weg] || weg;
            const ziel = `#/${weg}${rest}`;
            history.replaceState(history.state, '', ziel);
            return this.route();
        }

        // e.g. #/log?edit=123
        const hash = window.location.hash || '#/';
        const withoutHash = hash.slice(2); // "log?edit=123"

        // Separate query string from the path
        const [fullPath, queryString] = withoutHash.split('?');
        const [path, ...rest] = fullPath.split('/');
        const param = rest.join('/');

        // "Vormerken" auf einer öffentlichen Seite (src/data/geplant.js): den
        // Abend merken und weiter, ohne neuen Eintrag im Verlauf – angemeldet
        // auf die Startseite, sonst zur Anmeldung. Eingetragen wird er in
        // vielleichtVormerkungNachholen().
        if (path === 'vormerken') {
            const abend = simulation() ? null : abendAusWeg(param);
            if (abend) vormerkungMerken(abend);
            const fremd = isSupabaseConfigured() && !store.isCloud && !store.isOfflineWithLocalUser;
            history.replaceState(history.state, '', abend && fremd ? '#/auth' : '#/');
            return this.route();
        }

        // Die Seite ist noch nicht geladen (SEITEN_MODULE): erst holen, dann
        // noch einmal – solange niemand inzwischen woandershin gegangen ist.
        // Bis dahin bleibt die alte Seite stehen, statt kurz leer zu werden.
        //
        // Nicht, wenn der Weg ohnehin zur Anmeldung führt (Auth-Wächter
        // unten): dann wurde erst das Modul einer Seite geladen, die niemand
        // zu sehen bekommt, und danach die Anmeldung ein zweites Mal gebaut –
        // was jemand dort inzwischen eingetippt hatte, war weg (abmelden.test.js
        // scheiterte daran, sobald das Laden länger dauerte).
        const fehlen = this.zurAnmeldung(path) ? [] : seitenFehlen(path);
        if (fehlen.length) {
            Promise.all(fehlen.map(seiteLaden)).then(() => {
                if ((window.location.hash || '#/') !== hash) return;
                try {
                    this.route(true);
                } catch (e) {
                    // Eben erst geladen und schon gescheitert: auch das kann
                    // an alten Dateien im Speicher liegen. Sonst ist es ein
                    // gewöhnlicher Fehler und geht ins Fehlerprotokoll.
                    if (!this.nachUpdateNeuLaden(hash)) throw e;
                }
            }, (e) => {
                console.error('[Seite laden]', path, e);
                if (e?.name === 'SyntaxError' && this.nachUpdateNeuLaden(hash)) return;
                showError('Die Seite ließ sich nicht laden – bitte prüfe die Verbindung und lade neu.', { melden: false });
            });
            return;
        }

        // Parse query params
        const params = {};
        if (queryString) {
            queryString.split('&').forEach(p => {
                const [key, value] = p.split('=');
                if (key) params[key] = decodeURIComponent(value || '');
            });
        }

        // Wo stand die Seite, die gerade verlassen wird? Beim hashchange ist
        // die Ansicht noch die alte – der Browser rollt bei einem Fragment
        // ohne Sprungmarke nicht von selbst. Deshalb lässt sich die Position
        // hier einfach ablesen; ein Scroll-Zuhörer wäre dafür nicht nötig.
        const gleicheRoute = hash === this._aktuellerHash;
        const zielPosition = gleicheRoute
            ? this.position()                             // Neuzeichnen derselben Seite
            : verlaufStand.lesen('position', 0);          // Rückkehr; eine neue Seite hat keine

        if (!gleicheRoute) this.positionSichern();
        this.positionsLaufBeenden();
        this._aktuellerHash = hash;
        this._aktuellerEintrag = verlaufStand.hier();

        this.titelSetzen();

        // Ohne Netz gar nicht erst anbieten, was zwingend ans Netz muss –
        // egal, ob die Sitzung gerade als angemeldet gilt. Ein Formular, das
        // beim Absenden scheitert, ist ärgerlicher als ein klarer Hinweis.
        // Loggen geht auch ohne Netz: der Besuch wartet dann auf dem Gerät.
        // Nur einen schon übertragenen zu ändern, braucht die Verbindung.
        if (store.isOffline && (path === 'community' || (path === 'log' && !this.offlineLoggenErlaubt(params)))) {
            this.content.innerHTML = '';
            this.content.appendChild(this.offlineHinweis(path, params));
            return;
        }

        // Auth guard for Supabase mode
        if (isSupabaseConfigured() && !store.isCloud) {
            // Ohne Netz zeigt die App das, was lokal liegt, statt zur Anmeldung
            // zu schicken. Sinn und Zweck eines Offline-Modus: das eigene
            // Tagebuch ist vollständig da, nur bestätigen lässt sich die
            // Anmeldung gerade nicht.
            const offlineErlaubt = ['diary', 'profile', 'visit', 'season', 'lists', 'wishlist', 'log', 'sammlungen'];

            if (GESCHUETZT.includes(path)) {
                if (store.isOfflineWithLocalUser && offlineErlaubt.includes(path)) {
                    // durchlassen – unten wird die Seite aus lokalen Daten gebaut
                } else if (store.isOfflineWithLocalUser) {
                    // Übrig bleiben die Seiten, die zwingend ans Netz müssen:
                    // Loggen schreibt, Community liest fremde Daten.
                    this.content.innerHTML = '';
                    this.content.appendChild(this.offlineHinweis(path, params));
                    return;
                } else {
                    this.content.innerHTML = '';
                    const authPage = AuthPage(() => this.nachAnmeldung(() => this.route()));
                    this.content.appendChild(authPage);
                    return;
                }
            }
        }

        // Wer zu einer Liste zurückkehrt, hat sie schon gesehen – die
        // Einblendung der Karten ist dann nur eine Wartezeit. Sie gilt für den
        // ersten Blick auf eine Seite, nicht für die Rückkehr.
        //
        // Als Klasse am Behälter statt als Angabe an jeder Seite: die Seiten
        // müssen dafür nichts vom Verlauf wissen. Umgeschaltet wird bei jedem
        // Aufruf, und weil der Inhalt darunter ohnehin neu gebaut wird, kann
        // keine Karte zurückbleiben, die dann doch noch einblendet.
        this.content.classList.toggle('main-content--sofort', zielPosition > 0);

        // Clear content
        this.content.innerHTML = '';

        // Der Browser meldet Netz, aber es kommt nichts durch (Funkloch, WLAN
        // ohne Internet): dann merkt es erst die Abfrage der Seite. Sie
        // bekommt den Hinweis von hier, bei anderen Fehlern null.
        const ohneNetz = (e) => (istVerbindungsfehler(e) ? this.offlineHinweis(path, params) : null);

        let page;

        switch (path) {
            case '':
            case 'home':
                // Ohne Konto: zuerst die Werbeseite (components/Landing.js).
                if (isSupabaseConfigured() && landingZeigen({ angemeldet: !!store.isCloud, offlineNutzer: !!store.isOfflineWithLocalUser })) {
                    page = LandingPage({ stoebern: () => this.route() });
                    break;
                }
                page = HomePage();
                // Von Hand aktualisieren: oben ziehen (nur installiert).
                ziehenZumAktualisieren(page, () => this.refreshFromCloud({ erzwingen: true }));
                break;
            case 'houses':
                page = SEITEN_GELADEN.HousesPage();
                break;
            case 'house':
                page = SEITEN_GELADEN.HouseDetailPage(param);
                break;
            case 'operas':
                page = SEITEN_GELADEN.OperasPage();
                break;
            case 'opera':
                page = SEITEN_GELADEN.OperaDetailPage(param);
                break;
            case 'composer':
                page = SEITEN_GELADEN.ComposerDetailPage(param);
                break;
            case 'person':
                // #/person ohne Namen: die Übersicht (seit 1.12.2026).
                page = param ? SEITEN_GELADEN.PersonDetailPage(param) : SEITEN_GELADEN.PersonenPage();
                break;
            case 'personen':
                page = SEITEN_GELADEN.PersonenPage();
                break;
            case 'datenschutz':
                page = SEITEN_GELADEN.DatenschutzPage();
                break;
            case 'abbestellen':
                // Link aus der Monatsmail, ohne Anmeldung (seit 4.12.2026).
                page = SEITEN_GELADEN.AbbestellenPage(params);
                break;
            case 'bildnachweise':
                page = SEITEN_GELADEN.BildnachweisePage();
                break;
            case 'einstellungen':
                page = SEITEN_GELADEN.EinstellungenPage();
                break;
            case 'log':
                page = SEITEN_GELADEN.LogVisitPage(params);
                break;
            case 'diary':
                page = SEITEN_GELADEN.DiaryPage();
                break;
            case 'visit':
                page = SEITEN_GELADEN.VisitDetailPage(param);
                break;
            case 'profile':
                page = SEITEN_GELADEN.ProfilePage(param || 'user-me', { ohneNetz });
                break;
            case 'lists':
                page = SEITEN_GELADEN.ListsPage();
                break;
            case 'list':
                page = SEITEN_GELADEN.ListDetailPage(param);
                break;
            case 'wishlist': {
                // Redirect to the wishlist's list detail page
                const wl = store.getWishlist();
                if (wl) {
                    page = SEITEN_GELADEN.ListDetailPage(wl.id);
                } else {
                    page = SEITEN_GELADEN.WishlistPage();
                }
                break;
            }
            case 'community':
                page = SEITEN_GELADEN.CommunityPage({ ohneNetz });
                break;
            case 'naehe':
                page = SEITEN_GELADEN.NaehePage();
                break;
            case 'sammlungen':
                // #/sammlungen/ring springt zur Sammlung.
                page = SEITEN_GELADEN.SammlungenPage(param);
                break;
            case 'season':
                // #/season zeigt die zuletzt abgeschlossene Spielzeit,
                // #/season/2025 eine bestimmte.
                page = SEITEN_GELADEN.SeasonReviewPage(param);
                break;
            case 'auth':
                page = AuthPage(() => this.nachAnmeldung(() => {
                    // refreshSession() was already awaited in Auth.js before onSuccess fires
                    // Only set hash – hashchange listener will trigger route() automatically
                    window.location.hash = '#/';
                    // Rebuild layout (nav etc.) since we're coming from auth-only view
                    if (!document.querySelector('.main-nav')) {
                        this.buildLayout();
                    }
                }));
                break;
            case 'invite':
                page = SEITEN_GELADEN.InvitePage(param || null, { nachAnmeldung: (weiter) => this.nachAnmeldung(weiter) });
                break;
            default:
                // Ein Weg, den es nicht gibt: sagen statt still die
                // Startseite zu zeigen (27.11.2026, wie 404.html für die
                // Adressen ohne #).
                page = UEBERGANG.includes(path) || !hash.startsWith('#/') ? HomePage() : this.nichtGefunden();
        }

        this.content.appendChild(page);
        this.titelSetzen(path, page);
        // Die Werbeseite hat ihren eigenen Kopf; Leiste und Menü treten zurück.
        document.body.classList.toggle('mit-landing', page.classList.contains('landing'));
        this.vielleichtEinladungEinloesen(path);
        this.vielleichtFolgenNachholen(path);
        this.vielleichtVormerkungNachholen(path);
        this.vielleichtWillkommenZeigen(path);
        this.vielleichtNachMitteilungenFragen(path);
        this.mitteilungenWachhalten();
        this.vielleichtNeuigkeitZeigen(path);

        this.stellePositionWiederher(zielPosition);
    }

    /**
     * Titel des Browser-Tabs (seit 24.12.2026): "Tosca – OpernLog". Vorher hieß
     * jede Seite gleich, auch im Verlauf und unter den Lesezeichen. Er kommt
     * aus der Überschrift der Seite, beim Abend aus dem Werk. Fremde Profile
     * und Listen bekommen sie erst nach dem Laden, deshalb der Beobachter; er
     * endet mit dem ersten Titel oder dem nächsten Seitenwechsel.
     *
     * In der installierten App schreibt der Browser den Namen selbst davor.
     */
    titelSetzen(path = '', page = null) {
        this._titelBeobachter?.disconnect();
        document.title = 'OpernLog – Dein Operntagebuch';
        if (!page || ['', 'home', 'auth'].includes(path) || page.matches('.landing, .page--home')) return;
        const setzen = () => {
            const text = page.querySelector('h1, .review-card__opera-title')?.textContent.replace(/\s+/g, ' ').trim();
            if (!text) return false;
            const titel = path === 'season' ? `Spielzeit ${text}` : text;
            document.title = istInstalliert() ? titel : `${titel} – OpernLog`;
            return true;
        };
        if (setzen()) return;
        this._titelBeobachter = new MutationObserver((_, b) => { if (setzen()) b.disconnect(); });
        this._titelBeobachter.observe(page, { childList: true, subtree: true });
    }

    /**
     * Wer ohne Konto auf "Folgen" tippte, folgt nach der Anmeldung
     * (src/data/folgen.js) – egal, wo er danach ankommt. Wie bei Einladungen
     * einmal je Seitenaufruf und Konto, nie in der Simulation.
     */
    vielleichtFolgenNachholen(path) {
        if (simulation()) return;
        if (!store.isCloud || store.isOffline || path === 'auth') return;
        const profil = store._profile;
        if (!profil?.id || this._folgenGeprueft === profil.id) return;
        const name = offenesFolgen();
        if (!name) return;
        this._folgenGeprueft = profil.id;
        store.personFolgen(name).then(() => {
            folgenVergessen();
            showToast(`Du folgst jetzt ${name}.`);
            if (['person', 'personen'].includes(this.currentPath()) && !ungesicherteEingabe()) this.route();
        }).catch((e) => console.warn('[Folgen] nicht nachgeholt', e));
    }

    /**
     * Der Abend, den jemand auf einer öffentlichen Seite vorgemerkt hat
     * (src/data/geplant.js), kommt auf die Startseite, sobald er angemeldet
     * ist. Erst wenn die eigenen Abende aus der Cloud da sind: vorher wäre
     * nicht zu sehen, ob er dort schon steht. Klappt es nicht, wartet er bis
     * zum nächsten Seitenaufruf.
     */
    vielleichtVormerkungNachholen(path) {
        if (simulation()) return;
        if (!store.isCloud || store.isOffline || !store.abgeglichen || path === 'auth') return;
        const profil = store._profile;
        if (!profil?.id || this._vormerkungGeprueft === profil.id) return;
        const abend = offeneVormerkung(heuteIso());
        if (!abend) return;
        // Vom Admin ergänzte Werke und Häuser kommen etwas später in den
        // Katalog; danach wird neu gezeichnet und hier noch einmal gefragt.
        const werk = operas.find(o => o.id === abend.operaId);
        if (!werk || !operaHouses.some(h => h.id === abend.houseId)) return;
        this._vormerkungGeprueft = profil.id;
        const schonDa = !!store.planFuer(abend.operaId, abend.houseId, abend.datum);
        store.vormerken(abend).then(() => {
            vormerkungVergessen();
            showToast(`${schonDa ? 'Schon vorgemerkt' : 'Vorgemerkt'}: ${werk.title}, ${terminMitWochentag(abend.datum)}`);
            if (!schonDa && ['', 'home'].includes(this.currentPath()) && !ungesicherteEingabe()) this.route();
        }).catch((e) => {
            console.warn('[Vormerken] nicht nachgeholt', e);
            showError('Vormerken hat nicht geklappt – beim nächsten Öffnen versucht es die App noch einmal.', { melden: false });
        });
    }

    /**
     * Eine Einladung, die auf ihr Konto wartet (src/einladung.js), annehmen –
     * sobald jemand angemeldet ist, egal auf welcher Seite er ankommt. Auf
     * der Einladungsseite selbst nimmt die Seite sie an. Einmal je
     * Seitenaufruf und Konto; ohne Netz beim nächsten Start.
     */
    vielleichtEinladungEinloesen(path) {
        // In der Simulation (src/simulation.js) nichts annehmen, nichts fragen,
        // nichts vorstellen – das alles gehört zum Konto des Nutzers.
        if (simulation()) return;
        if (!store.isCloud || store.isOffline || ['auth', 'invite'].includes(path)) return;
        const profil = store._profile;
        if (!profil?.id || this._einladungGeprueft === profil.id) return;
        const code = offeneEinladung();
        if (!code) return;
        this._einladungGeprueft = profil.id;
        acceptInvite(code).then((ergebnis) => {
            if (ergebnis.success) {
                einladungVergessen();
                const name = ergebnis.friend?.username;
                showToast(name ? `Du und ${name} seid jetzt befreundet.` : 'Die Einladung ist angenommen – ihr seid jetzt befreundet.');
                // Auf Startseite und Freunde-Seite gehören die neuen Freunde gleich dazu.
                if (['', 'home', 'community'].includes(this.currentPath()) && !ungesicherteEingabe()) this.route();
                return;
            }
            if (endgueltigGescheitert(ergebnis.error)) {
                einladungVergessen();
                // Den eigenen Link geöffnet: das ist kein Fehler, den man sehen muss.
                if (!/eigenen/i.test(ergebnis.error)) showError(`Einladung: ${ergebnis.error}`);
            }
        }).catch((e) => console.warn('[Einladung] nicht angenommen', e));
    }

    /**
     * Beim ersten Anmelden eines neuen, noch leeren Kontos: das Karussell
     * "Was hast du schon gesehen?" (components/Willkommen.js). Es kommt vor
     * der Frage nach Mitteilungen – die wartet, bis es zu ist. Danach wird
     * die Seite neu gezeichnet: auf der Startseite steht dann, was noch fehlt.
     */
    vielleichtWillkommenZeigen(path) {
        if (simulation()) return;
        if (!store.isCloud || ['auth', 'invite'].includes(path)) return;
        const profil = store._profile;
        // Erst wenn die Abende aus der Cloud da sind: bis dahin sieht jedes
        // Konto leer aus. Der nächste Aufruf kommt mit dem Neuzeichnen danach.
        if (!profil?.id || !store.abgeglichen || this._willkommenGeprueft === profil.id) return;
        // Liegt gerade ein anderes Fenster obenauf, wird beim nächsten
        // Zeichnen wieder geprüft – nicht für diesen Seitenaufruf aufgegeben.
        if (document.querySelector('.modal.modal--active')) return;
        this._willkommenGeprueft = profil.id;
        try {
            const faellig = willkommenFaellig({
                profilId: profil.id,
                profilErstellt: profil.created_at,
                abende: (store.getVisitsByUser('user-me') || []).length,
                gesehen: store.getSeenOperas().length,
            });
            if (!faellig) return;
            willkommenFenster({
                onFertig: () => {
                    if (!ungesicherteEingabe()) this.route();
                    else this.vielleichtNachMitteilungenFragen(this.currentPath());
                },
            });
        } catch (e) {
            console.warn('[Willkommen] nicht gezeigt', e);
        }
    }

    /**
     * Beim ersten Anmelden eines neuen Kontos auf diesem Gerät: Mitteilungen?
     * Einmal pro Seitenaufruf und Konto geprüft; ob die Frage fällig ist,
     * entscheidet mitteilungenFrageFaellig(). Nicht über der Anmeldung und
     * nicht über dem Annehmen einer Einladung – dort geht es gerade um etwas
     * anderes, gefragt wird auf der nächsten Seite.
     */
    vielleichtNachMitteilungenFragen(path) {
        if (simulation()) return;
        if (!store.isCloud || ['auth', 'invite'].includes(path)) return;
        const profil = store._profile;
        if (!profil?.id || this._mitteilungenGeprueft === profil.id) return;
        // Erst das Willkommen: solange es offen ist oder noch nicht feststeht,
        // ob es kommt (die Abende sind noch unterwegs), wird nicht gefragt.
        // Sonst läge bei langsamem Netz die Frage zuerst da, und das
        // Willkommen käme in diesem Seitenaufruf gar nicht mehr. Ohne Netz
        // bleibt die Frage damit aus – sie braucht es ohnehin.
        if (document.querySelector('.willkommen') || this._willkommenGeprueft !== profil.id) return;
        this._mitteilungenGeprueft = profil.id;
        try {
            // Wer schon abonniert hat, hat die Erlaubnis erteilt – und dann
            // ist die Frage nicht mehr fällig. Ein eigener Blick aufs Abo
            // erübrigt sich.
            let nachUmzug = false;
            try { nachUmzug = localStorage.getItem(UMZUG_MITTEILUNGEN) === '1'; } catch { /* egal */ }
            if (!mitteilungenFrageFaellig({ profilErstellt: profil.created_at, nachUmzug })) return;
            try { localStorage.removeItem(UMZUG_MITTEILUNGEN); } catch { /* egal */ }
            if (!document.querySelector('.mitteilungen-frage')) mitteilungenFrage();
        } catch (e) {
            console.warn('[Mitteilungen] Frage nicht gestellt', e);
        }
    }

    /**
     * Mitteilungen bleiben an, bis man sie ausschaltet (Jonas, 4.12.2026,
     * siehe src/push.js): einmal je Seitenaufruf und Konto das Abo dieses
     * Geräts wieder dem Konto zuordnen – etwa nach Ab- und Anmelden – oder
     * erneuern, wenn der Browser es verworfen hat. In die Datenbank schreibt
     * das höchstens einmal am Tag. Fragt nie nach einer Erlaubnis.
     */
    mitteilungenWachhalten() {
        if (simulation() || !store.isCloud) return;
        const id = store._profile?.id;
        if (!id || this._pushGeprueft === id) return;
        this._pushGeprueft = id;
        pushAn({ selten: true }).catch(e => console.warn('[Push] nicht geprüft', e));
    }

    /**
     * Einmal je Gerät: was das letzte große Update gebracht hat (siehe
     * neuigkeiten.js). Nicht über der Anmeldung und nicht über einem anderen
     * Fenster, etwa der Frage nach Mitteilungen – dann beim nächsten Start.
     * Ist das Profil beim ersten Zeichnen noch nicht da, kommt der Aufruf
     * wieder, wenn init() nach dem Abgleich neu zeichnet.
     */
    vielleichtNeuigkeitZeigen(path) {
        if (simulation()) return;
        if (!store.isCloud || ['auth', 'invite'].includes(path)) return;
        const profil = store._profile;
        if (!profil?.id || this._neuigkeitGeprueft === profil.id) return;
        this._neuigkeitGeprueft = profil.id;
        try {
            if (!neuigkeitFaellig({ profilErstellt: profil.created_at })) return;
            if (document.querySelector('.modal.modal--active')) return;
            neuigkeitFenster();
        } catch (e) {
            console.warn('[Neuigkeit] nicht gezeigt', e);
        }
    }

    /**
     * Zurück zu einer Liste soll dort landen, wo man sie verlassen hat – wer
     * sich durch 106 Werke gescrollt hat, will nach einem Blick auf eines
     * davon nicht wieder ganz oben anfangen.
     *
     * Mehrere Versuche, weil die Seite nach dem Einhängen noch wächst: Bilder
     * bekommen ihre Höhe erst beim Laden, und einige Seiten zeichnen nach,
     * wenn Daten da sind. Ein einzelnes scrollTo träfe dann auf ein zu kurzes
     * Dokument und würde abgeschnitten.
     */
    stellePositionWiederher(ziel) {
        this.positionsLaufBeenden();

        // Immer ohne Animation. Für die Seite gilt scroll-behavior: smooth,
        // und das ist beim Wechsel der Ansicht falsch: der Browser scrollt
        // dann sichtbar durch die ganze Liste, und weil die Wiederholungen
        // unten jeweils eine neue Animation anstoßen, schaukelt sich das auf –
        // gemessen landete eine Rückkehr statt bei 1396 bei 2691.
        const springe = (y) => window.scrollTo({ top: y, left: 0, behavior: 'instant' });

        if (!ziel) {
            springe(0);
            // Der Nachschlag fängt Seiten ab, die gleich noch wachsen und den
            // Browser sonst eine alte Position wiederherstellen ließen.
            this._positionsLauf = setTimeout(() => springe(0), 50);
            return;
        }

        // Fertig, sobald die Position sitzt. Lädt die Seite noch nach (Feed,
        // fremdes Profil, alles nach einem Neuladen der App), wartet der Lauf
        // darauf – höchstens fünf Sekunden, falls sie kürzer geworden ist als
        // beim Verlassen, und nur, bis jemand selbst scrollt oder tippt.
        this._positionsZiel = ziel;
        const beenden = () => this.positionsLaufBeenden();
        EINGABEN.forEach(art => window.addEventListener(art, beenden, { capture: true, passive: true }));
        this._eingabenLoesen = () => EINGABEN.forEach(art => window.removeEventListener(art, beenden, { capture: true }));

        let versuche = 0;
        const versuch = () => {
            springe(ziel);
            versuche += 1;
            if (Math.abs(window.scrollY - ziel) <= 2 || versuche >= 125) beenden();
            else this._positionsLauf = setTimeout(versuch, 40);
        };
        versuch();
    }

    /** Wo die Seite steht – oder gleich stehen soll, wenn sie noch nachlädt. */
    position() {
        return this._positionsZiel ?? window.scrollY;
    }

    positionSichern() {
        if (this._aktuellerEintrag) verlaufStand.merken('position', this.position(), this._aktuellerEintrag);
    }

    positionsLaufBeenden() {
        clearTimeout(this._positionsLauf);
        this._positionsZiel = null;
        this._eingabenLoesen?.();
        this._eingabenLoesen = null;
    }
}

// Start
// Nicht abgefangene Fehler ins Fehlerprotokoll (src/fehlerprotokoll.js) –
// vor dem Start der App, damit auch Fehler beim Start ankommen.
fehlerprotokollEinrichten({ senden: fehlerMelden, angemeldet: () => store.isCloud });

new App();
