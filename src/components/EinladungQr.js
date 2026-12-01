// Die Einladung als QR-Code, bildschirmfüllend (seit 1.12.2026, Jonas).
//
// Für den Moment im Foyer: Handy hinhalten, das Gegenüber scannt. Der ganze
// Bildschirm wird weiß, der Code schwarz – heller kann eine Web-App das
// Display nicht machen; die Helligkeit selbst einzustellen erlaubt der
// Browser nicht. Solange der Code offen ist, bleibt der Bildschirm an
// (Wake Lock, wo es ihn gibt).
//
// Ein .modal mit .modal__overlay, damit die Zurück-Geste ihn schließt wie
// jedes andere Fenster (src/zurueckGeste.js). Antippen irgendwo schließt.

import * as sb from '../store/supabase.js';
import { einladungsLink } from '../einladung.js';
import { qrSvg } from '../qrcode.js';
import { showError } from './Toast.js';

// Ein Link je Sitzung reicht: jedes Öffnen legte sonst eine neue Einladung an.
let gemerkt = null;
const GILT_MS = 10 * 60 * 1000;

async function link() {
    if (gemerkt && Date.now() - gemerkt.zeit < GILT_MS) return gemerkt.link;
    const code = await sb.createInvite();
    gemerkt = { link: einladungsLink(code), zeit: Date.now() };
    return gemerkt.link;
}

/** Zeigt die Einladung als QR-Code. Der Knopf ist während des Erstellens gesperrt. */
export async function einladungQrZeigen(knopf) {
    if (knopf) knopf.disabled = true;
    let adresse;
    try {
        adresse = await link();
    } catch (e) {
        console.error('[Einladung als QR-Code]', e);
        showError('Der Einladungslink ließ sich nicht erstellen.', { melden: false });
        return null;
    } finally {
        if (knopf) knopf.disabled = false;
    }

    const fenster = document.createElement('div');
    fenster.className = 'modal qr-fenster';
    fenster.setAttribute('role', 'dialog');
    fenster.setAttribute('aria-modal', 'true');
    fenster.setAttribute('aria-label', 'Einladung als QR-Code');
    fenster.innerHTML = `
      <div class="modal__overlay qr-fenster__flaeche"></div>
      <div class="qr-fenster__inhalt">
        <div class="qr-fenster__code">${qrSvg(adresse, { titel: 'QR-Code der Einladung' })}</div>
        <p class="qr-fenster__text">Mit der Kamera scannen</p>
      </div>
      <button type="button" class="qr-fenster__zu" aria-label="Schließen">✕</button>`;
    fenster.dataset.link = adresse;

    let wachBleiben = null;
    const wachHalten = async () => {
        try { wachBleiben = await navigator.wakeLock?.request('screen'); } catch { /* nur Bequemlichkeit */ }
    };
    // Nach dem Wechsel in eine andere App ist die Sperre weg; zurück holt sie wieder.
    const sichtbar = () => { if (document.visibilityState === 'visible' && fenster.isConnected) wachHalten(); };
    const taste = (e) => { if (e.key === 'Escape') schliessen(); };

    function schliessen() {
        if (!fenster.isConnected) return;
        fenster.remove();
        wachBleiben?.release?.().catch(() => {});
        document.removeEventListener('visibilitychange', sichtbar);
        document.removeEventListener('keydown', taste);
        knopf?.focus?.();
    }

    // Antippen irgendwo schließt – die Fläche (auch für die Zurück-Geste), der Code, der Knopf.
    fenster.addEventListener('click', schliessen);
    document.addEventListener('visibilitychange', sichtbar);
    document.addEventListener('keydown', taste);
    document.body.appendChild(fenster);
    fenster.querySelector('.qr-fenster__zu').focus();
    wachHalten();
    return fenster;
}
