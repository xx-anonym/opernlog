// Der Stil von „Zu spät!“ (ZuSpaet.js). Nicht in style.css: die lädt jeder beim
// Start, das Spiel findet kaum jemand. So kommt der Stil erst mit dem Spiel.

export const STIL = `
html.zuspaet-offen, html.zuspaet-offen body { overflow: hidden; overscroll-behavior: none; }
.modal.zuspaet { position: fixed; inset: 0; z-index: 3000; padding: 0; overflow: hidden; }
.zuspaet .modal__overlay { background: #0b0e12; backdrop-filter: none; }
.zuspaet__buehne { position: absolute; inset: 0; overflow: hidden; outline: none; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; font-family: 'DM Sans', sans-serif; color: #fff6e2; }
.zuspaet__bild { display: block; width: 100%; height: 100%; }
.zuspaet [hidden] { display: none !important; }
.zuspaet__stand { position: absolute; left: max(16px, env(safe-area-inset-left)); top: calc(12px + env(safe-area-inset-top)); display: grid; line-height: 1.15; text-shadow: 0 1px 6px rgba(0, 0, 0, .8); }
.zuspaet__meter { font: 700 30px/1.1 'Playfair Display', Georgia, serif; font-variant-numeric: tabular-nums lining-nums; }
.zuspaet__rekord { font-size: 14px; }
.zuspaet__gongs { position: absolute; left: 50%; top: calc(20px + env(safe-area-inset-top)); translate: -50% 0; display: flex; gap: 10px; }
.zuspaet__gongs i { width: 18px; height: 18px; border-radius: 50%; border: 2px solid #d8b45a; background: rgba(20, 6, 10, .6); transition: background .3s; }
.zuspaet__gongs i.an { background: radial-gradient(circle at 35% 30%, #fff1c4, #d8b45a 55%, #8c6a24); }
.zuspaet__zu { position: absolute; right: max(8px, env(safe-area-inset-right)); top: calc(8px + env(safe-area-inset-top)); width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(15, 8, 12, .6); color: #fff6e2; font-size: 26px; line-height: 1; cursor: pointer; }
.zuspaet__ton { position: absolute; right: calc(56px + env(safe-area-inset-right)); top: calc(8px + env(safe-area-inset-top)); display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: rgba(15, 8, 12, .6); color: #fff6e2; cursor: pointer; }
.zuspaet__ton .icon { width: 20px; height: 20px; margin: 0; }
.zuspaet__ton[aria-pressed="false"] { color: rgba(255, 246, 226, .7); }
.zuspaet__ruf { position: absolute; left: 16px; right: 16px; top: 24%; margin: 0; text-align: center; font: 700 clamp(28px, 5vw, 46px)/1.1 'Playfair Display', Georgia, serif; color: #ffeab8; text-shadow: 0 2px 14px rgba(0, 0, 0, .85); opacity: 0; pointer-events: none; }
.zuspaet__ruf.an { animation: zuspaet-ruf 1.7s ease-out; }
.zuspaet__ruf.bleibt { animation: none; opacity: 1; }
@keyframes zuspaet-ruf { 0% { opacity: 0; transform: scale(.86); } 14%, 65% { opacity: 1; transform: none; } 100% { opacity: 0; } }
.zuspaet__schild { position: absolute; left: 50%; top: 40%; translate: -50% -50%; width: min(360px, calc(100% - 40px)); box-sizing: border-box; padding: 26px 24px 20px; text-align: center; color: #2a0d14; background: #f7eedb; border-radius: 6px; box-shadow: 0 0 0 3px #f7eedb, 0 0 0 6px #b98f35, 0 18px 50px rgba(0, 0, 0, .55); }
.zuspaet__schild--aus { top: 50%; }
.zuspaet__schild h2 { margin: 0; font: 700 34px/1.08 'Playfair Display', Georgia, serif; color: #7d1427; text-wrap: balance; }
.zuspaet__schild--aus h2 { font-size: 28px; }
.zuspaet__schild p { margin: 10px 0 0; font-size: 16px; line-height: 1.4; color: inherit; }
.zuspaet__ergebnis strong { display: block; font: 700 46px/1.05 'Playfair Display', Georgia, serif; font-variant-numeric: lining-nums; }
.zuspaet__los { margin: 18px 0 0; min-height: 48px; padding: 0 30px; border: 0; border-radius: 24px; background: #8b1a2b; color: #fff; font: 600 17px 'DM Sans', sans-serif; cursor: pointer; }
.zuspaet__los:hover { background: #a62238; }
.zuspaet__los:focus-visible, .zuspaet__zu:focus-visible, .zuspaet__ton:focus-visible { outline: 3px solid #d8b45a; outline-offset: 3px; }
.zuspaet__schild .zuspaet__hilfe { margin-top: 14px; font-size: 14px; color: #6a4a3d; }
.zuspaet__ansage { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-height: 480px) {
    .zuspaet__schild { padding: 14px 20px; top: 50%; }
    .zuspaet__schild h2 { font-size: 24px; }
    .zuspaet__schild p { margin-top: 5px; font-size: 14px; }
    .zuspaet__ergebnis strong { display: inline; margin-right: 10px; font-size: 26px; }
    .zuspaet__los { margin-top: 10px; min-height: 44px; }
    .zuspaet__schild .zuspaet__hilfe { margin-top: 8px; }
}
@media (prefers-reduced-motion: reduce) { .zuspaet__ruf.an { animation-timing-function: step-end; } }
`;
