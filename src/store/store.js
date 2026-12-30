// Store – Hybrid: Supabase (Cloud) + localStorage (Offline-Fallback)
import { seenOperaList } from '../data/seenOperas.js';
import { abendZahl } from '../data/abende.js';
import { planZuBesuch } from '../data/geplant.js';
import { folgenEintrag } from '../data/folgen.js';
import { favoriten } from '../data/favorites.js';
import { isSupabaseConfigured } from '../config.js';
import * as sb from './supabase.js';
import { pushBeimAbmelden } from '../push.js';
import { heuteIso } from '../utils.js';
import { vergessen as feedVergessen } from '../feedVorrat.js';

import { simulation, simulationVergessen, neuAufbauen } from '../simulation.js';

const STORAGE_KEY = 'opernlog_data';
const STORE_VERSION = 3;

// Wie lange ein Besuch höchstens auf den Server wartet, bevor er als
// "ausstehend" auf dem Gerät bleibt. Im Theater gibt es oft Netz, das keines
// ist: das Telefon meldet Verbindung, aber nichts kommt durch.
const HOCHLADEN_GEDULD_MS = 12000;

/**
 * Eine Kennung für einen neuen Besuch, schon im Browser vergeben. Damit ist
 * das Hochladen wiederholbar: kam ein erster Versuch doch an, scheitert der
 * zweite am Primärschlüssel, und das heißt dann "schon da" statt "doppelt".
 */
function neueKennung() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    const b = globalThis.crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Lag es am Netz – oder hat der Server den Besuch abgelehnt? */
function istNetzfehler(e) {
    if (!e) return false;
    if (e.transient || e.code === 'ZEIT') return true;
    return e instanceof TypeError || /failed to fetch|networkerror|network error|load failed|timeout/i.test(String(e.message || ''));
}

function getDefaultData() {
    return {
        version: STORE_VERSION,
        currentUser: {
            id: 'user-me',
            name: 'Opernfan',
            avatar: 'OF',
            avatarIcon: '',
            bio: 'Leidenschaftlicher Opernbesucher.',
            joined: new Date().toISOString().split('T')[0],
        },
        friends: [],
        follows: [],
        myVisits: [],
        myLists: [],
        // Werke, die man vor OpernLog gesehen hat – nur die Kennung, ohne
        // Datum, Haus oder Bewertung. Bewusst getrennt von myVisits.
        seenOperas: [],
        // Vorgemerkte Abende aus dem Spielplan (src/data/geplant.js), privat.
        geplant: [],
        // Personen, denen man folgt (src/data/folgen.js), privat: [{ schluessel, name }].
        gefolgt: [],
    };
}

class Store {
    constructor() {
        this.data = this.load();
        this.listeners = [];
        this._session = null;
        this._profile = null;
        this._cloudMode = false;
        // Ob Abende und Markierungen seit dem Laden der Seite einmal frisch
        // aus der Cloud kamen. Vorher weiß niemand, ob ein Konto leer ist
        // oder nur noch nicht geladen – das Willkommen (main.js) wartet darauf.
        this.abgeglichen = false;
        this.pendingSuggestions = { opera: false, house: false };


        // Initialize Supabase session
        if (isSupabaseConfigured()) {
            this.initCloud();
        }
    }

    async initCloud() {
        try {
            // Use waitForInitialSession to properly handle OAuth redirects
            const session = await sb.waitForInitialSession();
            if (session) {
                this._session = session;
                // Angemeldet ist, wer eine Sitzung hat. Diese Zeile stand
                // früher hinter dem Profilabruf – und der geht übers Netz.
                // Ohne Netz warf er, _cloudMode blieb false, und die
                // Zugriffssperre im Router schickte einen angemeldeten Nutzer
                // auf die Anmeldeseite. Genau das war offline zu sehen.
                this._cloudMode = true;

                try {
                    this._profile = await sb.getProfile(session.user.id);
                } catch (e) {
                    console.error('[Store] Profil laden fehlgeschlagen', e);
                    // Kein Abbruch: der Name steht auch in data.currentUser,
                    // dort hat ihn der letzte gelungene Abgleich abgelegt.
                }
            }
        } catch (e) {
            // Beim Start weiterlaufen, aber den Zustand festhalten statt ihn
            // nur in die Konsole zu schreiben.
            console.error('[Store] Cloud-Init fehlgeschlagen', e);
            this.syncError = e;
        }
    }

    get isCloud() { return this._cloudMode && this._session; }
    get isConfigured() { return isSupabaseConfigured(); }

    /**
     * Ohne Netz kann die Anmeldung nicht bestätigt werden: Supabase liest die
     * Sitzung zwar aus dem Speicher, kann das Token aber nicht erneuern und
     * meldet dann "keine Sitzung". Für die App sah das aus wie abgemeldet –
     * und ein angemeldeter Nutzer landete im Flugzeug auf der Anmeldeseite,
     * statt sein Tagebuch zu sehen, das vollständig lokal vorliegt.
     *
     * Der letzte gelungene Abgleich hat die eigene Kennung lokal hinterlegt.
     * Sie zusammen mit navigator.onLine === false ist der Beleg dafür, dass
     * hier jemand angemeldet ist und nur gerade kein Netz hat.
     */
    get isOfflineWithLocalUser() {
        return this.isOffline
            && !this.isCloud
            && !!this.data.currentUser?.id;
    }

    /** Der Browser meldet ausdrücklich "kein Netz" (Flugmodus, WLAN aus). */
    get isOffline() { return navigator.onLine === false; }

    /**
     * Kann ein Besuch, der jetzt nicht hochgeht, später übertragen werden?
     * Nur mit Konto: angemeldet, oder ohne Netz mit einer Kennung, die der
     * letzte Abgleich hinterlegt hat ('user-me' ist bloß der Platzhalter).
     */
    get kannSpaeterUebertragen() {
        return isSupabaseConfigured() && (this.isCloud
            || (this.isOffline && !!this.data.currentUser?.id && this.data.currentUser.id !== 'user-me'));
    }

    /**
     * Gehört das, was hier gespeichert wird, zu einem Konto? Mit Supabase nur
     * angemeldet (oder ohne Netz mit hinterlegter Kennung). Ohne Supabase
     * läuft die App rein lokal, dann ja.
     *
     * Anlass: abgemeldet ließ sich eine Wunschliste anlegen. Sie lag nur im
     * Browser, tauchte nirgends sonst auf und war nach der Anmeldung weg.
     */
    get hatKonto() {
        if (!isSupabaseConfigured()) return true;
        return !!this.isCloud
            || (this.isOffline && !!this.data.currentUser?.id && this.data.currentUser.id !== 'user-me');
    }

