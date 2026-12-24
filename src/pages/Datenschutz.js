// Datenschutzerklärung (#/datenschutz).
//
// Bewusst unauffällig verlinkt (Jonas, 27.09.2026): ein kleiner Link unter
// der Anmeldung und einer unter "Konto löschen" – nicht in der Navigation.
// Erreichbar auch ohne Anmeldung, denn gelesen werden soll sie vor dem
// Registrieren.
//
// Der Inhalt beschreibt, was die App tatsächlich tut. Ändert sich daran etwas
// – ein neuer Dienst, eine neue Tabelle, die jemand anderes lesen darf –,
// gehört es hier nachgetragen, samt neuem Stand.
//
// Ohne Namen des Betreibers (sein Wunsch); erreichbar ist er über KONTAKT.
// Seit 17.11.2026 die Adresse der eigenen Domain statt einer privaten.

import { escapeHTML } from '../utils.js';
import { SUPPORT_ADRESSE } from '../config.js';
import { zurueckLink } from '../components/ZurueckLink.js';

export const KONTAKT = SUPPORT_ADRESSE;
export const STAND = '24. Dezember 2026';

export function DatenschutzPage() {
    const page = document.createElement('div');
    page.className = 'page rechtstext fade-in';
    const mail = escapeHTML(KONTAKT);
    page.innerHTML = `
      ${zurueckLink('#/profile/user-me')}
      <h1>Datenschutz</h1>
      <p class="rechtstext__stand">Stand: ${STAND}</p>

      <p>OpernLog ist ein privates, nicht kommerzielles Projekt. Es gibt keine Werbung, kein Tracking
      und keine Cookies zur Analyse. Gespeichert wird nur, was die App zum Funktionieren braucht.</p>

      <h2>Verantwortlich</h2>
      <p>Der Betreiber von OpernLog, erreichbar unter <a href="mailto:${mail}">${mail}</a>.</p>

      <h2>Was gespeichert wird</h2>
      <p>Mit einem Konto:</p>
      <ul>
        <li><strong>Konto:</strong> deine E-Mail-Adresse. Ein Passwort gibt es nicht: zum Anmelden schickt
          OpernLog einen Einmalcode an diese Adresse. Wer sich vor dem 10. November 2026 mit Passwort
          registriert hat: dessen verschlüsselter Hash ist noch gespeichert, wird aber nicht mehr benutzt.
          Wer sich mit Google anmeldet, dazu die Angaben, die Google dabei übermittelt. Angelegte Passkeys
          (öffentlicher Schlüssel, Name des Passwortmanagers, Datum der Nutzung).</li>
        <li><strong>Profil:</strong> Benutzername, Kürzel, Profilbild-Symbol, Beschreibung, wenn du sie
          wählst Stammhaus und Lieblingskomponist, und wer dir Freundschaftsanfragen schicken darf.</li>
        <li><strong>Inhalte:</strong> deine Abende (Werk, Haus, Datum, Bewertung, Review, Dirigent, Regie,
          Besetzung), Fotos zu deinen Abenden, vorgemerkte Abende, Personen, denen du folgst, Listen und Wunschliste, Markierungen
          „schon gesehen“, Kommentare, Likes, Freundschaften und Anfragen, Einladungslinks und Vorschläge für
          den Katalog. Fotos verkleinert die App vor dem Hochladen und entfernt dabei Aufnahmeort, Uhrzeit
          und andere Angaben der Kamera.</li>
        <li><strong>Mitteilungen:</strong> wenn du sie einschaltest, die Push-Adresse deines Geräts und wann
          welche Mitteilung verschickt wurde.</li>
        <li><strong>E-Mails:</strong> ob du Mails von OpernLog bekommen möchtest (Freundschaftsanfragen,
          Saisonrückblick, Monatsmail), eine zufällige Kennung für den Abbestell-Link der Monatsmail und
          wann eine Mail verschickt wurde.</li>
      </ul>
      <p>Rechtsgrundlage ist die Nutzung der App, um die du bittest (Art. 6 Abs. 1 lit. b DSGVO);
      Mitteilungen und Standort nur mit deiner Erlaubnis (lit. a).</p>

      <h2>E-Mails</h2>
      <p>OpernLog schickt dir Mails zur Anmeldung (den Einmalcode, mit dem du dich anmeldest oder registrierst) und, solange
      du es nicht abschaltest, eine Mail, wenn dir jemand eine Freundschaftsanfrage schickt. Ist dein Konto
      eine Woche nach der Registrierung noch leer, kommt einmal eine Erinnerung, danach nie wieder. Und am
      31. Juli, wenn dein Saisonrückblick fertig ist, eine Mail mit den Zahlen deiner Spielzeit.
      Abschalten kannst du das jederzeit unter <em>Einstellungen</em> → <em>E-Mails</em>.</p>
      <p>Am Monatsanfang kommt die <strong>Monatsmail</strong>, solange du sie nicht abbestellst: wann Personen,
      denen du folgst, in deiner Nähe auftreten, und was an deinem Stammhaus läuft. Dafür verwendet OpernLog
      dein Stammhaus (oder das Haus, in dem du am häufigsten warst), die Häuser deiner Abende, wem du folgst
      und welche Werke du schon gesehen hast – deinen Standort nicht. Die Termine stammen aus den
      Spielplänen und Besetzungen, die OpernLog ohnehin anzeigt. Steht für dich nichts darin, kommt keine
      Mail. Abbestellen geht mit einem Klick über den Link in jeder Monatsmail, ohne Anmeldung, oder unter
      <em>Einstellungen</em> → <em>E-Mails</em>. Werbung verschickt OpernLog nicht.</p>

      <h2>Wer was sehen kann</h2>
      <p>OpernLog ist ein offenes Tagebuch: dein Profil, deine Abende mit Bewertungen und Reviews,
      Markierungen „schon gesehen“, Kommentare, Likes, Freundschaften und öffentliche Listen kann jeder
      sehen, auch ohne Konto. Nimmst du Abende in eine Liste auf, stehen dort Werk, Haus und Datum – auch
      bei Abenden, die du erst vorgemerkt hast. Teilst du einen Abend, eine Liste oder deinen Saisonrückblick als Link, zeigt die
      Seite dahinter genau das – ohne Fotos, und Suchmaschinen nehmen sie nicht auf.
      Loggt jemand denselben Abend wie du (gleiches Haus, Werk und Datum), schlägt das Formular ihm
      die Mitwirkenden vor, die du eingetragen hast – Dirigent, Regie, Besetzung –, ohne deinen Namen.
      Fotos, die du für Freunde freigibst, sehen nur deine Freunde – wer dir folgt und dem du folgst –,
      niemand sonst. Alle anderen Fotos sind privat.
      Nicht öffentlich sind deine E-Mail-Adresse, vorgemerkte Abende (außer denen, die du selbst in eine
      Liste aufnimmst), wem du folgst, private Listen,
      Einladungslinks, Vorschläge und Mitteilungseinstellungen.
      Bei einem Problem mit deinem Konto kann ein Administrator OpernLog vorübergehend so ansehen, wie du es siehst,
      um den Fehler nachzuvollziehen – nur lesend und ohne deine E-Mail-Adresse.
      Jede solche Ansicht wird mit Zeitpunkt protokolliert.</p>

      <h2>Auf deinem Gerät</h2>
      <p>Die App legt deine Anmeldung und eine Kopie deiner Daten im Speicher des Browsers ab, damit sie
      schnell startet und auch ohne Netz funktioniert, dazu die zuletzt geladenen Abende deiner Freunde
      für die Startseite und Abende, die du zu loggen angefangen, aber nicht gespeichert hast (höchstens
      30 Tage). Das bleibt auf deinem Gerät und verschwindet beim Abmelden.
      Merkst du ohne Konto einen Abend vor oder willst jemandem folgen, steht auch das nur dort, bis du dich
      anmeldest, höchstens sieben Tage.</p>

      <h2>Dienste, die dabei mitarbeiten</h2>
      <ul>
        <li><strong>Vercel</strong> (Vercel Inc., USA) liefert die App aus. Dabei fallen technisch notwendige
          Daten wie deine IP-Adresse an, die nur kurz in Protokollen stehen. Außerdem zählt Vercel Web
          Analytics die Besuche, ohne Cookies und ohne dich über Tage hinweg wiederzuerkennen: welche Seite,
          von welcher Seite du kamst, Land, Gerätetyp und Browser. Von der Adresse geht nur der Pfad mit,
          nichts hinter „#“ – also weder Profile noch Abende noch Einladungscodes (Art. 6 Abs. 1 lit. f
          DSGVO: wissen, wie OpernLog gefunden wird).</li>
        <li><strong>Supabase</strong> (Supabase Inc., USA; Server in Irland) speichert Konto und Inhalte,
          übernimmt die Anmeldung und verschickt Mitteilungen.</li>
        <li><strong>GitHub</strong> (GitHub Inc., USA) verwahrt eine wöchentliche Sicherung der Datenbank,
          verschlüsselt – lesen kann sie nur der Betreiber.</li>
        <li><strong>Wikimedia Commons</strong> (Wikimedia Foundation, USA): Bilder von Werken, Häusern und
          Komponisten lädt dein Browser direkt von dort, bei neuen Bildern auch ihren
          <a href="#/bildnachweise">Bildnachweis</a>; Wikimedia sieht dabei deine IP-Adresse.</li>
        <li><strong>Wikipedia</strong> (Wikimedia Foundation, USA): Auf der Seite einer Person (Sängerin,
          Dirigent, Regie) und auf der Startseite bei Personen, denen du folgst, schlägt die App deren
          Namen bei Wikipedia nach, um ein Bild zu zeigen. Wikipedia
          sieht dabei den Namen und deine IP-Adresse.</li>
        <li><strong>Resend</strong> (USA; Versand aus Irland) verschickt die Mails von OpernLog und sieht
          dabei deine E-Mail-Adresse und den Inhalt der Mail.</li>
        <li><strong>Google</strong>, wenn du dich mit Google anmeldest. Für den Google-Knopf lädt dein Browser
          auf der Anmeldeseite ein Skript von accounts.google.com; Google sieht dabei deine IP-Adresse.</li>
        <li><strong>Push-Dienste</strong> von Apple, Google oder Mozilla (je nach Browser) stellen
          Mitteilungen zu, wenn du sie eingeschaltet hast.</li>
        <li><strong>Standort:</strong> Den Standort deines Geräts nutzt die App nur mit deiner Erlaubnis
          und nur auf dem Gerät, um nahe Häuser zu zeigen. Ohne Erlaubnis und ohne Einträge im Tagebuch
          fragt „Besuch loggen“ einmal ipwho.is oder geojs.io nach der ungefähren Lage deiner IP-Adresse,
          um das nächste Haus vorzuschlagen.</li>
      </ul>
      <p>Übermittlungen in die USA stützen sich auf das EU-US Data Privacy Framework bzw.
      EU-Standardvertragsklauseln. Links zu Opernhäusern öffnen deren Seiten erst, wenn du sie antippst.</p>

      <h2>Fehlerprotokoll</h2>
      <p>Stürzt die App ab, speichert sie Fehlermeldung, Seite, App-Version, Browserkennung und ob jemand
      angemeldet war – ohne Bezug zu deinem Konto –, um den Fehler zu finden (Art. 6 Abs. 1 lit. f DSGVO).</p>

      <h2>Wie lange</h2>
      <p>Bis du dein Konto löschst; dann verschwindet alles, was dazu gehört, auch Kommentare und Likes an
      deinen Abenden. Registrierungen, die nie bestätigt wurden, werden nach 30 Tagen gelöscht. In den
      Sicherungen steht Gelöschtes noch bis zu 60 Tage.</p>

      <h2>Deine Rechte</h2>
      <p>Du kannst Auskunft, Berichtigung, Löschung, Einschränkung und Datenübertragbarkeit verlangen und der
      Verarbeitung widersprechen (Art. 15–21 DSGVO). Vieles geht direkt in der App: Einträge bearbeiten und
      löschen, unter <em>Einstellungen</em> <em>Meine Daten herunterladen</em> und <em>Konto löschen</em>.
      Für alles andere genügt eine E-Mail. Außerdem kannst du dich bei einer
      Datenschutz-Aufsichtsbehörde beschweren.</p>
    `;
    return page;
}
