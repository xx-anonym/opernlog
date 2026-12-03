// Die Leiste ganz oben, solange ein Admin die App aus Sicht eines Nutzers
// sieht (src/simulation.js). Sie sagt, wessen Sicht das ist, und beendet sie.
// main.js setzt sie vor die Navigation; die Seite wird beim Beenden neu
// geladen, deshalb muss hier nichts wieder abgebaut werden.

import { escapeHTML } from '../utils.js';
import { simulationVergessen, neuAufbauen } from '../simulation.js';
import * as sb from '../store/supabase.js';

/** @param {{id: string, name: string}} ziel */
export function simulationsLeiste(ziel) {
    document.documentElement.classList.add('in-simulation');
    const leiste = document.createElement('div');
    leiste.className = 'simulations-leiste';
    leiste.setAttribute('role', 'status');
    leiste.innerHTML = `
      <span class="simulations-leiste__text">Simulation: <strong>${escapeHTML(ziel.name || 'Nutzer')}</strong> · nur lesen</span>
      <button type="button" class="simulations-leiste__knopf">Beenden</button>`;
    const knopf = leiste.querySelector('button');
    knopf.addEventListener('click', async () => {
        knopf.disabled = true;
        knopf.textContent = '…';
        await sb.simulationBeendenCloud(ziel.id);
        simulationVergessen();
        neuAufbauen(`#/profile/${encodeURIComponent(ziel.id)}`);
    });
    return leiste;
}
