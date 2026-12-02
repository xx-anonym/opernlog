// Besucherzählung mit Vercel Web Analytics (seit 2.12.2026).
//
// Jonas wollte wissen, woher neue Nutzer kommen (Google, ein Newsletter,
// ein Link irgendwo). Vercel zählt ohne Cookies und ohne Wiedererkennung
// über Tage hinweg: Seite, Herkunftsseite, Land, Gerät und Browser.
//
// Nur auf opernlog.de und nie in automatisierten Browsern (Tests). Vor dem
// Senden bleibt von der Adresse nur der Pfad: Hinter # stehen in der App
// Einladungscodes, Profile und Abende, in der Abfrage Anmeldecodes – nichts
// davon geht an Vercel. utm_-Angaben bleiben, damit Links aus Mails und
// Newslettern erkennbar sind.
(function () {
    if (location.hostname !== 'opernlog.de' || navigator.webdriver) return;

    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va('beforeSend', function (ereignis) {
        try {
            var url = new URL(ereignis.url);
            var behalten = new URLSearchParams();
            url.searchParams.forEach(function (wert, name) { if (/^utm_/.test(name)) behalten.set(name, wert); });
            var abfrage = behalten.toString();
            ereignis.url = url.origin + url.pathname + (abfrage ? '?' + abfrage : '');
            return ereignis;
        } catch (e) {
            return null;
        }
    });

    var skript = document.createElement('script');
    skript.defer = true;
    skript.src = '/_vercel/insights/script.js';
    document.head.appendChild(skript);
})();
