// Ein Supabase-Ersatz für die Browser-Tests.
//
// Er wird anstelle des CDN-Skripts ausgeliefert und stellt window.supabase mit
// genau so viel Verhalten bereit, wie die App beim Start braucht: eine
// angemeldete Sitzung, ein Profil und eine Tabelle seen_operas im Speicher.
// Damit laufen die Tests ohne Netz, ohne Konto und ohne fremde Daten – und
// ohne dass ein fehlgeschlagener Testlauf in der echten Datenbank landet.

export const STUB = `
const UID = '11111111-1111-1111-1111-111111111111';
const SESSION = { user: { id: UID, email: 'test@opernlog.test', user_metadata: { username: 'Testnutzer' } } };
// __avatarIconVorgabe per addInitScript: ein Instrument oder eine Bildadresse.
const PROFILE = { id: UID, username: 'Testnutzer', avatar_initials: 'TN', avatar_icon: window.__avatarIconVorgabe ?? null,
  bio: '', profile_complete: true, created_at: '2024-01-01T00:00:00Z' };

// __profilUnfertigVorgabe per addInitScript: ein neues Google-Konto, das noch
// keinen Namen gewählt hat (pages/ProfileSetup.js). __profilGespeichert: was
// die Einrichtung geschrieben hat; danach gilt das Profil als fertig.
window.__profilUnfertig = !!window.__profilUnfertigVorgabe;
window.__profilGespeichert = null;

window.__seen = window.__seenVorgabe || [];     // opera_id-Liste in der "Datenbank"
// Listen (Wunschliste u. a.), die die App anlegt oder ändert. __listsVorgabe per
// addInitScript: Listen, die beim Start schon da sind – auch fremde (user_id).
window.__lists = window.__listsVorgabe || [];
// Besuchszeilen, wie sie aus der Cloud kaemen. __besucheVorgabe per
// addInitScript setzen, wenn beim Start schon welche da sein sollen.
window.__visits = window.__besucheVorgabe || [];
window.__follows = window.__followsVorgabe || [];  // { follower_id, following_id } – wer wem folgt
// Freundschaftsanfragen: { id, sender_id, receiver_id, status, created_at, profiles }.
// __anfrageFehler gesetzt: Zurückziehen scheitert damit.
window.__anfragen = window.__anfragenVorgabe || [];
// Neue Besuche: jeder Versuch landet in __besuchVersuche. __besuchFehler ist
// eine Schlange – je Versuch wird der vorderste Fehler geliefert, solange
// einer da ist. Eine schon vorhandene Kennung scheitert wie in der echten
// Datenbank am Primaerschluessel (23505).
window.__besuchVersuche = [];
window.__besuchFehler = [];
window.__likeFehler = null;     // gesetzt: jeder Zugriff auf likes scheitert damit

// Edge Functions: was invoke() gesehen hat ({ name, body }), ausser push-senden.
window.__funktionGerufen = [];

// Fuer das Admin-Katalogformular.
window.__istAdmin = !!window.__istAdminVorgabe;      // steht der Testnutzer in admins?
window.__katalog = { catalog_operas: [], catalog_houses: [], catalog_composers: [], ...window.__katalogVorgabe };
window.__angelegt = [];         // { tabelle, zeile } je INSERT
window.__insertFehler = null;   // gesetzt: jedes INSERT scheitert damit
window.__verweise = { besuche: 0, markierungen: 0, listen: 0 };  // was am Eintrag haengt
window.__verweiseFehler = null; // gesetzt: die Zaehlung scheitert
window.__geloescht = [];        // { tabelle, id } je DELETE
window.__deleteFehler = null;   // gesetzt: jedes DELETE scheitert damit
// Bildausschnitte. __ausschnitteVorgabe per addInitScript setzen, wenn sie
// schon beim Start der App in der "Datenbank" stehen sollen.
window.__ausschnitte = window.__ausschnitteVorgabe || [];
window.__stellenLinks = window.__stellenLinksVorgabe || [];   // { werk_id, stelle, url }
window.__stellenSchreiben = [];   // { art, id, x, y }
window.__ausschnittSchreiben = [];  // { op, art, id, x, y } je upsert/delete
window.__ausschnittFehler = null;   // gesetzt: jedes Schreiben scheitert damit
window.__kontoGeloescht = 0;    // wie oft konto_loeschen() gerufen wurde
window.__kontoFehler = null;    // gesetzt: Loeschen scheitert damit
window.__abgemeldet = 0;        // wie oft signOut() gerufen wurde
window.__profilSchreibfehler = null;  // was ein upsert auf profiles liefert
window.__profilUpsert = [];     // jedes upsert auf profiles
window.__profilUpdate = [];     // jedes update auf profiles (Profil bearbeiten)
// Passkeys. Die WebAuthn-Zeremonie selbst laeuft im Test nicht – der Stub
// antwortet an ihrer Stelle, so wie supabase-js es nach der Zeremonie taete.
window.__pushAbos = [];         // was push_abo_speichern bekommen hat
window.__pushGeloescht = [];    // Endpunkte aus push_abo_loeschen
window.__pushProben = [];       // Antworten für push_test, der Reihe nach (Standard: true)
window.__pushProbeGerufen = 0;
window.__pushSpeichernFehler = null;
window.__ablauf = [];            // Reihenfolge von push_abo_loeschen und signOut
window.__einlader = window.__einladerVorgabe ?? null; // wessen Einladung accept_invite annimmt
window.__einladungAngenommen = []; // die Codes, mit denen accept_invite gerufen wurde
window.__einladungFehler = window.__einladungFehlerVorgabe ?? null; // gesetzt: accept_invite scheitert mit dieser Meldung
// Abgemeldet starten: getSession() liefert nichts, bis ein Einmalcode
// eingelöst ist (verifyOtp). Die ...Vorgabe-Werte setzt ein Test per
// addInitScript, bevor diese Datei geladen ist.
window.__ohneSitzung = !!window.__ohneSitzungVorgabe;
window.__fremderName = window.__fremderNameVorgabe ?? null;    // Benutzername fremder Profile, sonst 'Andere Person'
window.__abmeldeArt = undefined; // scope, mit dem signOut() gerufen wurde
window.__passkeys = [];         // { id, friendly_name, created_at, last_used_at }
window.__passkeyFehler = null;  // gesetzt: signInWithPasskey/registerPasskey liefern diesen Fehler
window.__passkeyListeFehler = null;
window.__passkeyAnmeldungen = 0;
window.__passkeyGeloescht = [];
window.__lesefehler = window.__lesefehlerVorgabe || {}; // { tabelle: meldung } – jedes Lesen dieser Tabelle scheitert
// Für den Abgleich: jede Antwort um so viele ms verzögern, und mitzählen,
// wie viele Abfragen gleichzeitig unterwegs waren – und wie oft admins.
window.__verzoegerung = 0;
window.__unterwegs = 0;
window.__hoechstensUnterwegs = 0;
window.__adminAbfragen = 0;
// Lesen oder Schreiben einer Tabelle aufhalten, bis der Test __freigeben()
// ruft: __anhalten = { tabelle: 'lesen' | 'schreiben' }. Ein Lesen antwortet
// mit dem Stand beim Aufruf, kommt aber erst mit der Freigabe an – wie eine
// Abfrage, die noch unterwegs ist, waehrend jemand etwas aendert. Ein
// Schreiben wirkt erst mit der Freigabe. __angehalten zaehlt, was wartet.
// Freigabe statt fester Wartezeit: unter Last dauern Klicks im Test
// sekundenlang, und eine feste Luecke war dann schon wieder zu.
// Schon beim Start: __anhaltenVorgabe per addInitScript.
window.__anhalten = window.__anhaltenVorgabe || {};
window.__angehalten = 0;
let wartende = [];
window.__freigeben = () => { const w = wartende; wartende = []; w.forEach(weiter => weiter()); };
window.__fehlerMeldungen = [];  // was ins Fehlerprotokoll geschrieben wurde
// Geplante Besuche: Zeilen wie in der Datenbank. __geplantVorgabe per
// addInitScript setzen, wenn beim Start schon welche da sein sollen.
window.__geplant = window.__geplantVorgabe || [];
// Personen folgen: Zeilen { user_id, schluessel, name } (__gefolgtVorgabe).
window.__gefolgt = window.__gefolgtVorgabe || [];
window.__gefolgtFehler = null;   // gesetzt: jedes Folgen scheitert damit
// Mail bei Freundschaftsanfragen: null heißt keine Zeile (= eingeschaltet).
window.__mailEinstellung = window.__mailEinstellungVorgabe || null;
window.__mailSchreiben = [];
window.__mailFehler = null;
window.__geplantFehler = null;   // gesetzt: jedes Anlegen scheitert damit
// Andenken: Zeilen wie in der Datenbank (__andenkenVorgabe), die Dateien im
// Speicher als { pfad: { typ, groesse, cache } }. Gelesen wird wie unter RLS:
// eigene alle, fremde nur freigegebene von Freunden (gegenseitig gefolgt,
// __follows). __speicherGeloescht: was entfernt wurde. __bildAdresseFuer(pfad)
// gibt, falls gesetzt, jeder Datei ihre eigene Adresse.
window.__andenken = window.__andenkenVorgabe || [];
window.__speicher = window.__speicherVorgabe || {};
window.__speicherGeloescht = [];
// Jahresgrenze für Fotos (fotogrenze_migration.sql): __kontingentVorgabe =
// wie viele vor dem Test frei waren; null/undefiniert = keine Grenze
// (Patreon). Hochladen zählt herunter, Löschen nicht – wie in der Datenbank
// zählen nur Fotos dieses Jahres, und die Vorgabe sagt nichts über die alten.
window.__kontingent = window.__kontingentVorgabe ?? null;

function builder(table) {
  let single = false, op = null, nutzlast = null;
  const filter = {};
  const nicht = {};    // aus neq()
  const drin = {};     // aus in()
  const api = {
    then(res, rej) {
      if (!op && window.__lesefehler[table]) {
        return Promise.resolve({ data: null, error: { message: window.__lesefehler[table] } }).then(res, rej);
      }
      if (table === 'seen_operas' && op) {
        // __seenFehler gesetzt: jedes Schreiben der Markierungen scheitert damit.
        if (window.__seenFehler) {
          return Promise.resolve({ data: null, error: { message: window.__seenFehler } }).then(res, rej);
        }
        if (op === 'upsert' && nutzlast && !window.__seen.includes(nutzlast.opera_id)) {
          window.__seen.push(nutzlast.opera_id);
        }
        if (op === 'delete') window.__seen = window.__seen.filter(id => id !== filter.opera_id);
        return Promise.resolve({ data: [{ user_id: UID, opera_id: nutzlast?.opera_id }], error: null }).then(res, rej);
      }
      if (table === 'lists' && (op === 'insert' || op === 'update')) {
        let zeile;
        if (op === 'insert') {
          zeile = { id: 'liste-' + (window.__lists.length + 1), created_at: new Date().toISOString(), ...nutzlast };
          window.__lists.push(zeile);
        } else {
          zeile = window.__lists.find(l => l.id === filter.id) || { id: filter.id, user_id: UID };
          Object.assign(zeile, nutzlast);
          if (!window.__lists.includes(zeile)) window.__lists.push(zeile);
        }
        return Promise.resolve({ data: single ? zeile : [zeile], error: null }).then(res, rej);
      }
      if (table === 'mail_einstellungen') {
        // Wie die Regeln: nur die eigene Zeile, lesen und schreiben.
        if (op === 'upsert') {
          if (window.__mailFehler) return Promise.resolve({ data: null, error: { message: window.__mailFehler } }).then(res, rej);
          // Wie upsert: nur die genannten Spalten ändern sich (bei_anfrage, monatsmail).
          window.__mailEinstellung = { ...(window.__mailEinstellung || { user_id: UID }), ...nutzlast };
          window.__mailSchreiben.push(nutzlast);
          return Promise.resolve({ data: [window.__mailEinstellung], error: null }).then(res, rej);
        }
        const zeile = window.__mailEinstellung;
        return Promise.resolve({ data: single ? zeile : (zeile ? [zeile] : []), error: null }).then(res, rej);
      }
      if (table === 'admins') {
        // Die Regel in der Datenbank zeigt jedem nur die eigene Zeile.
        const rows = window.__istAdmin ? [{ user_id: UID }] : [];
        return Promise.resolve({ data: single ? (rows[0] || null) : rows, error: null }).then(res, rej);
      }
      if (table === 'stellen_links') {
        // Lesen alle, schreiben wie die echte Regel nur Admins.
        if (op && !window.__istAdmin) return Promise.resolve({ data: [], error: null }).then(res, rej);
        const gleich = (z) => z.werk_id === (nutzlast?.werk_id ?? filter.werk_id) && z.stelle === (nutzlast?.stelle ?? filter.stelle);
        if (op === 'upsert') {
          window.__stellenSchreiben.push({ op, ...nutzlast });
          const zeile = { werk_id: nutzlast.werk_id, stelle: nutzlast.stelle, url: nutzlast.url };
          window.__stellenLinks = [...window.__stellenLinks.filter(z => !gleich(z)), zeile];
          return Promise.resolve({ data: [zeile], error: null }).then(res, rej);
        }
        if (op === 'delete') {
          window.__stellenSchreiben.push({ op, werk_id: filter.werk_id, stelle: filter.stelle });
          const weg = window.__stellenLinks.filter(gleich);
          window.__stellenLinks = window.__stellenLinks.filter(z => !gleich(z));
          return Promise.resolve({ data: weg, error: null }).then(res, rej);
        }
        return Promise.resolve({ data: window.__stellenLinks.filter(z => !filter.werk_id || z.werk_id === filter.werk_id), error: null }).then(res, rej);
      }
      if (table === 'bild_ausschnitte') {
        if (op && window.__ausschnittFehler) {
          return Promise.resolve({ data: null, error: { message: window.__ausschnittFehler } }).then(res, rej);
        }
        // Wie die echte Regel: nur Admins schreiben, sonst keine Zeile.
        if (op && !window.__istAdmin) return Promise.resolve({ data: [], error: null }).then(res, rej);
        const gleich = (a) => a.art === (nutzlast?.art ?? filter.art) && a.id === (nutzlast?.id ?? filter.id);
        if (op === 'upsert') {
          window.__ausschnittSchreiben.push({ op, art: nutzlast.art, id: nutzlast.id, x: nutzlast.x, y: nutzlast.y });
          const zeile = { art: nutzlast.art, id: nutzlast.id, x: nutzlast.x, y: nutzlast.y };
          window.__ausschnitte = [...window.__ausschnitte.filter(a => !gleich(a)), zeile];
          return Promise.resolve({ data: [zeile], error: null }).then(res, rej);
        }
        if (op === 'delete') {
          window.__ausschnittSchreiben.push({ op, art: filter.art, id: filter.id });
          const weg = window.__ausschnitte.filter(gleich);
          window.__ausschnitte = window.__ausschnitte.filter(a => !gleich(a));
          return Promise.resolve({ data: weg, error: null }).then(res, rej);
        }
        return Promise.resolve({ data: window.__ausschnitte, error: null }).then(res, rej);
      }
      if (window.__katalog[table]) {
        if (op === 'delete') {
          if (window.__deleteFehler) {
            return Promise.resolve({ data: null, error: { message: window.__deleteFehler } }).then(res, rej);
          }
          const weg = window.__katalog[table].filter(z => z.id === filter.id);
          window.__katalog[table] = window.__katalog[table].filter(z => z.id !== filter.id);
          window.__geloescht.push({ tabelle: table, id: filter.id });
          // Wie die echte Datenbank: geloescht wird auch, was sie gar nicht
          // kannte – dann kommt eben keine Zeile zurueck.
          return Promise.resolve({ data: weg.length ? weg : [{ id: filter.id }], error: null }).then(res, rej);
        }
        if (op === 'insert') {
          if (window.__insertFehler) {
            return Promise.resolve({ data: null, error: { message: window.__insertFehler } }).then(res, rej);
          }
          window.__angelegt.push({ tabelle: table, zeile: nutzlast });
          window.__katalog[table].push(nutzlast);
          return Promise.resolve({ data: [nutzlast], error: null }).then(res, rej);
        }
        return Promise.resolve({ data: window.__katalog[table], error: null }).then(res, rej);
      }
      // Einladungslinks (createInvite): __einladungen sammelt die Zeilen.
      if (table === 'invites' && op === 'insert') {
        window.__einladungen = [...(window.__einladungen || []), nutzlast];
        return Promise.resolve({ data: [nutzlast], error: null }).then(res, rej);
      }
      if (table === 'personen_folgen') {
        if (op === 'upsert' || op === 'insert') {
          if (window.__gefolgtFehler) return Promise.resolve({ data: null, error: { message: window.__gefolgtFehler } }).then(res, rej);
          const zeile = { ...nutzlast };
          if (!window.__gefolgt.some(z => z.schluessel === zeile.schluessel)) window.__gefolgt.push(zeile);
          return Promise.resolve({ data: [zeile], error: null }).then(res, rej);
        }
        if (op === 'delete') {
          window.__gefolgt = window.__gefolgt.filter(z => z.schluessel !== filter.schluessel);
          return Promise.resolve({ data: null, error: null }).then(res, rej);
        }
        return Promise.resolve({ data: window.__gefolgt.filter(z => !filter.user_id || !z.user_id || z.user_id === filter.user_id), error: null }).then(res, rej);
      }
      if (table === 'geplante_besuche') {
        if (op === 'insert') {
          if (window.__geplantFehler) return Promise.resolve({ data: null, error: { message: window.__geplantFehler } }).then(res, rej);
          const zeile = { ...nutzlast };
          window.__geplant.push(zeile);
          return Promise.resolve({ data: [zeile], error: null }).then(res, rej);
        }
        if (op === 'delete') {
          window.__geplant = window.__geplant.filter(z => z.id !== filter.id);
          return Promise.resolve({ data: null, error: null }).then(res, rej);
        }
        return Promise.resolve({ data: window.__geplant.filter(z => !filter.user_id || z.user_id === filter.user_id), error: null }).then(res, rej);
      }
      if (table === 'andenken') {
        if (op === 'insert') {
          if (window.__kontingent !== null && window.__kontingent <= 0) {
            return Promise.resolve({ data: null, error: { message: 'Höchstens 10 Momentaufnahmen im Jahr', code: '23514' } }).then(res, rej);
          }
          if (window.__kontingent !== null) window.__kontingent--;
          const zeile = { oeffentlich: false, created_at: new Date().toISOString(), ...nutzlast };
          window.__andenken.push(zeile);
          return Promise.resolve({ data: [zeile], error: null }).then(res, rej);
        }
        if (op === 'update') {
          const treffer = window.__andenken.filter(z => z.id === filter.id && z.user_id === UID);
          treffer.forEach(z => Object.assign(z, nutzlast));
          return Promise.resolve({ data: treffer, error: null }).then(res, rej);
        }
        if (op === 'delete') {
          window.__andenken = window.__andenken.filter(z => !(z.id === filter.id && z.user_id === UID));
          return Promise.resolve({ data: null, error: null }).then(res, rej);
        }
        window.__andenkenGelesen = (window.__andenkenGelesen || 0) + 1;
        // Wie Postgres: eine Kennung, die keine UUID ist, lässt die ganze Abfrage scheitern.
        const keineUuid = (drin.visit_id || []).find(w => !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(w));
        if (keineUuid) {
          return Promise.resolve({ data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid: "' + keineUuid + '"' } }).then(res, rej);
        }
        const folgt = (von, zu) => window.__follows.some(f => f.follower_id === von && f.following_id === zu);
        // Wie die Regel aus simulation_migration.sql: in einer offenen
        // Simulation sieht der Admin alle Fotos des Nutzers.
        const simuliert = (nutzer) => {
          const p = JSON.parse(sessionStorage.getItem('stub_simulation') || '[]').filter(([, z]) => z === nutzer);
          return window.__istAdmin && p.length > 0 && p[p.length - 1][0] === 'simulation_beginnen';
        };
        const sichtbar = window.__andenken
          .filter(z => z.user_id === UID || simuliert(z.user_id) || (z.oeffentlich && folgt(UID, z.user_id) && folgt(z.user_id, UID)))
          .filter(z => Object.entries(filter).every(([spalte, wert]) => z[spalte] === wert))
          .filter(z => Object.entries(drin).every(([spalte, werte]) => werte.includes(z[spalte])));
        return Promise.resolve({ data: sichtbar, error: null }).then(res, rej);
      }
      if (table === 'fehlerprotokoll' && op === 'insert') {
        window.__fehlerMeldungen.push(nutzlast);
        return Promise.resolve({ data: null, error: null }).then(res, rej);
      }
      if (table === 'profiles' && op === 'upsert') window.__profilUpsert.push(nutzlast);
      // Namen, die schon jemand trägt: wie profiles_username_key in der Datenbank.
      if (table === 'profiles' && op === 'update' && nutzlast?.username && (window.__namenVergeben || []).includes(nutzlast.username)) {
        return Promise.resolve({ data: null, error: { message: 'duplicate key value violates unique constraint "profiles_username_key"', code: '23505' } }).then(res, rej);
      }
      if (table === 'profiles' && op === 'update') window.__profilUpdate.push(nutzlast);
      if (table === 'profiles' && op === 'upsert' && window.__profilSchreibfehler) {
        return Promise.resolve({ data: null, error: { message: window.__profilSchreibfehler, code: '42501' } }).then(res, rej);
      }
      if (table === 'likes' && window.__likeFehler) {
        return Promise.resolve({ data: null, error: { message: window.__likeFehler } }).then(res, rej);
      }
      if (table === 'visits' && op === 'delete') {
        const weg = window.__visits.filter(v => v.id === filter.id);
        window.__visits = window.__visits.filter(v => v.id !== filter.id);
        return Promise.resolve({ data: weg, error: null }).then(res, rej);
      }
      if (table === 'visits' && op === 'insert') {
        window.__besuchVersuche.push(nutzlast);
        const fehler = window.__besuchFehler.length ? window.__besuchFehler.shift() : null;
        if (fehler) return Promise.resolve({ data: null, error: fehler }).then(res, rej);
        if (window.__visits.some(v => v.id === nutzlast.id)) {
          return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "visits_pkey"' } }).then(res, rej);
        }
        window.__visits.push({ ...nutzlast });
        return Promise.resolve({ data: [nutzlast], error: null }).then(res, rej);
      }
      if (table === 'profiles' && op === 'upsert' && nutzlast.profile_complete) {
        window.__profilGespeichert = { ...nutzlast };
        window.__profilUnfertig = false;
      }
      let rows = [];
      if (table === 'profiles') {
        // Nach einer fremden Id gefragt? Dann ein Profil mit genau dieser Id –
        // sonst hielte die App das fremde Profil fuer das eigene.
        rows = [filter.id && filter.id !== UID
          ? { ...PROFILE, id: filter.id, username: window.__fremderName || 'Andere Person', avatar_initials: 'AP' }
          // __profilErstellt per addInitScript setzen: das eigene Profil wird
          // schon beim Start geladen. Für die Frage nach Mitteilungen, die
          // nur neue Konten bekommen.
          : { ...PROFILE, created_at: window.__profilErstellt || PROFILE.created_at, ...window.__profilGespeichert,
              ...(window.__profilUnfertig ? { username: 'Name Von Google', profile_complete: false } : {}) }];
      }
      // Fremde Markierungen per __seenFremd = { [id]: [...] }: sie sind
      // öffentlich, das Profil eines anderen liest sie mit.
      if (table === 'seen_operas') {
        rows = (filter.user_id && filter.user_id !== UID ? (window.__seenFremd || {})[filter.user_id] || [] : window.__seen)
          .map(id => ({ opera_id: id }));
      }
      // Angelegte Listen kommen beim nächsten Abgleich wieder – sonst leerte
      // ein Abgleich im falschen Moment die gerade gesetzte Wunschliste.
      if (table === 'lists') rows = window.__lists.filter(l => (!filter.user_id || l.user_id === filter.user_id) && (!filter.id || l.id === filter.id));
      if (table === 'visits') {
        // Alle eq()-Filter, die eine Spalte der Besuche betreffen – sonst
        // stünden auf der Seite eines Werks die Abende aller Werke.
        rows = window.__visits.filter(v => Object.entries(filter).every(([spalte, wert]) => !(spalte in v) || v[spalte] === wert));
        // neq schliesst aus – der Community-Block laesst so die eigenen Abende weg.
        for (const [spalte, wert] of Object.entries(nicht)) {
          rows = rows.filter(v => v[spalte] !== wert);
        }
        // in() ist sonst ein Durchreicher; ohne diese Zeile bekaeme der Feed
        // alle Besuche statt nur die der Gefolgten und pruefte damit nichts.
        if (drin.user_id) rows = rows.filter(v => drin.user_id.includes(v.user_id));
      }
      if (table === 'follows') {
        rows = window.__follows.filter(f => !filter.follower_id || f.follower_id === filter.follower_id);
      }
      if (table === 'friend_requests') {
        rows = window.__anfragen.filter(r => Object.entries(filter).every(([spalte, wert]) => r[spalte] === wert));
      }
      return Promise.resolve({ data: single ? (rows[0] || null) : rows, error: null }).then(res, rej);
    },
    single() { single = true; return api; },
    maybeSingle() { single = true; return api; },
  };
  for (const m of ['select', 'order', 'limit', 'ilike', 'gte', 'lte', 'or']) api[m] = () => api;
  api.eq = (spalte, wert) => { filter[spalte] = wert; return api; };
  api.neq = (spalte, wert) => { nicht[spalte] = wert; return api; };
  api.in = (spalte, werte) => { drin[spalte] = werte || []; return api; };
  for (const m of ['insert', 'update', 'upsert']) api[m] = (n) => { op = m; nutzlast = n; return api; };
  api.delete = () => { op = 'delete'; return api; };
  // Mitzählen und, wenn gewünscht, verzögern – um die eigentliche Antwort herum.
  const antworten = api.then;
  api.then = (res, rej) => {
    if (table === 'admins') window.__adminAbfragen++;
    window.__unterwegs++;
    window.__hoechstensUnterwegs = Math.max(window.__hoechstensUnterwegs, window.__unterwegs);
    if (window.__anhalten[table] === (op ? 'schreiben' : 'lesen')) {
      window.__angehalten++;
      const frei = new Promise(weiter => wartende.push(weiter));
      const antwort = () => new Promise((ok, fehl) => antworten.call(api, ok, fehl));
      // Lesen: erst antworten, dann warten. Kopiert, weil Listenzeilen
      // spaeter an Ort und Stelle geaendert werden.
      const fertig = op ? frei.then(antwort)
        : antwort().then(a => structuredClone(a)).then(a => frei.then(() => a));
      return fertig
        .finally(() => { window.__unterwegs--; window.__angehalten--; })
        .then(res, rej);
    }
    const warten = window.__verzoegerung ? new Promise(r => setTimeout(r, window.__verzoegerung)) : Promise.resolve();
    return warten
      .then(() => new Promise((ok, fehl) => antworten.call(api, ok, fehl)))
      .finally(() => { window.__unterwegs--; })
      .then(res, rej);
  };
  return api;
}

window.supabase = { createClient: () => ({
  auth: {
    getSession: async () => ({ data: { session: window.__ohneSitzung ? null : SESSION }, error: null }),
    onAuthStateChange: () => {},
    signOut: async (optionen) => { window.__ablauf.push('signOut'); window.__abgemeldet++; window.__abmeldeArt = optionen?.scope; return { error: null }; },
    // Der Einmalcode. __codeAngefordert: jeder Auftrag ({ email, options }).
    // __codeFehler gesetzt: Supabase antwortet damit – etwa wenn der
    // Postausgang (SMTP) die Mail nicht annimmt. Gültig ist __code ('123456');
    // jeder andere wird wie von Supabase als falsch oder abgelaufen abgelehnt.
    // __codeEingeloest: was verifyOtp() bekommen hat.
    // Googles eigener Knopf (src/googleKnopf.js): __idToken sammelt, was
    // eingelöst wurde. Danach gilt man als angemeldet.
    signInWithIdToken: async (angaben) => {
      window.__idToken = [...(window.__idToken || []), angaben];
      window.__ohneSitzung = false;
      return { data: { session: SESSION, user: SESSION.user }, error: null };
    },
    signInWithOtp: async (angaben) => {
      window.__codeAngefordert = [...(window.__codeAngefordert || []), angaben];
      if (window.__codeFehler) return { data: { user: null, session: null }, error: window.__codeFehler };
      return { data: { user: null, session: null }, error: null };
    },
    verifyOtp: async (angaben) => {
      window.__codeEingeloest = [...(window.__codeEingeloest || []), angaben];
      // Umzug (src/umzug.js) und Knopf in der Mail (src/mailAnmeldung.js):
      // ein token_hash statt des getippten Codes.
      if ('token_hash' in angaben) {
        if (!['umzugcode1234', 'mailcode1234'].includes(angaben.token_hash)) {
          return { data: { user: null, session: null }, error: { message: 'Email link is invalid or has expired', code: 'otp_expired', status: 403 } };
        }
        window.__ohneSitzung = false;
        return { data: { session: SESSION, user: SESSION.user }, error: null };
      }
      if (angaben.token !== (window.__code || '123456')) {
        return { data: { user: null, session: null }, error: { message: 'Token has expired or is invalid', code: 'otp_expired', status: 403 } };
      }
      window.__ohneSitzung = false;
      return { data: { session: SESSION, user: SESSION.user }, error: null };
    },
    signInWithPasskey: async () => {
      if (window.__passkeyFehler) return { data: null, error: window.__passkeyFehler };
      window.__passkeyAnmeldungen++;
      return { data: { session: SESSION, user: SESSION.user }, error: null };
    },
    registerPasskey: async () => {
      if (window.__passkeyFehler) return { data: null, error: window.__passkeyFehler };
      const neu = { id: 'pk-' + (window.__passkeys.length + 1), friendly_name: 'iCloud-Schluesselbund',
        created_at: '2026-09-14T10:00:00Z', last_used_at: null };
      window.__passkeys.push(neu);
      return { data: neu, error: null };
    },
    passkey: {
      list: async () => window.__passkeyListeFehler
        ? { data: null, error: { message: window.__passkeyListeFehler } }
        : { data: [...window.__passkeys], error: null },
      delete: async ({ passkeyId }) => {
        window.__passkeyGeloescht.push(passkeyId);
        window.__passkeys = window.__passkeys.filter(p => p.id !== passkeyId);
        return { data: null, error: null };
      },
    },
    updateUser: async (angaben) => {
      window.__registriert.push(angaben);
      return { data: { user: { id: UID } }, error: null };
    },
  },
  rpc: async (name, args) => {
    // Abbestellen der Monatsmail über den Link (__perLinkAntwort: was die
    // Datenbank liefert; null heißt "Link gibt es nicht").
    if (name === 'monatsmail_per_link') {
      (window.__perLink = window.__perLink || []).push(args);
      if (window.__perLinkFehler) return { data: null, error: { message: window.__perLinkFehler } };
      return { data: window.__perLinkAntwort === undefined ? true : window.__perLinkAntwort, error: null };
    }
    if (name === 'withdraw_friend_request') {
      if (window.__anfrageFehler) return { data: null, error: { message: window.__anfrageFehler } };
      window.__anfragen = window.__anfragen.filter(r => !(r.id === args.request_id && r.sender_id === UID && r.status === 'pending'));
      return { data: null, error: null };
    }
    if (name === 'decline_friend_request') {
      window.__anfragen = window.__anfragen.filter(r => !(r.id === args.request_id && r.receiver_id === UID));
      return { data: null, error: null };
    }
    if (name === 'accept_invite') {
      window.__einladungAngenommen.push(args?.invite_code);
      if (window.__einladungFehler) return { data: null, error: { message: window.__einladungFehler } };
      return { data: window.__einlader, error: null };
    }
    // Belegter Speicher in Bytes (__speicherBelegt); wie in der Datenbank nur für Admins.
    if (name === 'speicher_belegt') {
      window.__speicherGefragt = (window.__speicherGefragt || 0) + 1;
      if (!window.__istAdmin) return { data: null, error: { message: 'Nur Admins' } };
      return { data: [window.__speicherBelegt || { dateien: 0, datenbank: 0 }], error: null };
    }
    if (name === 'push_abo_speichern') {
      if (window.__pushSpeichernFehler) return { data: null, error: { message: window.__pushSpeichernFehler } };
      window.__pushAbos.push(args);
      return { data: null, error: null };
    }
    if (name === 'push_abo_loeschen') { window.__ablauf.push('push_abo_loeschen'); window.__pushGeloescht.push(args.p_endpoint); return { data: null, error: null }; }
    if (name === 'push_test') { window.__pushProbeGerufen++; const a = window.__pushProben.shift(); return { data: a === undefined ? true : a, error: null }; }
    if (name === 'konto_loeschen') {
      if (window.__kontoFehler) return { data: null, error: { message: window.__kontoFehler } };
      window.__kontoGeloescht++;
      window.__ablauf.push('konto_loeschen');
      return { data: null, error: null };
    }
    if (name === 'andenken_kontingent') {
      window.__kontingentGefragt = (window.__kontingentGefragt || 0) + 1;
      return { data: { frei: window.__kontingent }, error: null };
    }
    // Simulation (src/simulation.js): wie in der Datenbank nur für Admins.
    // Protokolliert im sessionStorage, weil die Seite danach neu lädt.
    if (name === 'simulation_beginnen' || name === 'simulation_beenden') {
      if (!window.__istAdmin) return { data: null, error: { message: 'Nur für Admins', code: '42501' } };
      const bisher = JSON.parse(sessionStorage.getItem('stub_simulation') || '[]');
      sessionStorage.setItem('stub_simulation', JSON.stringify([...bisher, [name, args?.ziel]]));
      return { data: null, error: null };
    }
    if (name === 'katalog_verweise') {
      if (window.__verweiseFehler) return { data: null, error: { message: window.__verweiseFehler } };
      return { data: [{ ...window.__verweise }], error: null };
    }
    return { data: null, error: null };
  },
  functions: {
    invoke: async (name, optionen) => {
      if (name === 'push-senden') {
        return { data: { schluessel: 'BJjAqw6svCgTxnYuAjvx6g2GzSFlqdeBl4v-uIwfl-9597T6bg3pP02CqBV9EZsfpCVtg6PGSa2tzrekGxi3jnI' }, error: null };
      }
      window.__funktionGerufen.push({ name, body: optionen?.body });
      return { data: null, error: null };
    },
  },
  from: builder,
  storage: {
    from: () => ({
      upload: async (pfad, blob, optionen) => {
        window.__speicher[pfad] = { typ: optionen?.contentType, blobTyp: blob?.type, groesse: blob?.size, cache: optionen?.cacheControl };
        return { data: { path: pfad }, error: null };
      },
      remove: async (pfade) => {
        for (const pfad of pfade) { delete window.__speicher[pfad]; window.__speicherGeloescht.push(pfad); }
        window.__ablauf.push('dateien');
        return { data: pfade.map(name => ({ name })), error: null };
      },
      // Ein Punkt als Bild: die Seite soll etwas laden können.
      createSignedUrls: async (pfade) => (window.__signiert = [...(window.__signiert || []), ...pfade], {
        data: pfade.map(p => ({ path: p, error: null,
          signedUrl: window.__bildAdresseFuer?.(p) || window.__bildAdresse || 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' })),
        error: null,
      }),
    }),
  },
})};
`;
