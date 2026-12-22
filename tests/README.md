# Tests

Ohne Build-Schritt und ohne Abhängigkeiten für den größten Teil: die
Unit-Tests und die Prüfungen laufen mit dem Testläufer, den Node selbst
mitbringt.

```sh
# alles außer dem Browser – gut eine Sekunde
node --test "tests/unit/*.test.js" "tests/checks/*.test.js"

# mit Browser (braucht Playwright, siehe unten)
node --test "tests/**/*.test.js"
```

## Was hier wo geprüft wird

**`unit/`** – die reinen Datenmodule, ohne Browser und ohne Netz.

| Datei | prüft |
| --- | --- |
| `seenOperas.test.js` | geloggte und markierte Werke, Zahl und Liste aus einer Quelle |
| `visitedHouses.test.js` | besuchte Häuser je Besuch |
| `blindSpots.test.js` | Markierungen zählen als gesehen, aber nicht als Abend |
| `season.test.js` | Spielzeitgrenze 1. August, Saisonrückblick, bester Abend |
| `personBild.test.js` | Bild zur Personenseite aus Wikipedia: nur wenn die Kurzbeschreibung zur Funktion an den Abenden passt (kein gleichnamiger Fußballer), nur freie Commons-Bilder, Adresse auf upload.wikimedia.org ohne Zählparameter, Begriffsklärung und fehlender Artikel ergeben keins |
| `tagebuch.test.js` | Reihenfolge im Tagebuch – und die Blöcke, die ihr folgen müssen |
| `geo.test.js` | Entfernung und Vorauswahl des nächsten Opernhauses |
| `credits.test.js` | Mitwirkende in beiden Schreibweisen, Kurzfassung der Besetzung |
| `passkey.test.js` | wann es Passkeys gibt, welcher Fehler welchen Satz bekommt |
| `anmeldecode.test.js` | der Einmalcode: nur Ziffern zählen, sechs bis zehn; der Merker für einen verschickten Code gilt eine Stunde; Supabases Meldungen als deutsche Sätze; `ohneKonto` erkennt die Absage „kein Konto“ |
| `sterne.test.js` | Sterne als Text, auch bei Noten außerhalb von 0 bis 5 |
| `authFehlertext.test.js` | Fehler beim Anmelden, Registrieren und Zurücksetzen als deutscher Satz: Postausgang, Stundenlimit, Wartezeit, unbestätigte E-Mail; Unbekanntes bleibt stehen |
| `webpush.test.js` | Verschlüsselung Byte für Byte gegen RFC 8291, VAPID-Ausweis, nur bekannte Push-Dienste |
| `smtp.test.js` | Mailversand der Edge Function mail-senden: SMTP-Ablauf gegen einen gespielten Server, Anmeldung ohne Passwort im Fehler, Punkte am Zeilenanfang, keine eingeschleusten Befehle oder Kopfzeilen; Betreff und MIME-Teile verlustfrei |
| `push.test.js` | Push auf dem Gerät: iPhone im Safari-Tab, Ein- und Ausschalten, Abmelden |
| `swPush.test.js` | der Service Worker zeigt Mitteilungen an und führt beim Tippen an die richtige Stelle |
| `swBilder.test.js` | der Service Worker holt Bilder mit CORS (echte Größe statt rund 7 MB je Bild) und zeigt sie auch, wenn das Speichern scheitert |
| `suche.test.js` | die Suche findet ohne Umlaute und Akzente („zauberflote“, „Haensel“, „zurich“); „heute“ ist der Tag in Ortszeit |
| `standort.test.js` | Standortabfrage: eine Freigabe im Browser zählt mehr als eine gemerkte frühere Ablehnung; „Standort verwenden“ fragt immer; der Grund eines Fehlschlags samt Hinweis |
| `naehe.test.js` | „In der Nähe“: jeder Abend einzeln nach Datum und Beginn, nur im Umkreis und Zeitraum, nur Werke der Wunschliste; Zoomen rastet auf die Stufen des Umkreises, ganz heraus heißt alle Häuser |
| `landkarte.test.js` | die Ländergrenzen unter der Karte (Natural Earth): Deutschland, Österreich, Schweiz, Liechtenstein als Kern, jedes Haus darin oder dicht an der Grenze, die Datei bleibt klein |
| `installHinweis.test.js` | wann der Hinweis aufs Installieren steht und wann die Frage nach Mitteilungen kommt |
| `kalender.test.js` | Kalenderdatei zu einem Termin: Zeitzone, Ende nach Mitternacht, ganztägig ohne Uhrzeit, Maskierung und Faltung; wohin sie auf iPhone und iPad geht (Safari-Tab: eigenes Fenster, installierte App: echtes Safari) |
| `neuigkeiten.test.js` | wann „Neu in OpernLog“ fällig ist: Konten von vorher, einmal je Gerät, ohne Speicher lieber nicht |
| `spielplanTermine.test.js` | Termine aus Spielplantexten: Schreibweisen, Jahr aus dem Zusammenhang, Kalender über mehrere Zeilen, Uhrzeit, Monatsnavigation, „Heute“ und „Morgen“ statt eines Datums, Monatskopf mit zweistelligem Jahr; was kein Termin ist (Uraufführung, Spanne, Matinee, Vorverkauf, Gastspiel, ein Jahr mitten im Absatz) |
| `abendListe.test.js` | Listen von Abenden: Eintrag als Werk, Haus und Datum; eigene geloggte und vorgemerkte Abende ohne Doppel; Regie vom eigenen Eintrag, sonst vom Haus; Suche Wort für Wort über Werk, Haus, Stadt, Regie, Dirigat, Besetzung und Datum; Anzeige für andere mit gesehen, kommend, vorbei; Vorschau aller Listenarten |
| `bildZoom.test.js` | Zoomen in eine Momentaufnahme: Faktor zwischen 1 und 4, die Stelle unter den Fingern bleibt dort, nie aus dem Bild geschoben, Mausrad und Trackpad gleich stark |
| `listenKalender.test.js` | Alle kommenden Abende einer Liste in einer Kalenderdatei: nur kommende, Uhrzeit aus Spielplan oder Vormerken, eine Zeitzone je Ort, dieselben UIDs und Einträge wie die einzelnen Dateien, Dateiname nach der Liste |
| `spielplanAbfrage.test.js` | welche Häuser ein Werk demnächst spielen, nach Nähe oder Datum; was an einem Haus an einem Tag lief und an welchen Tagen ein Werk dort schon lief (Vorschläge beim Loggen); Übernahme eines Laufs ohne Daten, die zur Seite gehören statt zum Stück |
| `spielplanLesequalitaet.test.js` | der Monatslauf meldet nichts Falsches: welche Seiten als gesperrt gelten, wann ein Haus lückenhaft gelesen ist und dass dort nichts wegfällt; zweiter Versuch; die Seiten, auf die die App verlinkt, liest der Lauf immer mit; eine Uhrzeit behält ihr Ende |

