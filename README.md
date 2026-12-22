# OpernLog

Ein persönliches Operntagebuch: Opernbesuche in deutschsprachigen Opernhäusern
loggen, bewerten und teilen. Wie Letterboxd, nur für Oper.

## Technik

- **Kein Build-Schritt.** Statisches HTML plus ES-Module, die der Browser
  direkt lädt. Kein Bundler, kein Framework.
- **PWA.** `manifest.json` und ein Service Worker (`sw.js`) mit App-Shell-Cache;
  Tagebuch, Profil und Katalog funktionieren offline.
- **Supabase** als Backend (Auth, Postgres mit Row Level Security). Adresse und
  öffentlicher `anon`-Schlüssel stehen in `src/config.js`.
- **Nichts von Dritten.** Schriften und die Supabase-Bibliothek liegen im
  Projekt. Beides kam einmal von fremden Hosts und war damit zweimal ein
  Problem: der Service Worker überspringt sie, also fehlten sie offline – und
  jeder Aufruf von fonts.googleapis.com überträgt die IP des Besuchers an
  Google. Nachzuholen mit `tests/werkzeug/schriften-holen.mjs`.
- **Der Katalog steht an zwei Orten.** Die 121 Werke, 92 Häuser und 55
  Komponisten liegen als Dateien unter `src/data/`; was der Admin aus der App
  heraus anlegt, liegt in drei Supabase-Tabellen und wird beim Start
  daruntergemischt (`src/data/katalogZusatz.js`). Schreiben darf nur, wer in
  der Tabelle `admins` steht – die niemand über die API beschreiben kann.

  Die Dateien bewacht `tests/checks/katalog.test.js`, bevor etwas ankommt. Für
  die Tabellen gibt es dieses Vorher nicht, deshalb prüft das Formular schon
  beim Absenden gegen dieselben Regeln (`src/data/katalogRegeln.js`) und ein
  täglicher Lauf noch einmal hinterher.

  Entfernen lässt sich nur, was in den Tabellen steht – eine Datei im Repo
  ändert man mit einem Commit. Vorher zählt die Datenbank, was an dem Eintrag
  hängt; hängt etwas dran, wird nicht gelöscht.

  Welcher Teil eines Werk- oder Hausbilds zu sehen ist, wählt der Admin über
  das Kamerasymbol oben rechts im Kopf der Seite: Bild ziehen, speichern. Der
  Ausschnitt steht in `bild_ausschnitte` (Prozentwerte für
  `background-position`) und gilt für beide Quellen und überall, wo das Bild
  erscheint – Kopf, Karten, Listen.
- **Kein Passwort.** Seit dem 10. November 2026 meldet man sich mit einem
  Einmalcode an: Adresse eingeben, OpernLog schickt einen Code per E-Mail, den
  tippt man ein (`codeAnfordern()` und `codeEinloesen()` in
  `src/store/supabase.js`, die Seite in `src/pages/Auth.js`). Registrieren
  geht genauso; der Code bestätigt dabei die Adresse. Daneben bleiben Google
  und Passkeys. Ein Passwortfeld, „Passwort vergessen“ und der Abgleich gegen
  geleakte Passwörter sind weg – `tests/checks/keinPasswort.test.js` hält das
  fest.

  Ein Code und kein Link, aus zwei Gründen: ein Link aus der Mail öffnet am
  iPhone Safari statt der installierten App, und manche Postfächer rufen Links
  zur Prüfung selbst auf und verbrauchen sie dabei.

  Im Supabase-Dashboard gehört dazu (Authentication → Sign In / Providers →
  Email): „Email OTP Length“ steht auf **6**, und genau so viele Ziffern
  erwartet die App (`CODE_LAENGE` in `src/anmeldecode.js`) – mit der sechsten
  schickt sie den Code von selbst ab. **Wer die Länge im Dashboard ändert,
  muss sie auch dort ändern.** „Email OTP Expiration“: das Feld für den Code
  hält die App eine Stunde offen, länger sollte ein Code also nicht gelten. Die
  beiden Mails mit dem Code sind die Vorlagen „Confirm signup“ und „Magic
  Link“, siehe unten. **Jede Anmeldung per Code hängt am Postausgang**: geht
  keine Mail hinaus, kommt nur noch herein, wer Google oder einen Passkey
  benutzt.

  Wer sich früher mit Passwort registriert hat, meldet sich mit derselben
  Adresse per Code an. Der Hash des alten Passworts steht noch in
  `auth.users`, die App benutzt ihn nicht mehr.
