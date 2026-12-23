// Die öffentlichen Seiten (/haus/, /oper/, /stadt/ …): der Weg in die App für
// Leute ohne Konto. Was es dort zu sehen gibt, steht schon im HTML
// (tests/werkzeug/seiten-erzeugen.mjs); ohne dieses Skript gehen alle Knöpfe
// trotzdem.
(function () {
  // "Operntagebuch starten" und "Kostenlos starten" öffnen die Anmeldung gleich
  // beim Registrieren – wie auf der Werbeseite (src/components/Landing.js).
  document.querySelectorAll('[data-registrieren]').forEach(function (a) {
    a.addEventListener('click', function () {
      try { sessionStorage.setItem('opernlog:authTab', 'register'); } catch (e) { /* dann eben Anmelden */ }
    });
  });

  // In der Leiste steht "Kostenlos starten" erst, wenn der große Knopf im
  // Kasten nicht mehr zu sehen ist.
  var kopf = document.querySelector('.kopf--oben');
  var knopf = document.querySelector('.einstieg .knopf');
  if (!kopf || !knopf || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (eintraege) {
    kopf.classList.toggle('kopf--oben', eintraege[eintraege.length - 1].isIntersecting);
  }, { rootMargin: '-' + kopf.offsetHeight + 'px 0px 0px 0px' }).observe(knopf);
})();