**`checks/`** – nicht die Logik, sondern der Zustand des Projekts. Diese
Prüfungen fangen die Art Fehler, die sich in keinem Modul zeigt.

| Datei | prüft |
| --- | --- |
| `appShell.test.js` | jede Datei unter `src/` steht in der Liste im Service Worker |
| `css.test.js` | kein `var(--x)` auf eine nirgends definierte Eigenschaft |
| `katalog.test.js` | eindeutige Ids, brauchbare Koordinaten, Bilder von bekannten Hosts |
| `rls.test.js` | nur die bewusst öffentlichen Tabellen sind für jeden lesbar |
| `visitsPruefungen.test.js` | Datenbank und App prüfen Werk- und Hauskennungen gleich |
| `push.test.js` | Datenbank und Edge Function erlauben dieselben Push-Dienste; jeder Anlass hat einen Auslöser |
| `mail.test.js` | Mail bei Freundschaftsanfragen: Vorlage in der Funktion = Werkzeug, Auslöser nur für neue offene Anfragen, abschaltbar, höchstens eine in sieben Tagen; Adresse nur für die Funktion; Gmail auf Port 465 |
| `spielplan.test.js` | die erzeugte Spielplandatei passt zum Katalog: Werke, Häuser, Daten, Links |
| `kalenderDateien.test.js` | unter `kalender/` liegt zu jedem Termin im Spielplan genau eine Kalenderdatei, mit dem Inhalt, den die App selbst erzeugen würde; auch für Werke, die nur in der Datenbank stehen |
| `mailvorlagen.test.js` | die drei Mailvorlagen unter `supabase/templates/` entsprechen dem Werkzeug `mailvorlagen.mjs`; Knopf mit Bestätigungslink, nur Variablen, die Supabase kennt, Bilder und Schriften nur von der eigenen Seite und dort vorhanden, klein genug für Gmail; die Animation im eigenen `<style>`-Block, nur ohne „Bewegung reduzieren“, Füllmodus `backwards`, unsichtbar nur in den `@keyframes` |
| `versionPruefen.test.js` | der Versions-Wächter, der nur auf `main` läuft: hält an, wenn ausgelieferte Dateien sich ändern und die Version weder steigt noch so neu ist wie der Commit; lässt durch, was am Vortag erhöht und erst heute gemergt wurde |
| `spielplanDaten.test.js` | `daten/spielplan.json` passt zum Spielplan; die Datenbank holt genau diese Datei, jeden Morgen erst holen, dann abgleichen; der erste Abgleich meldet nichts, eine kaputte Datei ändert nichts |