- **Passkeys** melden mit Face ID, Fingerabdruck oder Geräte-PIN an. Anlegen
  kann einen nur, wer schon angemeldet ist – im Fenster „Profil bearbeiten“;
  registriert wird weiter per E-Mail oder Google. Supabase führt die Funktion
  als experimentell, die App schaltet sie in `getSupabase()` ausdrücklich frei.

  Den Knopf auf der Anmeldeseite gibt es nur, wenn das Gerät schon ein Konto
  mit Passkey gesehen hat. Browser verraten nicht, ob Passkeys gespeichert
  sind; deshalb merkt sich `src/passkey.js` die Konten in `localStorage`.

  Jeder Passkey ist an die Domain `opernlog.de` gebunden (Relying Party ID
  unter Authentication → Passkeys im Supabase-Dashboard; bis zum Umzug am
  18.11.2026 `opernlog.vercel.app`). **Zieht die App auf eine andere Domain,
  taugt kein einziger Passkey mehr**, und jeder muss einen neuen anlegen.
- **E-Mails** – der Einmalcode zum Registrieren und zum Anmelden – schickt
  Supabase seit Oktober 2026 nicht mehr selbst, sondern über einen eigenen
  Postausgang, eingetragen im Supabase-Dashboard unter
  Authentication → Emails → SMTP Settings. Damit fällt das Limit des
  eingebauten Versands (2 Mails pro Stunde für das ganze Projekt); das eigene
  steht auf 30 pro Stunde (Authentication → Rate Limits).

  Seit 17.11.2026 ist das **Resend** mit der eigenen Domain: Absender
  `noreply@opernlog.de`, Server `smtp.resend.com`, Port 465, Benutzer
  `resend`, Passwort ein API-Schlüssel von Resend. Die Domain ist bei Resend
  bestätigt (Region EU); dafür stehen bei STRATO ein TXT-Eintrag
  `resend._domainkey` (DKIM) und die CNAMEs `rsend` und `send`. Vorher lief
  der Versand über ein Gmail-Konto, und manche Empfänger fanden die Codes im
  Spam. **Wird der API-Schlüssel gelöscht oder die Domain bei Resend
  entfernt, geht keine Mail mehr hinaus** – dann kann sich niemand mehr
  registrieren oder per Code anmelden. Abhilfe: neuen Schlüssel anlegen und in
  den SMTP-Einstellungen eintragen. Scheitert der Versand, steht
  im Formular ein deutscher Satz statt der englischen Meldung von Supabase
  (`authFehlertext()` in `src/utils.js`).

  Die Mails sind gestaltet wie die App – Vorhang, goldene Kante,
  bordeauxroter Knopf – und liegen unter `supabase/templates/`. Erzeugt werden
  alle drei aus einem Gerüst (`node tests/werkzeug/mailvorlagen.mjs`); dort
  ändern, nicht in den Dateien. Supabase liest sie nicht aus dem Repo: nach
  einer Änderung den ganzen Inhalt unter Authentication → Emails → Templates
  einfügen, mit dem Betreff, der im Kopf jeder Datei steht.

  | Datei | Vorlage im Dashboard | Betreff |
  | --- | --- | --- |
  | `registrierung.html` | Confirm signup | Vorhang auf – dein Code für OpernLog |
  | `anmeldecode.html` | Magic Link | Dein Anmeldecode für OpernLog |
  | `email-aendern.html` | Change Email Address | Bestätige deine neue E-Mail-Adresse für OpernLog |

  In Apple Mail (iPhone, iPad, Mac) haben die Mails einen kurzen Auftritt:
  der Vorhang geht auf, die Masken schweben ein, Text und Knopf folgen. Gmail
  und Outlook kennen keine CSS-Animationen und zeigen die Mail unbewegt, ebenso
  jedes Gerät mit „Bewegung reduzieren“. Die Animation endet genau beim
  unbewegten Bild und versteckt nur innerhalb der `@keyframes` etwas – sonst
  bliebe es in Gmail für immer unsichtbar; `tests/browser/mailAnimation.test.js`
  prüft das.

  „E-Mail ändern“ bietet die App selbst nicht an; die Mail geht nur hinaus,
  wenn die Adresse im Dashboard oder über die Schnittstelle geändert wird.
  Logo und Schriften laden die Mails von `opernlog.de`;
  `tests/checks/mailvorlagen.test.js` prüft, dass es sie dort gibt, dass jeder
  Knopf auf den Bestätigungslink führt und dass die Dateien dem Werkzeug
  entsprechen.
