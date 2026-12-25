// Star Rating Component
import { tippen } from '../haptik.js';
import { kommazahl } from '../utils.js';

// Ein halber Stern: der leere Umriss, darüber die linke Hälfte gefüllt.
// Vorher war es ein ganzer Stern mit weniger Deckkraft – von einem vollen
// kaum zu unterscheiden (Jonas, 3.10.2026).
export const HALBER_STERN = '<span class="star__leer">☆</span><span class="star__halb" aria-hidden="true">★</span>';

const INHALT = { full: '★', half: HALBER_STERN, empty: '☆' };

// So weit (in Pixeln) muss der Finger seitwärts, damit es Ziehen ist und kein Tippen.
const ZIEHEN_AB = 5;

/**
 * Welche Bewertung beim Ziehen an der Stelle x liegt: linke Hälfte eines
 * Sterns ein halber, rechte ein ganzer – wie beim Tippen. Links vom ersten
 * Stern bleibt es bei einem halben (ohne Bewertung lässt sich kein Abend
 * speichern), rechts vom letzten bei allen.
 * @param {number} x
 * @param {{links: number, breite: number}[]} raender  je Stern, von links nach rechts
 */
export function sterneBei(x, raender) {
    for (const [i, { links, breite }] of raender.entries()) {
        if (x < links + breite / 2) return i + 0.5;
        if (x < links + breite) return i + 1;
    }
    return raender.length;
}