    _kontoNoetig() {
        if (this.hatKonto) return;
        throw Object.assign(new Error('Ohne Anmeldung'), {
            code: 'OHNE_KONTO',
            userMessage: 'Dafür brauchst du ein Konto – melde dich an oder registriere dich.',
        });
    }

    /** Besuche, die auf diesem Gerät auf die Übertragung warten. */
    getAusstehendeBesuche() {
        return (this.data.myVisits || []).filter(v => v.ausstehend);
    }

    // Letzter fehlgeschlagener Abgleich mit der Cloud, oder null.
    // Wird gesetzt, wenn lokale Daten angezeigt werden, die womöglich veraltet
    // sind – die Oberfläche kann darauf hinweisen, statt Veraltetes als
    // aktuell auszugeben.
    syncError = null;

    // Je Bereich (listen, besuche, gesehen, geplant, andenken): wie viele
    // Schreibzugriffe abgeschlossen und wie viele noch unterwegs sind. Siehe
    // _schreiben().
    _aenderungen = {};

    _zaehler(bereich) {
        return (this._aenderungen[bereich] ||= { fertig: 0, laufend: 0 });
    }

    /**
     * Schreibt in die Cloud und zählt für den Bereich mit. Ein Abgleich, der
     * gleichzeitig läuft, kann den Stand von vor diesem Schreiben lesen.
     * Übernähme er ihn, verschwände die Änderung auf dem Gerät bis zum
     * nächsten Abgleich – oder ein gelöschter Eintrag stünde wieder da.
     */
    async _schreiben(bereich, anfrage) {
        const z = this._zaehler(bereich);
        z.laufend++;
        try {
            return await anfrage();
        } finally {
            z.laufend--;
            z.fertig++;
        }
    }

    /** Ist gerade etwas auf dem Weg in die Cloud? Ein Neuladen bräche es ab. */
    schreibtGerade() {
        return Object.values(this._aenderungen).some(z => z.laufend > 0);
    }

    /**
     * Vor dem Lesen eines Bereichs aufrufen. Die zurückgegebene Prüfung sagt
     * nach dem Lesen, ob die Antwort übernommen werden darf: nur wenn seitdem
     * nichts geschrieben wurde und nichts mehr unterwegs ist.
     */
    _nochAktuell(bereich) {
        const z = this._zaehler(bereich);
        const fertig = z.fertig;
        return () => z.fertig === fertig && z.laufend === 0;
    }

    /** Eigene Listen aus der Cloud; doppelte Wunschlisten werden dabei aufgeräumt. */
    async _listenAbgleichen(nochAktuell) {
        const cloudLists = await sb.getMyListsCloud();

        // Auto-deduplicate wishlists
        const wishlists = cloudLists.filter(l => l.type === 'wishlist');
        if (wishlists.length > 1) {
            for (let i = 1; i < wishlists.length; i++) {
                const dupe = wishlists[i];
                try {
                    await sb.deleteListCloud(dupe.id);
                    const index = cloudLists.findIndex(l => l.id === dupe.id);
                    if (index !== -1) cloudLists.splice(index, 1);
                } catch (e) {
                    // Nicht kritisch: das Duplikat bleibt bestehen
                    console.error('[Store] Doppelte Wunschliste löschen', e);
                }
            }
        }

        if (!nochAktuell()) return;
        this.data.myLists = cloudLists.map(l => ({
            id: l.id,
            userId: 'user-me',
            name: l.name,
            description: l.description || '',
            type: l.type || 'operas',
            items: l.items || [],
            isPublic: l.is_public !== false,
            likes: l.likes || 0,
            comments: l.comments || [],
        }));
    }

    /** Eigene Abende aus der Cloud, dazu was nur auf diesem Gerät wartet. */
    async _besucheAbgleichen(nochAktuell) {
        const cloudVisits = await sb.getMyVisitsCloud();
        if (!nochAktuell()) return;
        // Was noch auf dem Gerät wartet, bleibt stehen – außer es
        // ist inzwischen doch angekommen (ein Versuch, dessen
        // Antwort im Funkloch verloren ging).
        const angekommen = new Set(cloudVisits.map(v => String(v.id)));
        const ausstehend = this.getAusstehendeBesuche().filter(v => !angekommen.has(String(v.id)));
        this.data.myVisits = [...ausstehend, ...cloudVisits.map(v => ({
            ...sb.mapCloudVisit(v),
            // Eigene Besuche laufen in der Oberfläche unter 'user-me'
            userId: 'user-me',
            createdAt: v.created_at?.split('T')[0] || v.date,
        }))];
    }

    /**
     * Fehlt dem Konto noch die Einrichtung (pages/ProfileSetup.js)? Bei Google
     * übernimmt die Datenbank den Namen von dort, bis jemand selbst einen
     * wählt. Ohne geladenes Profil false: ein Abruf, der scheiterte, darf
     * niemanden durch eine Einrichtung schicken, die längst erledigt ist.
     */
    get profilUnfertig() {
        return !!this._profile && this._profile.profile_complete !== true;
    }