- **Mail bei Freundschaftsanfragen:** Wem jemand eine Anfrage schickt, der
  bekommt eine Mail im Stil der übrigen („*Name* möchte mit dir befreundet
  sein“), höchstens eine je Absender in sieben Tagen. Alle bekommen sie, bis
  sie sie unter „Profil bearbeiten“ → E-Mails abschalten; die Einstellung
  liegt in `mail_einstellungen`, für niemanden sonst lesbar.

  Der Weg ist der der Push-Mitteilungen: der Auslöser `mail_bei_anfrage`
  (`supabase/migrations/mail_anfrage_migration.sql`) ruft über pg_net die Edge
  Function `mail-senden`, ausgewiesen mit demselben Geheimnis aus dem Vault.
  Die Funktion bekommt nur zwei Kennungen; Adresse und Name holt sie selbst,
  und nur, wenn wirklich eine offene Anfrage besteht. Verschickt wird wie bei
  den Anmeldemails über Resend, per SMTP auf Port 465 (Supabase sperrt für
  Edge Functions 25 und 587), ohne Fremdbibliothek (`smtp.js`, `nachricht.js`,
  geprüft in `tests/unit/smtp.test.js`). Die Mail selbst erzeugt
  `tests/werkzeug/mailvorlagen.mjs` nach `vorlage.js`.

  Die Zugangsdaten stehen in den Secrets der Edge Functions, nicht im Repo:
  `MAIL_HOST=smtp.resend.com`, `MAIL_BENUTZER=resend`,
  `MAIL_ADRESSE=noreply@opernlog.de` und in `MAIL_APP_PASSWORT` ein
  **eigener** API-Schlüssel von Resend. Wird er gelöscht, geht keine Mail
  mehr hinaus – die Funktion protokolliert dann einen Fehler bei der
  Anmeldung.

  Antworten auf diese Mail gehen an `support@opernlog.de` (Reply-To; anders
  einstellbar mit dem Secret `MAIL_ANTWORT`). Das Postfach liegt bei iCloud+:
  seit 17.11.2026 zeigt der MX-Eintrag von opernlog.de auf
  `mx01`/`mx02.mail.icloud.com`, und der SPF-Eintrag der Domain braucht
  `include:icloud.com`. Resend prüft SPF an der Unterdomain `send`, die
  beiden kommen sich also nicht in die Quere.
- **Erinnerung an leere Konten:** Wer sich registriert hat und nach einer
  Woche noch nichts eingetragen hat (kein Abend, kein Werk als gesehen
  markiert), bekommt einmal eine Mail mit dem Knopf in die App, bis zum
  30. Tag nach der Registrierung, danach nicht mehr. Wer Mails unter
  „Profil bearbeiten“ abgeschaltet hat, bekommt sie nicht. Täglich um 16:00
  UTC (pg_cron `mail-erinnerung`, `supabase/migrations/mail_erinnerung_migration.sql`),
  verschickt von derselben Edge Function `mail-senden`. Je Konto vermerkt in
  `push_protokoll` unter `mail-erinnerung`. Ihre Links zeigen schon auf
  `opernlog.de`, das bis zum Umzug weiterleitet.
- **Mail zum Saisonrückblick:** Am 31. Juli, wenn der Rückblick in der App
  erscheint, bekommt jeder, der in der Spielzeit einen Abend geloggt hat,
  eine Mail mit den Zahlen der Spielzeit (Abende, Häuser, Werke, davon zum
  ersten Mal), dem Abend der Saison und dem Haus, in dem er am häufigsten
  war, und dem Knopf in den Rückblick. Einmal je Spielzeit, nur an
  bestätigte Adressen, nicht an Konten mit abgeschalteten Mails. Täglich um
  08:05 UTC im Juli und August (pg_cron `mail-saison`,
  `supabase/migrations/mail_saison_migration.sql`), tätig nur am 31. Juli
  und im August, höchstens 50 Mails je Lauf. Die Titel der Werke und Häuser
  kennt die Edge Function aus `katalog.js`, die `tests/werkzeug/mailvorlagen.mjs`
  aus dem Katalog erzeugt – nach neuen Werken neu erzeugen und die Funktion
  neu ausliefern.
