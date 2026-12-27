// Kleine Helfer für Eingabefelder (seit 27.12.2026, nach einem Rundgang am
// iPhone). Eine eigene Datei, weil nur nachgeladene Seiten sie brauchen: ein
// neuer Export in utils.js fehlte einer App, die beim Update noch offen ist.

/**
 * Macht aus einem Textfeld ein Suchfeld für Namen: ohne Autokorrektur (sie
 * machte aus "Tos" beim Leerzeichen "Tod", und der Vorschlag Tosca war weg),
 * ohne rote Kringel und mit "Suchen" auf der Taste unten rechts. Die Taste
 * schließt die Tastatur – gesucht wird ohnehin bei jedem Buchstaben, und
 * darunter lagen die Treffer.
 *
 * @param {HTMLInputElement|HTMLTextAreaElement} feld
 * @param {object} [o]
 * @param {boolean} [o.taste]    die Eingabetaste schließt die Tastatur
 * @param {() => void} [o.beiEingabe]  was sie vorher noch tut
 */
export function alsSuchfeld(feld, { taste = true, beiEingabe = null } = {}) {
    feld.setAttribute('autocomplete', 'off');
    feld.setAttribute('autocorrect', 'off');
    feld.setAttribute('spellcheck', 'false');
    if (!taste) return;
    feld.setAttribute('enterkeyhint', 'search');
    feld.addEventListener('keydown', (e) => {
        // Nicht mitten in einer Zeichenauswahl (siehe ReviewCard.js).
        if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        beiEingabe?.();
        feld.blur();
    });
}

/**
 * Zeigt unter einer Gruppe von Feldern, was fehlt, und nimmt den Satz wieder
 * weg. Der Satz hängt über aria-describedby am Feld, solange er da ist; wer
 * vorlesen lässt, hört ihn, sobald das Feld den Fokus bekommt.
 *
 * @param {HTMLElement} ziel   das Feld oder die Gruppe, die den Fokus bekommt
 * @param {string} text        leer: der Fehler ist behoben
 */
export function feldFehler(ziel, text) {
    const gruppe = ziel.closest('.form-group');
    const id = `${ziel.id}Fehler`;
    let satz = gruppe.querySelector('.feld-fehler');
    gruppe.classList.toggle('form-group--fehler', !!text);
    if (!text) {
        satz?.remove();
        ziel.removeAttribute('aria-invalid');
        ziel.removeAttribute('aria-describedby');
        return;
    }
    if (!satz) {
        satz = document.createElement('p');
        satz.className = 'feld-fehler';
        satz.id = id;
        gruppe.append(satz);
    }
    satz.textContent = text;
    ziel.setAttribute('aria-invalid', 'true');
    ziel.setAttribute('aria-describedby', id);
}

/** Holt das erste Feld mit Fehler in die Mitte des Bildes und setzt den Fokus darauf. */
export function zumFehler(ziel, umgebung = globalThis) {
    const ruhig = umgebung.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    ziel.focus({ preventScroll: true });
    ziel.closest('.form-group').scrollIntoView({ block: 'center', behavior: ruhig ? 'instant' : 'smooth' });
}