    async refreshSession() {
        if (!isSupabaseConfigured()) return;
        // Welche Teilbereiche sich nicht abgleichen ließen. Der Abgleich bricht
        // nicht komplett ab, wenn ein Bereich scheitert – aber er tut auch
        // nicht so, als wäre alles frisch.
        const failures = [];
        this.syncError = null;

        const session = await sb.getSession();
        if (session) {
            this._session = session;
            this._cloudMode = true;   // siehe initCloud()

            // Zwischen "Profil gibt es nicht" und "Profil ließ sich nicht
            // laden" muss unterschieden werden: im ersten Fall wird unten eins
            // angelegt, im zweiten wäre das falsch – offline etwa gibt es das
            // Profil ja, es ist nur gerade nicht erreichbar.
            let profilFehler = null;
            try {
                this._profile = await sb.getProfile(session.user.id);
            } catch (e) {
                console.error('[Store] Profil laden fehlgeschlagen', e);
                profilFehler = e;
            }

            if (profilFehler) {
                failures.push('Profil');
            } else if (this._profile) {
                this.data.currentUser = {
                    ...this.data.currentUser,
                    id: this._profile.id,
                    name: this._profile.username,
                    avatar: this._profile.avatar_initials || this._profile.username?.slice(0, 2).toUpperCase() || 'OF',
                    avatarIcon: this._profile.avatar_icon || '',
                    bio: this._profile.bio || '',
                    joined: this._profile.created_at?.split('T')[0] || this.data.currentUser.joined,
                    stammhaus: this._profile.stammhaus || '',
                    lieblingskomponist: this._profile.lieblingskomponist || '',
                };

                // Listen, Abende, Markierungen und Vorschläge hängen nicht
                // voneinander ab und kommen deshalb gleichzeitig. Nacheinander
                // addierten sich bei jeder Rückkehr in die App ein Dutzend
                // Wartezeiten. Jeder Bereich scheitert für sich; die Liste der
                // Fehlschläge bleibt in fester Reihenfolge, damit die Meldung
                // nicht springt.
                //
                // Was während des Lesens geändert wurde, bleibt lokal stehen
                // statt der Antwort (_nochAktuell); der nächste Abgleich holt
                // den Rest.
                const gesehenAktuell = this._nochAktuell('gesehen');
                const geplantAktuell = this._nochAktuell('geplant');
                const gefolgtAktuell = this._nochAktuell('gefolgt');
                const bereiche = await Promise.all([
                    this._listenAbgleichen(this._nochAktuell('listen')).then(() => null, (e) => {
                        console.error('[Store] Listen-Abgleich fehlgeschlagen', e);
                        return 'Listen';
                    }),
                    this._besucheAbgleichen(this._nochAktuell('besuche')).then(() => null, (e) => {
                        console.error('[Store] Besuche-Abgleich fehlgeschlagen', e);
                        return 'Besuche';
                    }),
                    sb.getSeenOperasCloud().then((gesehen) => { if (gesehenAktuell()) this.data.seenOperas = gesehen; return null; }, (e) => {
                        console.error('[Store] Abgleich der gesehenen Werke fehlgeschlagen', e);
                        return 'Gesehene Werke';
                    }),
                    sb.getGeplanteBesucheCloud().then((plaene) => { if (geplantAktuell()) this.data.geplant = plaene; return null; }, (e) => {
                        console.error('[Store] Abgleich der geplanten Besuche fehlgeschlagen', e);
                        return 'Geplante Besuche';
                    }),
                    sb.getPersonenFolgenCloud().then((liste) => { if (gefolgtAktuell()) this.data.gefolgt = liste; return null; }, (e) => {
                        console.error('[Store] Abgleich der gefolgten Personen fehlgeschlagen', e);
                        return 'Gefolgte Personen';
                    }),
                    Promise.all([sb.hasPendingSuggestionCloud('opera'), sb.hasPendingSuggestionCloud('house')])
                        .then(([opera, house]) => { this.pendingSuggestions.opera = opera; this.pendingSuggestions.house = house; return null; }, (e) => {
                            console.error('[Store] Vorschlags-Abgleich fehlgeschlagen', e);
                            return 'Vorschläge';
                        }),
                ]);
                failures.push(...bereiche.filter(Boolean));
                if (!bereiche.includes('Besuche') && !bereiche.includes('Gesehene Werke')) this.abgeglichen = true;

                this.save();
            } else {
                // Profile not found – auto-create from auth metadata
                const meta = session.user?.user_metadata;
                const username = meta?.username || session.user?.email?.split('@')[0] || 'Opernfan';
                const initials = username.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

                try {
                    const supabase = sb.getSupabase();
                    const { error } = await supabase.from('profiles').upsert({
                        id: session.user.id,
                        username,
                        avatar_initials: initials,
                    }, { onConflict: 'id' });

                    if (error) throw error;
                    // Re-fetch the newly created profile
                    this._profile = await sb.getProfile(session.user.id);
                } catch (e) {
                    // Ohne Profil funktioniert kaum etwas – das muss sichtbar sein.
                    console.error('[Store] Profil anlegen fehlgeschlagen', e);
                    failures.push('Profil');
                }

                this.data.currentUser.name = username;
                this.data.currentUser.avatar = initials;
                this.data.currentUser.id = session.user.id;
                this.save();
            }
        } else if (navigator.onLine === false && this._session) {
            // Ohne Netz lässt sich eine abgelaufene Sitzung nicht erneuern, und
            // getSession() gibt dann nichts zurück. Das ist kein Abmelden –
            // wer hier _cloudMode fallen ließe, würfe den Nutzer mitten im
            // Flugzeug auf die Anmeldeseite. Die Sitzung bleibt stehen, bis
            // wieder Netz da ist und sie sich wirklich als ungültig erweist.
            failures.push('Sitzung');
        } else {
            this._session = null;
            this._profile = null;
            this._cloudMode = false;
            this.abgeglichen = false;
            // Nie angemeldet gewesen: was hier an Listen und Markierungen
            // liegt, stammt aus der Zeit, als das abgemeldet noch ging, und
            // gehört zu keinem Konto.
            if (this.data.currentUser?.id === 'user-me' && (this.data.myLists?.length || this.data.seenOperas?.length || this.data.geplant?.length || this.data.gefolgt?.length)) {
                this.data.myLists = [];
                this.data.seenOperas = [];
                this.data.geplant = [];
                this.data.gefolgt = [];
                this.save();
            }
        }

        if (failures.length) {
            this.syncError = new Error(
                navigator.onLine === false
                    ? 'Kein Netz – angezeigt wird der zuletzt geladene Stand.'
                    : `${failures.join(', ')} konnten nicht geladen werden. Angezeigte Daten sind möglicherweise nicht aktuell.`
            );
        }
        this.notify();
    }