- **Angemeldet per Mail-Knopf:** Der Knopf in der Mail zur
  Freundschaftsanfrage und zum Saisonrückblick trägt einen Einmal-Code
  (`generate_link`, wie beim Umzug) im #-Teil des Links
  (`opernlog.de/#/mail?code=…&weiter=…`). Wer auf dem Gerät noch nicht
  angemeldet ist, ist es danach; ein angemeldetes Gerät wechselt nie das
  Konto. Der Code gilt einmal und so lange wie ein Anmeldecode, danach öffnet
  der Knopf die App ohne Anmeldung. Ein Hinweis nennt das Konto, mit „Nicht
  du? Abmelden“ (`src/mailAnmeldung.js`). Am iPhone öffnet der Link Safari,
  nicht die App vom Home-Bildschirm – das lässt iOS nicht anders zu.
- **Push-Mitteilungen** bei neuer Freundschaftsanfrage, angenommener
  Einladung, Like oder Kommentar auf die eigene Review und am 31. Juli zum
  Saisonrückblick. Eingeschaltet wird pro Gerät im Fenster „Profil
  bearbeiten“; auf dem iPhone nur, wenn OpernLog auf dem Home-Bildschirm liegt.
  Neue Konten (bis 30 Tage) fragt die App beim ersten Start auf einem Gerät
  einmal selbst, mit einem eigenen Fenster vor der Erlaubnisfrage des
  Systems – die stellt das iPhone nämlich nur ein einziges Mal.

  Auf dem Handy im Browser steht oben in der Leiste immer ein Hinweis, die
  App auf den Home-Bildschirm zu legen (`src/installHinweis.js`); auf Android
  mit Knopf, sobald der Browser das Installieren anbietet.

  Der Weg: Auslöser in der Datenbank (`supabase/migrations/push_migration.sql`)
  legen über pg_net eine Anfrage an die Edge Function `push-senden`; die
  verschlüsselt für jedes Gerät (RFC 8291) und schickt an Apple, Google oder
  Mozilla. Die Verschlüsselung steht ohne Fremdbibliothek in
  `supabase/functions/push-senden/webpush.js` und wird gegen das Rechenbeispiel
  aus dem RFC geprüft. Den Saisonrückblick verschickt pg_cron.

  Im Supabase Vault liegen das Geheimnis, mit dem sich die Datenbank bei der
  Funktion ausweist, und der private VAPID-Schlüssel. **Den VAPID-Schlüssel nie
  austauschen**: jedes Abo hängt an ihm, ein neuer machte alle auf einen
  Schlag wertlos.
- **Listen:** Werke, Häuser oder Abende, öffentlich auf dem Profil, mit Likes
  und Kommentaren. Eine Liste von Abenden (seit 15.12.2026) sammelt eigene
  geloggte und vorgemerkte Abende – „alle Kosky-Inszenierungen 2026“: Die
  Suche beim Anlegen geht über Werk, Haus, Stadt, Regie, Dirigat, Besetzung
  und Datum, jedes Wort muss passen, und ein Knopf nimmt alle Treffer auf
  einmal. Regie vorgemerkter Abende kommt aus den Angaben der Häuser
  (`daten/besetzung/`). Ein Eintrag ist die Vorstellung selbst,
  `werk|haus|datum` in `lists.items` – keine Kennung eines Besuchs: Vorgemerktes
  ist privat und für andere nicht lesbar, und aus vorgemerkt wird gesehen, ohne
  dass sich der Eintrag ändert (`src/data/abendListe.js`). Wer die Liste
  ansieht, liest dazu die öffentlichen Abende des Besitzers: gesehen mit
  Sternen, vorgemerkt, oder nur das Datum. Ergänzen und streichen geht auf der
  Seite der Liste. „Teilen“ dort (seit 15.12.2026) teilt `opernlog.de/liste/<id>`:
  eine Seite vom Server (`api/liste.mjs`, wie `/abend/<id>`) mit Linkvorschau,
  ohne Konto lesbar; wer angemeldet ist, landet gleich in der App. Den Knopf
  gibt es nur bei öffentlichen Listen in der Datenbank. Bei Listen von Abenden
  bringt „Alle in den Kalender“ alle kommenden Abende in einer Datei in den
  Kalender (`src/listenKalender.js`): Uhrzeit und Link aus dem Spielplan, sonst
  aus dem Vormerken, Besetzung vom Haus, dieselben UIDs wie die einzelnen
  Dateien. Auf iPhone und iPad kommt sie vom Server
  (`/liste/<id>/kalender.ics`), sonst landete sie in „Dateien“. Den Knopf hat
  auch die geteilte Seite, also ohne Konto: wer den Link bekommt, holt sich die
  Abende in den Kalender, ohne sich anzumelden.
