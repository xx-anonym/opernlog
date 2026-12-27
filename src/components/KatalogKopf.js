// Der Kopf der beiden Katalogseiten, Opernwerke und Opernhäuser (seit
// 27.12.2026).
//
// Am Handy standen dort Knopf, Suche, bis zu 18 Chips und drei Auswahlfelder
// untereinander: der ganze erste Bildschirm, ohne ein einziges Werk. Jetzt
// steht neben der Suche ein Knopf "Filter", der den Rest aufklappt. Am
// Rechner ist Platz; dort bleibt alles offen (style.css, .filter-falte).
// Der Knopf zum Vorschlagen rückt am Handy ans Ende der Liste: gebraucht
// wird er, wenn die Suche nichts fand, und dann steht er gleich darunter.

import { sitzungsMenge } from '../utils.js';
import { alsSuchfeld } from '../formular.js';

// Aufgeklappte Filter bleiben beim Blick auf ein Werk und Zurück offen.
const offen = sitzungsMenge('opernlog:filterOffen');

/** HTML neben dem Suchfeld: der Knopf und darunter die Zahl der Treffer. */
export const filterKnopf = (id) => `
        <button type="button" class="btn btn--outline filter-knopf" id="${id}Knopf" aria-expanded="false" aria-controls="${id}">Filter<span class="filter-knopf__zahl" hidden></span></button>`;

/** "1 Treffer", "7 Treffer" – leer, solange nichts eingegrenzt ist. */
export const trefferText = (n, eingegrenzt) => (eingegrenzt ? `${n || 'Keine'} Treffer` : '');

/**
 * @param {object} o
 * @param {HTMLElement} o.page
 * @param {string} o.id              Kennung des Bereichs mit den Filtern
 * @param {HTMLInputElement} o.suche
 * @param {HTMLElement} o.vorschlag  die Zeile mit dem Knopf zum Vorschlagen
 * @param {HTMLElement} o.liste
 * @returns {{ stand: (o: {filter: number, treffer: number, suche: string}) => void, vorschlagNachOben: () => void }}
 */
export function katalogKopf({ page, id, suche, vorschlag, liste }) {
    const knopf = page.querySelector(`#${id}Knopf`);
    const falte = page.querySelector(`#${id}`);
    const zahl = knopf.querySelector('.filter-knopf__zahl');
    const treffer = page.querySelector('.treffer-zahl');
    const kopf = vorschlag.parentElement;

    const klappen = (auf) => {
        knopf.setAttribute('aria-expanded', String(auf));
        falte.classList.toggle('filter-falte--offen', auf);
        if (auf) offen.add(id); else offen.delete(id);
    };
    klappen(offen.has(id));
    knopf.addEventListener('click', () => klappen(knopf.getAttribute('aria-expanded') !== 'true'));

    alsSuchfeld(suche);

    if (globalThis.matchMedia?.('(max-width: 768px)').matches) liste.after(vorschlag);

    return {
        stand({ filter, treffer: n, suche: text }) {
            zahl.textContent = filter || '';
            zahl.hidden = !filter;
            knopf.setAttribute('aria-label', filter ? `Filter, ${filter} aktiv` : 'Filter');
            treffer.textContent = trefferText(n, !!(filter || text.trim()));
            // Beim Suchen zählt die Liste; was am Handy darüber steht
            // ("Was dir noch fehlt", die Karte), wäre nur im Weg.
            page.classList.toggle('page--sucht', !!text.trim());
        },
        vorschlagNachOben: () => kopf.append(vorschlag),
    };
}