    // ── localStorage ─────────────────────────────────────
    load() {
        // In der Simulation (src/simulation.js) gehört der lokale Stand dem
        // Admin. Er bleibt unangetastet; die App lädt alles aus der Cloud.
        if (simulation()) return getDefaultData();
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (!parsed.version || parsed.version < STORE_VERSION) {
                    return getDefaultData();
                }
                return parsed;
            }
        } catch (e) {
            // Bewusst weiterlaufen: localStorage kann im privaten Modus fehlen
            // oder beschädigt sein. Die Cloud ist die Wahrheitsquelle, der
            // lokale Stand nur ein Zwischenspeicher.
            console.error('[Store] Lokalen Stand lesen fehlgeschlagen', e);
        }
        return getDefaultData();
    }

    save() {
        if (simulation()) { this.notify(); return; }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        } catch (e) {
            // Siehe load(): ein fehlgeschlagener Cache-Schreibvorgang ist kein
            // Datenverlust, solange die Cloud geschrieben wurde.
            console.error('[Store] Lokalen Stand schreiben fehlgeschlagen', e);
        }
        this.notify();
    }

    subscribe(fn) {
        this.listeners.push(fn);
        return () => { this.listeners = this.listeners.filter(l => l !== fn); };
    }

    notify() {
        this.listeners.forEach(fn => fn(this.data));
    }

    // ── User (Hybrid) ────────────────────────────────────
    getCurrentUser() {
        if (this.isCloud && this._profile) {
            return {
                id: this._profile.id,
                name: this._profile.username,
                avatar: this._profile.avatar_initials,
                avatarIcon: this._profile.avatar_icon || '',
                bio: this._profile.bio || '',
                joined: this._profile.created_at?.split('T')[0] || '',
                // Leer heißt: errechnet (src/data/favorites.js, favoriten()).
                stammhaus: this._profile.stammhaus || '',
                lieblingskomponist: this._profile.lieblingskomponist || '',
            };
        }
        return this.data.currentUser;
    }

    async updateProfile(updates) {
        const avatar = updates.avatar || (updates.name ? updates.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : null);

        if (this.isCloud) {
            const cloudUpdates = {};
            if (updates.name) cloudUpdates.username = updates.name;
            if (updates.bio !== undefined) cloudUpdates.bio = updates.bio;
            if (avatar) cloudUpdates.avatar_initials = avatar;
            if (updates.avatarIcon !== undefined) cloudUpdates.avatar_icon = updates.avatarIcon;
            // Leer wird null: dann gilt wieder das Errechnete.
            if (updates.stammhaus !== undefined) cloudUpdates.stammhaus = updates.stammhaus || null;
            if (updates.lieblingskomponist !== undefined) cloudUpdates.lieblingskomponist = updates.lieblingskomponist || null;

            // Erst die Cloud – schlägt sie fehl, bleibt lokal nichts zurück,
            // was beim nächsten Laden wieder verschwinden würde.
            await sb.updateProfile(cloudUpdates);

            // Update in-memory profile so getCurrentUser() reflects changes immediately
            if (this._profile) {
                if (updates.name) this._profile.username = updates.name;
                if (updates.bio !== undefined) this._profile.bio = updates.bio;
                if (avatar) this._profile.avatar_initials = avatar;
                if (updates.avatarIcon !== undefined) this._profile.avatar_icon = updates.avatarIcon;
                if (updates.stammhaus !== undefined) this._profile.stammhaus = updates.stammhaus || null;
                if (updates.lieblingskomponist !== undefined) this._profile.lieblingskomponist = updates.lieblingskomponist || null;
            }
        }

        this.data.currentUser = { ...this.data.currentUser, ...updates };
        if (avatar) {
            this.data.currentUser.avatar = avatar;
        }
        this.save();
    }

    getUser(userId) {
        if (userId === 'user-me' || userId === this._profile?.id) return this.getCurrentUser();
        return this.data.friends.find(u => u.id === userId);
    }

    getAllUsers() { return [this.getCurrentUser(), ...this.data.friends]; }

    // ── Friends (Hybrid) ─────────────────────────────────
    getFriends() {
        return this.data.friends;
    }

    async getFriendsCloud() {
        if (!this.isCloud) return this.data.friends;
        return await sb.getFollowing();
    }

    addFriend(name, bio = '') {
        const id = 'friend-' + Date.now();
        const avatar = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const friend = { id, name, avatar, bio, joined: new Date().toISOString().split('T')[0] };
        this.data.friends.push(friend);
        this.data.follows.push(id);
        this.save();
        return friend;
    }

    async removeFriend(userId) {
        if (this.isCloud) await sb.unfriend(userId);
        this.data.friends = this.data.friends.filter(f => f.id !== userId);
        this.data.follows = this.data.follows.filter(id => id !== userId);
        this.save();
    }

    // ── Visits (Hybrid) ──────────────────────────────────
    getAllVisits() {
        return [...this.data.myVisits].sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    getVisitsByUser(userId) {
        if (userId === 'user-me' || userId === this._profile?.id) {
            return [...this.data.myVisits].sort((a, b) => new Date(b.date) - new Date(a.date));
        }
        return [];
    }

    getVisitsByHouse(houseId) {
        return this.getAllVisits().filter(v => v.houseId === houseId);
    }

    getVisitsByOpera(operaId) {
        return this.getAllVisits().filter(v => v.operaId === operaId);
    }

    /**
     * Ein neuer Besuch. Ohne Netz – oder wenn der Server nicht antwortet –
     * bleibt er als "ausstehend" auf dem Gerät und geht später hoch
     * (ausstehendeUebertragen). Der Rückgabewert sagt, welcher Fall es war.
     */
    async addVisit(visit) {
        const newVisit = {
            id: neueKennung(),
            userId: 'user-me',
            ...visit,
            likes: 0,
            likedBy: [],
            comments: [],
            createdAt: heuteIso(),
        };
        this.data.myVisits.unshift(newVisit);
        this.save();

        if (this.isCloud && !this.isOffline) {
            try {
                await this._besuchHochladen(newVisit);
            } catch (e) {
                if (!istNetzfehler(e)) {
                    // Abgelehnt: den Eintrag wieder entfernen, sonst steht er
                    // bis zum nächsten Laden da und verschwindet dann kommentarlos.
                    this.data.myVisits = this.data.myVisits.filter(v => v.id !== newVisit.id);
                    this.save();
                    throw e;
                }
                return this._alsAusstehend(newVisit);
            }
        } else if (this.kannSpaeterUebertragen) {
            return this._alsAusstehend(newVisit);
        }

        // Ein vorgemerkter Abend ist mit dem Loggen erledigt. Scheitert das
        // Entfernen, bleibt die Frage "Wie war …?" – sie verschwindet trotzdem,
        // weil der Abend jetzt geloggt ist (offenePlaene()).
        const plan = planZuBesuch(this.getGeplant(), newVisit);
        if (plan) {
            try {
                await this.planEntfernen(plan.id);
            } catch (e) {
                console.warn('[Store] Vormerkung nach dem Loggen entfernen', e);
            }
        }

        // Erst nach erfolgreichem Speichern von der Wunschliste nehmen. Scheitert
        // das, ist der Besuch trotzdem gespeichert – ein Fehler hier meldete
        // "Besuch konnte nicht gespeichert werden", und wer es dann noch einmal
        // versuchte, hatte den Abend doppelt im Tagebuch.
        if (visit.operaId && this.isOnWishlist(visit.operaId)) {
            try {
                await this.removeFromWishlist(visit.operaId);
            } catch (e) {
                console.warn('[Store] Von der Wunschliste nehmen nach dem Loggen', e);
            }
        }

        return newVisit;
    }

    _alsAusstehend(visit) {
        visit.ausstehend = true;
        this.save();
        return visit;
    }

    /**
     * Lädt einen Besuch hoch. Steht er schon in der Datenbank (Primärschlüssel
     * belegt), ist das kein Fehler: ein früherer Versuch kam an, nur die
     * Antwort nicht zurück. Antwortet der Server nicht rechtzeitig, gilt das
     * als Netzfehler.
     */
    async _besuchHochladen(visit) {
        let uhr;
        const zeit = new Promise((_, nein) => {
            uhr = setTimeout(() => nein(Object.assign(new Error('Zeitüberschreitung beim Hochladen'), { code: 'ZEIT' })), HOCHLADEN_GEDULD_MS);
        });
        try {
            const hochladen = this._schreiben('besuche', () => sb.addVisitCloud(visit));
            // Nach einer Zeitüberschreitung hört niemand mehr zu; ein späterer
            // Fehler soll nicht als unbehandelt in der Konsole landen.
            hochladen.catch(() => {});
            const zeile = await Promise.race([hochladen, zeit]);
            // Keine Sitzung greifbar (abgelaufen, ohne Netz nicht erneuerbar):
            // nichts ist oben, also später noch einmal.
            if (!zeile) throw Object.assign(new Error('Keine Sitzung'), { code: 'ZEIT' });
        } catch (e) {
            if (e.code === '23505') return;
            throw e;
        } finally {
            clearTimeout(uhr);
        }
    }

    /**
     * Schickt die wartenden Besuche nach oben, der Reihe nach. Bricht beim
     * ersten Netzfehler ab – dann ist ohnehin keine Verbindung. Lehnt der
     * Server einen Besuch ab, bleibt er mit dem Grund stehen, damit man ihn
     * korrigieren oder löschen kann; die übrigen gehen trotzdem hoch.
     *
     * @returns {Promise<{uebertragen: number, offen: number}>}
     */
    async ausstehendeUebertragen() {
        if (this._uebertragung) return this._uebertragung;
        const offen = this.getAusstehendeBesuche();
        if (!offen.length || !this.isCloud || this.isOffline) {
            return { uebertragen: 0, offen: offen.length };
        }
        this._uebertragung = (async () => {
            let uebertragen = 0;
            for (const visit of offen) {
                try {
                    await this._besuchHochladen(visit);
                } catch (e) {
                    if (istNetzfehler(e)) break;
                    visit.uebertragungsfehler = e.userMessage || e.message;
                    this.save();
                    continue;
                }
                delete visit.ausstehend;
                delete visit.uebertragungsfehler;
                uebertragen += 1;
                this.save();
                // Wie bei addVisit: erst jetzt, wo der Abend wirklich oben ist.
                if (visit.operaId && this.isOnWishlist(visit.operaId)) {
                    await this.removeFromWishlist(visit.operaId).catch(e =>
                        console.warn('[Store] Wunschliste nach Übertragung', e));
                }
            }
            return { uebertragen, offen: this.getAusstehendeBesuche().length };
        })();
        try {
            return await this._uebertragung;
        } finally {
            this._uebertragung = null;
        }
    }

    async updateVisit(visitId, updates) {
        const visit = this.data.myVisits.find(v => v.id === visitId);
        if (!visit) return;

        // Noch nicht oben: nur hier ändern. Hochgeladen wird der neue Stand.
        if (visit.ausstehend) {
            Object.assign(visit, updates);
            delete visit.uebertragungsfehler;
            this.save();
            return visit;
        }

        const previous = { ...visit };
        Object.assign(visit, updates);
        this.save();

        if (this.isCloud) {
            try {
                await this._schreiben('besuche', () => sb.updateVisitCloud(visitId, updates));
            } catch (e) {
                // Cloud ist die Quelle der Wahrheit – lokale Änderung zurücknehmen,
                // damit die UI nicht Erfolg zeigt und der Eintrag beim Neuladen zurückspringt.
                Object.assign(visit, previous);
                this.save();
                throw e;
            }
        }
    }

    async deleteVisit(visitId) {
        // Erst löschen lassen, dann lokal entfernen. Andersherum wäre der
        // Eintrag verschwunden und beim nächsten Laden wieder da. Ein noch
        // nicht übertragener Besuch steht nur hier.
        const wartet = this.data.myVisits.find(v => v.id === visitId)?.ausstehend;
        if (this.isCloud && !wartet) await this._schreiben('besuche', () => sb.deleteVisitCloud(visitId));
        this.data.myVisits = this.data.myVisits.filter(v => v.id !== visitId);
        this.save();
    }

    // ── Cloud-only async methods ─────────────────────────
    async getFeedCloud() {
        if (!this.isCloud) return this.getAllVisits().slice(0, 30);
        return await sb.getFeedCloud();
    }

    async getVisit(visitId) {
        // Try local first
        let visit = this.data.myVisits.find(v => String(v.id) === String(visitId));
        if (visit) return visit;

        if (this.isCloud) {
            return await sb.getVisitByIdCloud(visitId);
        }
        return null;
    }

    async getUserVisitsCloud(userId) {
        if (!this.isCloud) return this.getVisitsByUser(userId);
        return await sb.getUserVisitsCloud(userId);
    }

    async getUserProfileCloud(userId) {
        if (!this.isCloud) return this.getUser(userId);
        const profile = await sb.getProfile(userId);
        if (!profile) return null;
        return {
            id: profile.id,
            name: profile.username,
            avatar: profile.avatar_initials,
            bio: profile.bio || '',
            joined: profile.created_at?.split('T')[0] || '',
        };
    }

    async getUserStatsCloud(userId) {
        if (!this.isCloud) return this.getStats(userId);
        return await sb.getUserStatsCloud(userId);
    }

    async areFriendsCloud(userId) {
        if (!this.isCloud) return this.isFollowing(userId);
        return await sb.areFriends(userId);
    }

    async getRelationshipCloud(userId) {
        if (!this.isCloud) return this.isFollowing(userId) ? 'friends' : 'none';
        return await sb.getRelationship(userId);
    }

    async sendFriendRequestCloud(userId) {
        if (!this.isCloud) return this.toggleFollow(userId);
        return await sb.sendFriendRequest(userId);
    }

    async unfriendCloud(userId) {
        if (!this.isCloud) return this.toggleFollow(userId);
        return await sb.unfriend(userId);
    }

    async getPendingRequestsCloud() {
        if (!this.isCloud) return [];
        return await sb.getPendingRequestsReceived();
    }

    // ── Ratings ──────────────────────────────────────────
    getAverageRatingForHouse(houseId) {
        const visits = this.getVisitsByHouse(houseId);
        if (visits.length === 0) return null;
        return visits.reduce((sum, v) => sum + v.rating, 0) / visits.length;
    }

    getAverageRatingForOpera(operaId) {
        const visits = this.getVisitsByOpera(operaId);
        if (visits.length === 0) return null;
        return visits.reduce((sum, v) => sum + v.rating, 0) / visits.length;
    }

    // ── Likes ────────────────────────────────────────────
    toggleLikeVisit(visitId) {
        const visit = this.data.myVisits.find(v => v.id === visitId);
        if (visit) {
            if (!visit.likedBy) visit.likedBy = [];
            const idx = visit.likedBy.indexOf('user-me');
            if (idx === -1) {
                visit.likedBy.push('user-me');
                visit.likes = (visit.likes || 0) + 1;
            } else {
                visit.likedBy.splice(idx, 1);
                visit.likes = Math.max(0, (visit.likes || 1) - 1);
            }
            this.save();
        }
    }

    // ── Comments ─────────────────────────────────────────
    addComment(targetId, text, commentId) {
        let target = this.data.myVisits.find(v => v.id === targetId);
        if (!target) {
            target = this.data.myLists.find(l => l.id === targetId);
        }

        if (target) {
            if (!target.comments) target.comments = [];
            target.comments.push({
                id: commentId || ('comment-' + Date.now()),
                userId: 'user-me',
                text,
                date: new Date().toISOString().split('T')[0],
            });
            this.save();
        }
    }

    removeComment(targetId, commentId) {
        let target = this.data.myVisits.find(v => v.id === targetId);
        if (!target) {
            target = this.data.myLists.find(l => l.id === targetId);
        }

        if (target && target.comments) {
            target.comments = target.comments.filter(c => c.id !== commentId);
            this.save();
        }
    }

    // ── Follows (local) ──────────────────────────────────
    getFollows() { return this.data.follows; }
    isFollowing(userId) { return this.data.follows.includes(userId); }

    toggleFollow(userId) {
        const idx = this.data.follows.indexOf(userId);
        if (idx === -1) {
            this.data.follows.push(userId);
        } else {
            this.data.follows.splice(idx, 1);
        }
        this.save();
    }

    // ── Feed (local) ─────────────────────────────────────

    // ── Lists ────────────────────────────────────────────
    getAllLists() {
        return [...this.data.myLists].sort((a, b) => (b.likes || 0) - (a.likes || 0));
    }

    getMyLists() { return this.data.myLists; }

    getListsByUser(userId) {
        // Immer ein Array: ein lokaler Stand, dem das Feld fehlt – aus einer
        // älteren Fassung oder von Hand angefasst – ließ sonst das Profil an
        // lists.length abstürzen, und zwar mit weißer Seite statt Meldung.
        if (userId === 'user-me') return this.data.myLists || [];
        return [];
    }

    async addList(list) {
        this._kontoNoetig();
        const newList = {
            id: 'list-' + Date.now(),
            userId: 'user-me',
            ...list,
            likes: 0,
            comments: [],
            createdAt: new Date().toISOString().split('T')[0],
        };
        this.data.myLists.push(newList);
        this.save();

        if (this.isCloud) {
            try {
                const cloudData = await this._schreiben('listen', () => sb.addListCloud(newList));
                const local = this.data.myLists.find(l => l.id === newList.id);
                if (local && cloudData?.id) {
                    local.id = cloudData.id;
                    newList.id = cloudData.id;
                    this.save();
                }
            } catch (e) {
                // Nicht angelegte Liste wieder entfernen
                this.data.myLists = this.data.myLists.filter(l => l.id !== newList.id);
                this.save();
                throw e;
            }
        }

        return newList;
    }

    async updateList(listId, updates) {
        const list = this.data.myLists.find(l => l.id === listId);
        if (!list) return;

        const previous = { ...list };
        Object.assign(list, updates);
        this.save();

        if (this.isCloud) {
            try {
                await this._schreiben('listen', () => sb.updateListCloud(listId, this._listToCloud(updates)));
            } catch (e) {
                Object.assign(list, previous);
                this.save();
                throw e;
            }
        }
    }

    // Feldnamen des Clients auf die Spalten der Tabelle abbilden
    _listToCloud(updates) {
        const payload = {};
        if (updates.name !== undefined) payload.name = updates.name;
        if (updates.description !== undefined) payload.description = updates.description;
        if (updates.type !== undefined) payload.type = updates.type;
        if (updates.items !== undefined) payload.items = updates.items;
        if (updates.isPublic !== undefined) payload.is_public = updates.isPublic;
        return payload;
    }

    async deleteList(listId) {
        if (this.isCloud) await this._schreiben('listen', () => sb.deleteListCloud(listId));
        this.data.myLists = this.data.myLists.filter(l => l.id !== listId);
        this.save();
    }

    // ── Wishlist ─────────────────────────────────────────
    getWishlist() {
        if (!this.hatKonto) return null;
        return this.data.myLists.find(l => l.type === 'wishlist') || null;
    }

    isOnWishlist(operaId) {
        const wl = this.getWishlist();
        return wl ? wl.items.includes(operaId) : false;
    }

    async addToWishlist(operaId) {
        this._kontoNoetig();
        const wl = this.getWishlist();
        if (!wl) {
            await this.addList({
                name: 'Wunschliste',
                description: 'Opern, die ich noch sehen möchte',
                type: 'wishlist',
                items: [operaId],
            });
            return;
        }
        if (wl.items.includes(operaId)) return;
        await this.updateList(wl.id, { items: [...wl.items, operaId] });
    }

    async removeFromWishlist(operaId) {
        const wl = this.getWishlist();
        if (!wl || !wl.items.includes(operaId)) return;
        await this.updateList(wl.id, { items: wl.items.filter(id => id !== operaId) });
    }

    // ── Bereits gesehen (ohne Besuchseintrag) ────────────
    //
    // Für Werke, die man vor OpernLog gesehen hat. Diese Markierungen zählen
    // ausdrücklich NICHT als Besuche: sie haben kein Datum, kein Haus und
    // keine Bewertung. Sie fließen in die blinden Flecken ein, nicht in die
    // Zahl der Abende.
    getSeenOperas() {
        if (!this.hatKonto) return [];
        return this.data.seenOperas || [];
    }

    /**
     * Nur die ausdrückliche Markierung. Zum Umschalten des Knopfes.
     */
    isSeenOpera(operaId) {
        return this.getSeenOperas().includes(operaId);
    }

    /**
     * Gibt es zu diesem Werk einen eigenen geloggten Besuch?
     *
     * Ein geloggter Besuch erzeugt bewusst KEINE Zeile in seen_operas: das
     * wäre derselbe Sachverhalt an zwei Stellen, und nach dem Löschen des
     * Besuchs bliebe eine Markierung stehen, die niemand gesetzt hat. Die
     * Werkseite führt beides stattdessen bei der Anzeige zusammen.
     */
    hasLoggedOpera(operaId) {
        return (this.data.myVisits || []).some(v => v.operaId === operaId);
    }

    async markSeenOpera(operaId) {
        this._kontoNoetig();
        if (this.isSeenOpera(operaId)) return;
        this.data.seenOperas = [...this.getSeenOperas(), operaId];
        this.save();

        if (this.isCloud) {
            try {
                await this._schreiben('gesehen', () => sb.addSeenOperaCloud(operaId));
            } catch (e) {
                // Wie überall hier: die Cloud ist die Quelle der Wahrheit.
                // Ohne das Zurücknehmen stünde die Markierung bis zum
                // nächsten Laden da und verschwände dann kommentarlos.
                this.data.seenOperas = this.getSeenOperas().filter(id => id !== operaId);
                this.save();
                throw e;
            }
        }
    }

    async unmarkSeenOpera(operaId) {
        if (!this.isSeenOpera(operaId)) return;
        const vorher = this.getSeenOperas();
        this.data.seenOperas = vorher.filter(id => id !== operaId);
        this.save();

        if (this.isCloud) {
            try {
                await this._schreiben('gesehen', () => sb.removeSeenOperaCloud(operaId));
            } catch (e) {
                this.data.seenOperas = vorher;
                this.save();
                throw e;
            }
        }
    }

    // ── Geplante Besuche ─────────────────────────────────
    // Privat und nur mit Konto.
    getGeplant() {
        if (!this.hatKonto) return [];
        return this.data.geplant || [];
    }

    planFuer(operaId, houseId, datum) {
        return this.getGeplant().find(p => p.operaId === operaId && p.houseId === houseId && p.datum === datum) || null;
    }

    async vormerken({ operaId, houseId, datum, zeit = null }) {
        this._kontoNoetig();
        if (this.planFuer(operaId, houseId, datum)) return;
        const plan = { id: neueKennung(), operaId, houseId, datum, zeit: zeit || null };
        this.data.geplant = [...this.getGeplant(), plan];
        this.save();
        if (this.isCloud) {
            try {
                await this._schreiben('geplant', () => sb.addGeplantCloud(plan));
            } catch (e) {
                this.data.geplant = this.getGeplant().filter(p => p.id !== plan.id);
                this.save();
                throw e;
            }
        }
    }

    async planEntfernen(id) {
        const vorher = this.getGeplant();
        if (!vorher.some(p => p.id === id)) return;
        this.data.geplant = vorher.filter(p => p.id !== id);
        this.save();
        if (this.isCloud) {
            try {
                await this._schreiben('geplant', () => sb.deleteGeplantCloud(id));
            } catch (e) {
                this.data.geplant = vorher;
                this.save();
                throw e;
            }
        }
    }

    // ── Personen folgen ──────────────────────────────────
    // Privat und nur mit Konto (src/data/folgen.js).
    getGefolgt() {
        if (!this.hatKonto) return [];
        return this.data.gefolgt || [];
    }

    folgtPerson(name) {
        const { schluessel } = folgenEintrag(name);
        return !!schluessel && this.getGefolgt().some(g => g.schluessel === schluessel);
    }

    async personFolgen(name) {
        this._kontoNoetig();
        const eintrag = folgenEintrag(name);
        if (!eintrag.schluessel || this.folgtPerson(name)) return;
        this.data.gefolgt = [...this.getGefolgt(), eintrag];
        this.save();
        if (this.isCloud) {
            try {
                await this._schreiben('gefolgt', () => sb.addPersonFolgenCloud(eintrag));
            } catch (e) {
                this.data.gefolgt = this.getGefolgt().filter(g => g.schluessel !== eintrag.schluessel);
                this.save();
                throw e;
            }
        }
    }

    async personEntfolgen(name) {
        const { schluessel } = folgenEintrag(name);
        const vorher = this.getGefolgt();
        if (!vorher.some(g => g.schluessel === schluessel)) return;
        this.data.gefolgt = vorher.filter(g => g.schluessel !== schluessel);
        this.save();
        if (this.isCloud) {
            try {
                await this._schreiben('gefolgt', () => sb.deletePersonFolgenCloud(schluessel));
            } catch (e) {
                this.data.gefolgt = vorher;
                this.save();
                throw e;
            }
        }
    }

    // ── Andenken: Fotos zu einem Abend ─────────────────────
    //
    // Nur in der Cloud, nichts davon liegt lokal: Fotos sind zu groß für den
    // Gerätespeicher der App. Siehe src/components/Andenken.js.

    async getAndenken(visitId) {
        if (!this.isCloud) return [];
        return sb.getAndenkenCloud(visitId);
    }

    /**
     * Die für Freunde freigegebenen Fotos mehrerer Abende, für Kartenlisten
     * (Feed, Werk-, Haus- und Profilseite): Abend-ID -> Fotos. Abende, die
     * noch auf die Übertragung warten, tragen keine UUID und fallen heraus –
     * die Datenbank lehnte sonst die ganze Abfrage ab.
     */
    async getFreigegebeneAndenken(visitIds) {
        const ids = visitIds.map(String).filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
        if (!this.isCloud || this.isOffline || !ids.length) return new Map();
        return sb.getFreigegebeneAndenkenCloud(ids);
    }

    /** foto: vorbereitet von fotoVorbereiten() in src/bild.js */
    async andenkenHinzufuegen(visitId, foto) {
        this._kontoNoetig();
        return this._schreiben('andenken', () => sb.addAndenkenCloud(visitId, neueKennung(), foto));
    }

    /**
     * Wie viele Fotos in diesem Jahr noch gehen, oder null für "keine
     * Grenze". Scheitert die Abfrage, ebenfalls null: die Datenbank hält
     * die Grenze ohnehin, die App soll deswegen niemanden aufhalten.
     */
    /**
     * Dirigent, Regie und Besetzung, die andere für denselben Abend notiert
     * haben (gleiches Haus, Werk und Datum) – für den Vorschlag beim Loggen.
     * Ohne Netz, ohne Cloud oder wenn die Abfrage scheitert: keine. Der
     * Vorschlag ist eine Zugabe und hält niemanden beim Loggen auf.
     */
    async mitwirkendeAmAbend({ houseId, operaId, date }) {
        if (!this.isCloud || this.isOffline || !houseId || !operaId || !date) return [];
        try {
            return await sb.getMitwirkendeAmAbendCloud({ houseId, operaId, date });
        } catch (e) {
            console.warn('[Loggen] Mitwirkende des Abends', e);
            return [];
        }
    }

    /** Links zu Aufnahmen der bekannten Stellen eines Werks; ohne Netz {}. */
    async stellenLinks(werkId) {
        if (!this.isCloud || this.isOffline) return {};
        try {
            return await sb.getStellenLinksCloud(werkId);
        } catch (e) {
            console.warn('[Werk] Aufnahmen laden', e);
            return {};
        }
    }

    async stellenLinkSetzen(werkId, stelle, url) {
        this._kontoNoetig();
        return url ? sb.setStellenLinkCloud(werkId, stelle, url) : sb.deleteStellenLinkCloud(werkId, stelle);
    }

    async andenkenKontingent() {
        if (!this.isCloud || this.isOffline) return null;
        try {
            return await sb.getAndenkenKontingentCloud();
        } catch (e) {
            console.warn('[Andenken] Kontingent', e);
            return null;
        }
    }

    async andenkenSichtbarkeit(id, oeffentlich) {
        this._kontoNoetig();
        return sb.setAndenkenOeffentlichCloud(id, oeffentlich);
    }

    async andenkenLoeschen(andenken) {
        this._kontoNoetig();
        return sb.deleteAndenkenCloud(andenken);
    }

    // ── Stats ────────────────────────────────────────────
    getStats(userId) {
        const visits = this.getVisitsByUser(userId);

        // "Werke gesehen" zählt geloggte UND als gesehen markierte Werke: ein
        // markiertes Werk hat man gesehen, nur eben ohne Abend. Bei allem
        // anderen bleiben Markierungen draußen – sie haben kein Datum, kein
        // Haus und keine Bewertung. "6 Besuche" muss weiterhin sechs geloggte
        // Abende bedeuten, und der Lieblingskomponist braucht Bewertungen,
        // die eine Markierung gar nicht mitbringt.
        //
        // Nur für das eigene Profil: fremde Markierungen sind ohnehin nicht
        // lesbar, und die eigenen dürfen auf keinen Fall in fremde Zahlen
        // geraten.
        const eigenesProfil = userId === 'user-me' || userId === this._profile?.id;
        const markiert = eigenesProfil ? this.getSeenOperas() : [];
        // Dieselbe Funktion, die auch die Liste hinter der Kachel füllt – sonst
        // könnte die Zahl acht sagen und die Liste sieben zeigen.
        const werkeGesehen = seenOperaList(visits, markiert).length;

        // Beides kommt aus favorites.js – dieselbe Rechnung wie auf fremden
        // Profilen, die sie vorher ein zweites Mal enthielten. Im eigenen
        // Profil gilt, was unter "Profil bearbeiten" gewählt ist (4.12.2026).
        const wahl = eigenesProfil ? this.getCurrentUser() : null;
        const { haus, komponist } = favoriten(visits, wahl || {});
        const lieblinge = {
            topComposer: komponist ? komponist.composer : '-',
            topHouse: haus ? haus.house.name : '-',
            // Für den Link auf das Haus: der Name allein reicht dafür nicht.
            topHouseId: haus ? haus.house.id : null,
            stammhausGewaehlt: !!haus?.gewaehlt,
        };

        if (visits.length === 0) {
            return {
                totalVisits: 0, avgRating: 0, uniqueHouses: 0,
                uniqueOperas: werkeGesehen, ...lieblinge,
            };
        }

        const houses = new Set(visits.map(v => v.houseId));

        return {
            totalVisits: abendZahl(visits),
            avgRating: (visits.reduce((s, v) => s + v.rating, 0) / visits.length).toFixed(1),
            uniqueHouses: houses.size,
            uniqueOperas: werkeGesehen,
            ...lieblinge,
        };
    }

    // ── Suggestions ──────────────────────────────────────
    hasPendingSuggestion(type) {
        return this.pendingSuggestions[type];
    }

    async submitSuggestion(type, details) {
        if (!this.isCloud) return false;
        try {
            await sb.addSuggestionCloud({ type, ...details });
            this.pendingSuggestions[type] = true;
            this.notify();
            return true;
        } catch (e) {
            console.error('Failed to submit suggestion:', e);
            throw e;
        }
    }

    // ── Reset ────────────────────────────────────────────
    reset() {
        if (!simulation()) localStorage.removeItem(STORAGE_KEY);
        this.data = getDefaultData();
        this.save();
    }

    // ── Auth helpers ─────────────────────────────────────
    async logout() {
        // In der Simulation hieße Abmelden, den Admin abzumelden. Gemeint
        // ist dann das Ende der Simulation.
        if (simulation()) {
            const id = simulation().id;
            await sb.simulationBeendenCloud(id);
            simulationVergessen();
            neuAufbauen(`#/profile/${id}`);
            return;
        }
        if (this.isCloud) {
            // Vor dem Abmelden, solange die Sitzung noch gilt: dieses Gerät
            // soll dem abgemeldeten Konto keine Mitteilungen mehr zeigen.
            await pushBeimAbmelden();
            await sb.signOut();
        }
        this._session = null;
        this._profile = null;
        this._cloudMode = false;
        this.abgeglichen = false;
        // Der gemerkte Feed der Startseite gehört zum Konto (src/feedVorrat.js).
        feedVergessen();
        // Angefangene Einträge auch (ENTWUERFE in src/entwurf.js; der Schlüssel
        // steht hier als Text, damit der Start die Datei nicht mitlädt).
        try { localStorage.removeItem('opernlog:entwuerfe'); } catch { /* ohne Speicher gibt es keine */ }
        this.syncError = null;
        // Ob Vorschläge offen sind, gilt für das abgemeldete Konto. Bis
        // 17.11.2026 räumte das ein Neuladen der Seite weg.
        this.pendingSuggestions = { opera: false, house: false };
        
        // Ensure no cross-account data bleeding
        this.data = getDefaultData();
        this.save();
        
        this.notify();
    }
}

export const store = new Store();