- **Spielpläne:** Auf der Wunschliste steht bei jedem Werk, an welchen Häusern
  des Katalogs es in dieser Spielzeit noch läuft, mit Link auf die Seite des
  Hauses; auf der Seite eines Werks klappt „Aktuelle Termine“ dasselbe auf.
  „In der Nähe“ (`#/naehe`) dreht die Frage um: was läuft demnächst im
  gewählten Umkreis, jeder Abend einzeln nach Datum, auf Wunsch nur Werke der
  Wunschliste; den Umkreis stellt ein Schieber von 5 bis 300 km ein, oder
  man zoomt die Karte mit zwei Fingern (am Rechner mit dem Trackpad). Die
  Karte darüber (dieselbe wie bei den Opernhäusern) zeigt den Umkreis, die
  Städte und je Haus einen Punkt, der mit der Zahl der Abende wächst; ein
  Tipp auf ein Haus zeigt nur dessen Abende. Die Ländergrenzen darunter
  stammen aus Natural Earth (gemeinfrei) und entstehen mit
  `node tests/werkzeug/landkarte-erzeugen.mjs ne_50m_admin_0_countries.geojson`.
  Steht ein Werk der Wunschliste neu im Spielplan eines Hauses, kommt eine
  Mitteilung („Neu im Spielplan“). Die Datenbank holt dafür jeden Morgen
  `daten/spielplan.json` von der Website und vergleicht mit dem, was sie schon
  kennt (`supabase/migrations/spielplan_mitteilungen_migration.sql`); die
  Datei schreibt das Übernahme-Werkzeug mit.
  Mit Standort stehen die nächsten Häuser vorn. Auch beim Loggen hilft der
  Spielplan: Stehen Haus und Tag fest, schlägt das Formular das Werk des
  Abends vor, stehen Haus und Werk fest, die Tage, an denen es dort lief –
  jeweils als Knopf, nie von selbst. Weil ein neuer Lauf nur übernimmt, was
  die Häuser dann noch zeigen, reichen diese Vorschläge nur bis zum letzten
  Lauf für das Haus zurück. Haben andere denselben Abend schon geloggt
  (gleiches Haus, Werk und Datum) und dabei Dirigent, Regie oder Besetzung
  notiert, schlägt das Formular auch diese vor – zusammengefasst, nur was
  im eigenen Formular noch fehlt, ohne zu nennen, von wem
  (`mitwirkendeVorschlag` in `src/data/besetzung.js`). Das Kalender-Symbol neben
  einem Haus macht aus einem gewählten Abend eine Kalenderdatei (.ics) mit
  Ort, Beginn, Ende und Link (`src/kalender.js`); die Uhrzeiten liest das
  Werkzeug mit, wo sie eindeutig neben dem Datum stehen. Nennt die Seite
  einer Produktion nur Daten, kommen sie aus dem Monatskalender des Hauses
  (Mainz, Deutsche Oper Berlin), aus den schema.org-Events der Seite
  (ld+json in Zürich, Mikrodaten in Wiesbaden) oder aus der Ansicht jedes
  einzelnen Termins (Frankfurt).
  iPhone und iPad
  öffnen dieselbe Datei vom Server; dafür liegt jeder Abend einzeln unter
  `kalender/`. Aus der installierten App heraus geht die Adresse an das
  echte Safari (`x-safari-https:`), denn das Fenster, das iOS dort öffnet,
  bleibt bei Kalenderdateien leer. Werke, die nur in der Datenbank stehen,
  holt das Werkzeug für ihre Dateien von dort. Die Termine liegen als Datei im Repo (`src/data/spielplan.js`) und
  werden einmal je Spielzeit erneuert – im September, dazu ein kleiner Lauf im
  Januar, weil viele Stadttheater die Frühjahrstermine erst im Winter
  veröffentlichen:

  ```sh
  node tests/werkzeug/spielplaene-lesen.mjs lauf.json --straenge 6   # liest alle Häuser, etwa 40 Minuten
  node tests/werkzeug/spielplan-uebernehmen.mjs lauf.json             # schreibt src/data/spielplan.js, kalender/ und daten/spielplan.json
  ```

  Kommt ein Werk neu in den Katalog – auch über das Admin-Formular, das
  Werkzeug liest die Datenbank mit –, reicht ein Nachtrag für dieses Werk:

  ```sh
  node tests/werkzeug/spielplaene-lesen.mjs nachtrag.json --werke rienzi --straenge 6
  node tests/werkzeug/spielplan-uebernehmen.mjs nachtrag.json --dazu
  ```

  `--dazu` ersetzt nur die Einträge der gesuchten Werke und lässt alle
  anderen stehen. Steht ein Werk an manchen Häusern unter einem anderen
  Titel („Die diebische Elster“ für „La gazza ladra“), gehört dieser nach
  `ANDERE_TITEL` in `spielplaene-lesen.mjs` – auch für Werke aus der
  Datenbank.

  Ebenso für einzelne Häuser, etwa nachdem ihre Einstiegsseiten in
  `tests/werkzeug/spielplan-quellen.json` geändert wurden:

  ```sh
  node tests/werkzeug/spielplaene-lesen.mjs haus.json opernhaus-zuerich
  node tests/werkzeug/spielplan-uebernehmen.mjs haus.json --dazu
  ```

  Dirigat, Regie und Rollen liest `besetzung-lesen.mjs` in eigene Dateien
  unter `daten/besetzung/`. Die Bayerische Staatsoper blockiert GitHub-
  Rechenzentren; ihr Leser bleibt deshalb im wöchentlichen Lauf aus und wird
  auf einem eigenen Rechner gezielt gestartet:

  ```sh
  node tests/werkzeug/besetzung-lesen.mjs bayerische-staatsoper
  ```

  Mit `--trocken` zeigt der Befehl nur die Unterschiede. Der Lauf nimmt die
  bereits im Spielplan gespeicherten Terminseiten, liest dort die tagesgenaue
  Besetzung und schreibt die Datei erst nach erfolgreichem Abruf.

  Ein Haus, das über das Admin-Formular angelegt wird (`catalog_houses`),
  liest das Werkzeug mit, sobald es in `spielplan-quellen.json` Einstiegsseiten
  hat. Dort trägt es `"ausDatenbank": true`, damit die Prüfung ohne Netz es
  kennt; `src/data/spielplan.js` vermerkt es unter `SPIELPLAN_ZUSATZHAEUSER`.

  Viele Einstiegsseiten tragen die Spielzeit im Namen (Zürich:
  `/spielplan/oper-2627/`, Semperoper: `spielzeit-2026-27`) und müssen vor
  dem Septemberlauf auf die neue Spielzeit umgestellt werden – sonst sieht
  das Werkzeug dort nur die nächsten Wochen. Ändert sich nur das Format der Kalenderdateien
  (`src/kalender.js`), erneuert `node tests/werkzeug/kalender-dateien.mjs`
  den Ordner `kalender/`.

  Das Lesen nimmt nur Termine mit Uhrzeit, wo es welche gibt, und lässt
  Spannen, Matineen, Vorverkaufsdaten und Uraufführungsjahre weg. Dazwischen
  wird trotzdem durchgesehen: Was kein Opernabend ist (Schauspiel-„Faust“,
  Ballett-„Carmen“) oder falsch gelesen wurde, kommt nach
  `tests/werkzeug/spielplan-korrekturen.json` – nie von Hand in die erzeugte
  Datei, sonst ist es beim nächsten Lauf weg. Die Einstiegsseiten je Haus
  stehen in `tests/werkzeug/spielplan-quellen.json`; ändert ein Haus seine
  Webseite, ist das die Stelle. Häuser, die das Werkzeug nicht lesen kann
  (Basel sperrt Programme aus, das Salzburger Landestheater antwortet dem
  Browser nicht), bekommen ihre Termine aus dem Spielzeitheft: von Hand unter
  `ergaenzen` in den Korrekturen, mit Quelle. Diese Termine veralten von
  selbst und müssen jede Spielzeit neu eingetragen werden.

  Zwischen den großen Läufen liest `.github/workflows/spielplan-monatlich.yml`
  am 3. jedes Monats alle Häuser und legt die Unterschiede zur App als Issue
  an (`spielplan-vergleich.mjs`). Damit dort nur steht, was sich wirklich
  geändert hat:

  - Antwortet eine Seite mit 403, 429 oder 5xx oder gar nicht, wartet der Lauf
    und fragt noch zweimal; Häuser mit solchen Seiten liest er am Ende ein
    zweites Mal.
  - Die Seiten, auf die die App schon verlinkt, liest er immer mit. Ob eine
    Produktion noch läuft, steht dort – auch wenn der Kalender des Hauses nur
    halb lud.
  - Bleibt ein Haus lückenhaft (`spielplan-lesequalitaet.mjs`), fällt dort
    nichts weg, was an den fehlenden Seiten hängt – weder im Bericht noch bei
    `--dazu`: alles, wenn eine Einstiegsseite fehlte; die Termine eines
    Monats, wenn dessen Kalenderseite fehlte; die Termine eines Werks, wenn
    dessen Seite fehlte. Das Issue nennt diese Häuser unter „Lückenhaft
    gelesen“ und die gar nicht lesbaren unter „Nicht gelesen“, je mit dem
    Grund.
  - Häuser mit `"ausgesperrt": true` in den Quellen fragt der Lauf nicht an
    (Basel sperrt Spielplan und Produktionsseiten); ihre Termine stehen unter
    `ergaenzen`.
  - Eine Uhrzeit verliert ihr Ende nicht, nur weil die Seite es bei einem
    Abruf nicht zeigt.

  Übernommen wird nach Durchsicht mit dem Befehl aus dem Issue; `--stand`
  setzt dabei den Tag, den die App unter „Läuft demnächst“ nennt.

  Die Nachlese übernimmt eine geplante Aufgabe in Claude Code („OpernLog:
  Spielplan-Nachlese nach dem Monatslauf“, am 3. um 06:41 deutscher Zeit).
  Sie liest aus der Cloud, was GitHub nicht lesen konnte, und die gemeldeten
  Häuser, prüft jede Meldung an der Seite, übernimmt und stellt per Pull
  Request online. Gärtnerplatztheater und Pfalztheater sperren GitHubs
  Rechenzentrumsadressen, lassen sich von dort aber lesen. Die Bayerische
  Staatsoper und das Mecklenburgische Staatstheater sperren auch dort – ihre
  Einträge bleiben, bis ein Lauf vom eigenen Rechner sie erneuert; den
  Befehl dafür nennt der Bericht.
