// Monatsmail abbestellen (#/abbestellen?t=…, seit 4.12.2026).
//
// Der Link steht in jeder Monatsmail. Ein Klick genügt, ohne Anmeldung: die
// Seite bestellt beim Öffnen ab und bietet an, es rückgängig zu machen. Die
// Kennung steht im #-Teil, den kein Server sieht; ein Virenscanner, der
// Links in Mails vorab abruft, bestellt deshalb nichts ab.
//
// Was hier schon erledigt wurde, merkt sich der Tab (sessionStorage): baut
// die App die Seite neu – etwa nach der Anmeldung –, bestellt sie nicht ein
// zweites Mal ab und macht ein "Doch weiter bekommen" nicht wieder zunichte.

import * as sb from '../store/supabase.js';
import { escapeHTML } from '../utils.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MERKEN = 'opernlog:monatsmail-link:';

const STANDARD = {
    perLink: (token, an) => sb.monatsmailPerLink(token, an),
    speicher: () => globalThis.sessionStorage,
};

/**
 * @param {{t?: string}} [params]
 * @param {object} [dienste] für Tests austauschbar
 */
export function AbbestellenPage(params = {}, dienste = {}) {
    const d = { ...STANDARD, ...dienste };
    const page = document.createElement('div');
    page.className = 'page rechtstext abbestellen fade-in';
    page.innerHTML = `
      <h1>Monatsmail</h1>
      <p class="abbestellen__stand" aria-live="polite">Einen Moment …</p>
      <div class="abbestellen__knoepfe"></div>
      <p class="abbestellen__weiter"><a href="#/">Zu OpernLog</a></p>`;
    const stand = page.querySelector('.abbestellen__stand');
    const knoepfe = page.querySelector('.abbestellen__knoepfe');

    const token = String(params.t || '').toLowerCase();
    const merken = (wert) => { try { d.speicher()?.setItem(MERKEN + token, wert); } catch { /* ohne Speicher: dann eben noch einmal */ } };
    const gemerkt = () => { try { return d.speicher()?.getItem(MERKEN + token); } catch { return null; } };

    const knopf = (text, wenn) => {
        knoepfe.innerHTML = `<button type="button" class="btn btn--outline btn--sm">${escapeHTML(text)}</button>`;
        const b = knoepfe.querySelector('button');
        b.addEventListener('click', () => { b.disabled = true; wenn(); });
    };

    function zeige(an) {
        if (an) {
            stand.textContent = 'Wieder eingeschaltet. Die nächste Monatsmail kommt am Monatsanfang.';
            knopf('Doch abbestellen', () => setzen(false));
        } else {
            stand.textContent = 'Abbestellt. Du bekommst keine Monatsmail mehr.';
            knopf('Doch weiter bekommen', () => setzen(true));
        }
    }

    function setzen(an) {
        Promise.resolve().then(() => d.perLink(token, an)).then((gab) => {
            if (!gab) {
                stand.textContent = 'Dieser Link gilt nicht mehr. Die Monatsmail schaltest du in der App unter Profil → Einstellungen → E-Mails.';
                knoepfe.innerHTML = '';
                return;
            }
            merken(an ? 'an' : 'aus');
            zeige(an);
        }).catch((err) => {
            console.error('Monatsmail per Link', err);
            stand.textContent = 'Das hat gerade nicht geklappt. Bitte versuch es gleich noch einmal.';
            knopf('Noch einmal', () => setzen(an));
        });
    }

    if (!UUID.test(token)) {
        stand.textContent = 'Dieser Link ist unvollständig. Die Monatsmail schaltest du in der App unter Profil → Einstellungen → E-Mails.';
    } else if (gemerkt()) {
        zeige(gemerkt() === 'an');
    } else {
        setzen(false);
    }
    return page;
}