**`browser/`** – die Stellen, an denen ein Fehler erst im Zusammenspiel
auftaucht: im Layout, im Verlauf, ohne Netz. Sie starten einen Dateiserver für
das Projektverzeichnis; es geht nichts ins Netz und nichts in die echte
Datenbank.

| Datei | prüft |
| --- | --- |
| `oberflaeche.test.js` | Profilkacheln, Listenfenster, Navigation |
| `scrollposition.test.js` | zurück zu einer Liste landet an derselben Stelle |
| `offline.test.js` | im Flugmodus kommt die App hoch und zeigt lokale Daten |
| `tagebuchSortierung.test.js` | nach Bewertung sortiert stehen Noten über den Blöcken, keine Monate |
| `besetzung.test.js` | lange Besetzung eingeklappt, Aufklappen springt nicht zum Besuch |
| `personBild.test.js` | rundes Bild unter den Abenden einer Person mit Link zu Wikipedia und Bildnachweis; ein Namensvetter mit anderem Beruf ergibt keins, auch nicht über die englische Wikipedia; das Ergebnis merkt sich das Gerät. Wikipedia ist in allen Browser-Tests gesperrt, wo nicht nachgestellt |
| `folgen.test.js` | Personen folgen: Knopf auf der Personenseite, „Du folgst“ unter Personen, Entfolgen; auf der Startseite eine Zeile nur bei einem Haus in der Nähe oder mit zwei Besuchen, mit rundem Bild von Wikipedia, sonst Initialen; ohne gefolgte Personen keine Termine laden; ohne Konto erst anmelden |
| `anmeldung.test.js` | Anmelden und Registrieren ohne Passwort: Code anfordern und einlösen, falscher Code, Einfügen löst ein, „Neuen Code senden“ erst nach einer Minute, das Feld übersteht ein Neuladen; ohne Konto führt „Jetzt registrieren“ mit der Adresse zum Registrieren; Google bleibt |
| `passkeys.test.js` | Anmeldeknopf, Verwaltung im Profil, Freischaltung in der echten Bibliothek |
| `mailFehler.test.js` | scheitert der Mailversand (Postausgang, Stundenlimit), stehen beim Anmelden und in der Registrierung deutsche Sätze |
| `fremdeDaten.test.js` | fremde Namen, Werke und Noten richten nichts an; Abmelden gilt nur für dieses Gerät |
| `mitteilungen.test.js` | Mitteilungen im Bearbeiten-Fenster und die Frage beim ersten Start neuer Konten |
| `mailEinstellungen.test.js` | „E-Mails“ im Bearbeiten-Fenster: ohne Einstellung an, Aus- und Einschalten wird gespeichert, auch ohne Push im Browser; Fehler beim Speichern lässt den Stand stehen |
| `monatsmail.test.js` | Monatsmail: Schalter unter Einstellungen (aus, bis man ihn einschaltet; Stand nennt das Stammhaus), Stammhaus und Lieblingskomponist in „Profil bearbeiten“ (leer heißt automatisch), Abbestellen per Link ohne Anmeldung mit Rückgängig und ohne zweites Abbestellen beim Neuaufbau, einmalige Frage nach dem Folgen |
| `installHinweis.test.js` | der Hinweis in der Leiste bleibt oben und verdeckt weder Inhalt noch Menü noch Fenster |
| `zurueckGeste.test.js` | Zurück schließt das oberste Fenster; kein toter Schritt, kein Zurückwerfen nach einem Seitenwechsel |
| `wunschlisteSpielplan.test.js` | „Läuft demnächst“ auf der Wunschliste: nur Kommendes, Links aufs Haus, nichts als HTML, Ordnung nach dem Standort |
| `neuigkeit.test.js` | „Neu in OpernLog“: einmal je Gerät für Konten von vorher, gesehen erst nach dem Schließen, nie für neue Konten |
| `kalender.test.js` | „In den Kalender“: Knopf neben dem Haus, Wahl des Abends, heruntergeladene Datei; auf dem iPhone ein eigenes Fenster mit der Datei vom Server statt Download, und die liegt dort wirklich; in der installierten App kein Fenster |
| `logVorschlag.test.js` | Vorschläge aus dem Spielplan beim Loggen: Haus und Tag ergeben das Werk, Haus und Werk die Tage; nur auf Klick, ein Datum von Hand oder aus einem vorgemerkten Abend bleibt stehen, die Vorauswahl nach dem Standort bringt den Vorschlag mit |
| `mitwirkendeVorschlag.test.js` | Mitwirkende anderer Besucher desselben Abends beim Loggen: nur bei gleichem Haus, Werk und Tag, sichtbar auch bei zugeklapptem Block, erst der Klick trägt ein, Eigenes verschwindet aus dem Vorschlag, die eigenen Abende zählen nicht, kein Nutzername |
| `mailAnimation.test.js` | die Mailvorlagen nach dem Auftritt genau wie ohne Animation; mit „Bewegung reduzieren“ keine Animation |
| `werkTermine.test.js` | „Aktuelle Termine“ auf der Werkseite: erst auf Klick, nur wo es Termine gibt, nach dem Standort geordnet |
| `durchsicht.test.js` | Funde der Durchsicht vom 23.09.2026: gestaltete Anmeldefelder, kein Tagebuch-Versprechen ohne Konto, Suche ohne Umlaute, Datum kurz nach Mitternacht, angefangener Text und offene Termine überleben die Rückkehr in die App; abgemeldet keine Wunschliste, keine Markierung, keine Liste |
| `offlineLoggen.test.js` | Loggen ohne Netz: das Formular ist da, der Besuch wartet auf dem Gerät und geht mit derselben Kennung hoch, sobald Netz da ist; kein Doppel, wenn ein Versuch doch ankam; Abmelden fragt vorher |
| `abendListen.test.js` | Liste von Abenden anlegen: "Kosky" findet geloggte und vorgemerkte Abende (Regie vom Haus nachgeladen), alle auf einmal hinzufügen, einen wieder herausnehmen; Seite der Liste nach Datum mit Sternen, vorgemerkt, Regie und Dirigat; ergänzen und streichen; fremde Liste ohne Bearbeiten; alle kommenden Abende als eine Kalenderdatei, auf dem iPhone vom Server, auch abgemeldet |
| `listeTeilen.test.js` | Teilen-Knopf einer Liste: Teilen-Menü bekommt Name und `opernlog.de/liste/<id>`, ohne Menü landet der Link in der Zwischenablage; private und nur im Gerät gespeicherte Listen ohne Knopf |
| `listen.test.js` | Häuser-Listen mit Stadt, Land, Gründung und Bild; Like auf Listen samt Rücknahme bei Fehler; ein gespeicherter Besuch gilt als gespeichert, auch wenn das Austragen von der Wunschliste scheitert; unbekannte Oper und unbekanntes Haus führen zurück |
| `naehe.test.js` | „In der Nähe“: Umkreis und Zeitraum, ohne Standort alle Häuser, Wunschliste mit Stern, Kalender für genau den Abend, Eintrag in der Navigation; Karte mit Umkreis, ein Tipp auf ein Haus schränkt die Liste ein; Umkreis frei per Schieber, mit zwei Fingern und per Trackpad; Ländergrenzen, Punktgröße nach Abenden, Städtenamen |