- **Konto löschen** geht aus dem Fenster „Profil bearbeiten“ heraus, endgültig und ohne Sicherung.
  `konto_loeschen()` nimmt keine Kennung entgegen, sondern die des Aufrufers –
  ein fremdes Konto lässt sich darüber nicht treffen. Selbst angelegte
  Katalogeinträge bleiben stehen, nur die Urheberangabe fällt weg.
- **Vercel** liefert das Wurzelverzeichnis als statische Seite aus. Deshalb
  liegt die einzige `package.json` unter `tests/browser/` und nicht hier – eine
  `package.json` neben der `index.html` würde Vercel das Projekt als
  Node-Anwendung behandeln lassen. Was nicht zur App gehört, hält
  `.vercelignore` zurück: ohne sie lag das Datenbankschema samt aller
  RLS-Regeln unter `/supabase/schema.sql` im Netz. `vercel.json` setzt drei
  Sicherheits-Header und leitet Adressen weiter, mehr nicht – stünde dort ein
  `buildCommand`, wäre es keine statische Seite mehr.
- **Die alte Adresse** `opernlog.vercel.app` leitet seit 22.12.2026 fest auf
  dieselbe Stelle unter `opernlog.de` um (308, erste Regel in `vercel.json`).
  Ausgenommen sind zwei Dateien: `sw.js`, weil ein umgeleiteter Service Worker
  sich nie mehr aktualisiert – dort räumt er nur noch seine Caches weg und
  zeigt Mitteilungen –, und `icons/bimi.svg`, weil der DNS-Eintrag
  `default._bimi.opernlog.de` noch die alte Adresse nennt.