export function StarRating(rating, interactive = false, onChange = null, size = 'md') {
    const container = document.createElement('div');
    container.className = `star-rating star-rating--${size}`;

    const maxStars = 5;
    // Ein Schnitt wird auf halbe Sterne gerundet, wie im Kasten "Bewertungen"
    // (RatingsHistogram.js): 3,75 sind vier Sterne, nicht dreieinhalb. Die Zahl
    // daneben bleibt genau.
    let currentRating = interactive ? rating || 0 : Math.round((Number(rating) || 0) * 2) / 2;

    const sterne = Array.from({ length: maxStars }, () => {
        const star = document.createElement('span');
        star.className = 'star';
        container.appendChild(star);
        return star;
    });
    // Die Zahl steht in beiden Fassungen daneben, der Hinweis nur bei der Eingabe.
    const label = document.createElement('span');
    label.className = 'star-rating__number';
    container.appendChild(label);
    const hint = interactive ? document.createElement('span') : null;

    // Die Sterne bleiben dieselben Elemente, nur ihr Inhalt wechselt: beim
    // Ziehen liegt der Finger auf einem davon, und auf dem iPhone auf der
    // Fläche für die Haptik darin (src/haptik.js). Verschwände sie, bräche
    // die Berührung ab.
    const gezeichnet = [];
    function zeichnen() {
        sterne.forEach((star, n) => {
            const art = currentRating >= n + 1 ? 'full' : currentRating >= n + 0.5 ? 'half' : 'empty';
            if (gezeichnet[n] === art) return;
            star.classList.remove(`star--${gezeichnet[n]}`);
            star.classList.add(`star--${art}`);
            for (const kind of [...star.childNodes]) if (!kind.classList?.contains('haptik-flaeche')) kind.remove();
            star.insertAdjacentHTML('afterbegin', INHALT[art]);
            gezeichnet[n] = art;
        });
        if (!interactive) return;
        label.textContent = currentRating > 0 ? kommazahl(currentRating) : '';
        hint.textContent = currentRating > 0 ? ratingText(currentRating) : 'Tippen oder ziehen';
    }

    if (interactive) {
        container.classList.add('star-rating--eingabe');
        hint.className = 'star-rating__hint';
        container.appendChild(hint);
        eingabe();
    } else if (typeof rating === 'number') {
        label.textContent = kommazahl(rating);
    }
    zeichnen();

    function eingabe() {
        const setzen = (neu) => {
            currentRating = neu;
            tippen();
            if (onChange) onChange(currentRating);
            zeichnen();
        };
        // Volle fünf Sterne: Standing Ovation (src/effekte.js, nur bei Bedarf geladen).
        const feiern = () => {
            if (currentRating === 5) import('../effekte.js').then(m => m.standingOvation(container)).catch(() => {});
        };

        let gezogenUm = -Infinity;
        sterne.forEach((star, n) => {
            star.dataset.haptik = '';
            const wert = (e) => {
                const rect = star.getBoundingClientRect();
                return e.clientX - rect.left < rect.width / 2 ? n + 0.5 : n + 1;
            };
            star.addEventListener('click', (e) => {
                // Endet das Ziehen auf dem Stern, auf dem es begann, kommt noch ein Klick.
                if (performance.now() - gezogenUm < 400) return;
                setzen(wert(e));
                feiern();
            });
            // Mit der Maus: der Stern wächst, und die Zahl zeigt, was ein Klick
            // gäbe. Nicht bei Berührung – dort bliebe der Stern groß.
            const vorschau = (e) => {
                if (e.pointerType === 'touch') return;
                star.style.transform = 'scale(1.2)';
                label.textContent = kommazahl(wert(e));
            };
            star.addEventListener('pointerenter', vorschau);
            star.addEventListener('pointermove', (e) => { if (!raender) vorschau(e); });
            star.addEventListener('pointerleave', () => {
                star.style.transform = '';
                label.textContent = currentRating > 0 ? kommazahl(currentRating) : '';
            });
        });

        // Über die Sterne ziehen, sie füllen sich mit – wie bei Letterboxd
        // (Wunsch eines Nutzers, 25.12.2026). Seitwärts gehört uns, senkrecht
        // scrollt weiter die Seite (touch-action: pan-y in style.css).
        let start = null;     // wo der Finger aufgesetzt hat
        let raender = null;   // die Sterne beim Beginn des Ziehens; gesetzt, solange gezogen wird
        container.addEventListener('pointerdown', (e) => {
            start = e.isPrimary && e.button === 0 && sterne.some(s => s.contains(e.target)) ? e.clientX : null;
        });
        container.addEventListener('pointermove', (e) => {
            if (start === null || !e.isPrimary) return;
            // Die Maus kann außerhalb losgelassen worden sein.
            if (!raender && e.buttons === 0) { start = null; return; }
            if (!raender) {
                if (Math.abs(e.clientX - start) < ZIEHEN_AB) return;
                container.classList.add('star-rating--zieht');
                for (const s of sterne) s.style.transform = '';
                raender = sterne.map((s) => { const r = s.getBoundingClientRect(); return { links: r.left, breite: r.width }; });
                // Auch neben und unter den Sternen weiterziehen können.
                try { container.setPointerCapture(e.pointerId); } catch { /* dann nur auf den Sternen */ }
            }
            const neu = sterneBei(e.clientX, raender);
            if (neu !== currentRating) setzen(neu);
        });
        const loslassen = () => {
            start = null;
            if (!raender) return;
            raender = null;
            gezogenUm = performance.now();
            container.classList.remove('star-rating--zieht');
            // Nach dem Ziehen kommt kein Klick; das Formular merkt sich den
            // Entwurf auf dieses Ereignis hin (LogVisit.js).
            container.dispatchEvent(new Event('change', { bubbles: true }));
            feiern();
        };
        container.addEventListener('pointerup', loslassen);
        container.addEventListener('pointercancel', loslassen);
        // Safari: ist es einmal Ziehen, soll die Seite nicht doch noch scrollen.
        container.addEventListener('touchmove', (e) => { if (raender && e.cancelable) e.preventDefault(); }, { passive: false });
    }

    container.getValue = () => currentRating;
    return container;
}

// Text rating
export function ratingText(rating) {
    if (rating >= 4.5) return 'Meisterwerk';
    if (rating >= 4) return 'Herausragend';
    if (rating >= 3.5) return 'Sehr gut';
    if (rating >= 3) return 'Gut';
    if (rating >= 2.5) return 'Ordentlich';
    if (rating >= 2) return 'Mäßig';
    if (rating >= 1.5) return 'Unterdurchschnittlich';
    if (rating >= 1) return 'Schwach';
    if (rating >= 0.5) return 'Sehr schwach';
    return 'Nicht bewertet';
}