`umgebung.js` startet Server und Browser. `ersetzeSupabase(page)` liefert statt
der Bibliothek den Ersatz aus `supabaseStub.js` aus – **eine** Stelle dafür,
weil ihre Adresse sich schon einmal geändert hat und die Tests, die noch auf
die alte zeigten, still die echte Bibliothek luden.

Die Offline-Tests nehmen ausdrücklich die echte Bibliothek: dass sie fehlte,
war ja der Fehler. Sie öffnen die App einmal online, warten den Service Worker
ab, schalten dann das Netz ab und laden neu – alles muss aus dem Cache kommen.

## Playwright

Fehlt Playwright, überspringen sich die Browser-Tests, statt fehlzuschlagen.

```sh
cd tests/browser && npm install && npx playwright install chromium
```

Die `package.json` liegt absichtlich in `tests/browser/` und nicht im
Wurzelverzeichnis: eine `package.json` neben der `index.html` würde Vercel
dazu bringen, das Projekt als Node-Anwendung zu behandeln statt als statische
Seite auszuliefern.

## Wenn ein Test fehlschlägt

Erst prüfen, ob der Test recht hat. Beim Schreiben dieser Sammlung war in
mehreren Fällen der Test falsch und nicht der Code – ein Filter, der die
Überlagerung des Listenfensters für die Kopfzeile hielt; eine Liste, die kurz
genug war, dass der geprüfte Fehler gar nicht auftreten konnte. Ein Test, der
grün ist, weil er nichts ausübt, ist schlimmer als keiner.

Deshalb: nach jeder Änderung an einem Test einmal die Gegenprobe machen –
Fehler absichtlich wieder einbauen, Test muss rot werden, Fehler zurücknehmen.

Auf GitHub steht jeder gescheiterte Test zusätzlich als Anmerkung am Lauf,
mit Datei, Zeile und Fehlermeldung (`tests/werkzeug/github-anmerkungen.mjs`).
Die Anmerkungen sind ohne Anmeldung lesbar, das Protokoll nicht:

```
curl -s https://api.github.com/repos/xx-anonym/opernlog/check-runs/<job-id>/annotations
```