## Lokal starten

Ein Dateiserver aus dem Wurzelverzeichnis genügt; wegen ES-Modulen und Service
Worker geht `file://` nicht.

```sh
python3 -m http.server 8000
# http://localhost:8000
```

## Tests

```sh
# Unit-Tests und Projektprüfungen – ohne Abhängigkeiten, gut eine Sekunde
node --test "tests/unit/*.test.js" "tests/checks/*.test.js"

# mit Browser-Tests (Playwright, siehe tests/README.md)
node --test "tests/**/*.test.js"
```

Was wo geprüft wird, steht in [`tests/README.md`](tests/README.md). Die
Werkzeuge unter `tests/werkzeug/` gehören nicht zum Testlauf – sie gleichen den
Katalog gegen Wikidata und Wikimedia Commons ab und werden von der CI oder von
Hand gestartet.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html`, `style.css`, `sw.js`, `manifest.json`, `icons/` | die ausgelieferte Seite |
| `src/` | Anwendung: `pages/`, `components/`, `store/`, `data/` (Katalog), Router in `main.js` |
| `vendor/` | mitgelieferte Fremdbibliotheken (Supabase-JS, versioniert statt vom CDN) |
| `fonts/` | DM Sans und Playfair Display, im Projekt statt von Google |
| `supabase/` | `schema.sql` und `migrations/` – von Hand im Supabase-Dashboard eingespielt; `functions/` sind Edge Functions |
| `scripts/` | Hilfsskripte am Rande (lokale Supabase-Rückfallebene) |
| `tests/` | Tests und Katalog-Werkzeuge |
| `.github/workflows/` | Tests, Katalogprüfung, selbst angelegte Einträge prüfen, Supabase wachhalten, offene Vorschläge melden |
| `.vercelignore`, `vercel.json` | was Vercel nicht ausliefert, die Sicherheits-Header und die Weiterleitungen |

## Version erhöhen

Die Version ist eine Kalenderversion (`JJJJ.MM.TT`) und steht im
Ladebildschirm. Erhöhen heißt: **zwei** Stellen anfassen.

1. `src/version.js` – `VERSION` auf das heutige Datum setzen
2. `sw.js` – `CACHE_NAME` auf `opernlog-<dieselbe Version>` setzen

Vergessen fällt auf: bei jedem Push auf `main` prüft
`tests/werkzeug/version-pruefen.mjs`, ob ausgelieferte Dateien geändert wurden,
ohne dass die Version in diesem Push gestiegen ist – und sie zugleich älter
ist als der Commit. Ein Zweig, der die Version am 2. auf den 2. setzt und am 3.
gemergt wird, geht also durch: der Cache bekommt trotzdem einen neuen Namen.
Ändern sich nur Tests, README oder Workflows, darf sie stehen bleiben.

Der Cache-Name ist kein Beiwerk: `activate` löscht jeden Cache, der anders
heißt, und ist damit der einzige Hebel, mit dem eine neue App-Shell bei den
Nutzern ankommt. Bleibt er stehen, zeigt der Ladebildschirm eine neue Nummer,
während alle weiter die alten Dateien benutzen. Der Bilder-Cache hängt bewusst
nicht an der Version – sonst würfe jede Erhöhung die geladenen Bilder weg.

Zusammenlegen lässt sich das nicht: `sw.js` läuft als klassischer Worker und
kann kein ES-Modul importieren. Dass beide Stellen übereinstimmen, prüft
`tests/checks/version.test.js`.

## Datenbank

Die Migrationen unter `supabase/migrations/` sind nicht automatisiert; sie
werden von Hand im SQL-Editor des Supabase-Dashboards ausgeführt.
`tests/checks/rls.test.js` liest Schema und Migrationen und stellt sicher, dass
nur die bewusst öffentlichen Tabellen für jeden lesbar sind.

Jeden Sonntag sichert ein Workflow im privaten Repo `opernlog-sicherung`
die Datenbank verschlüsselt; dort stehen auch Einrichtung und
Wiederherstellung. Privat, weil die Sicherung als Datei am Lauf liegt – bei
einem öffentlichen Repo könnte sie jeder herunterladen.
