// Der Stempel für runde Abende (src/data/abendRang.js): im Tagebuch und auf
// der Seite des Abends. Seit 24.12.2026.

/** @param {number} n  der wievielte Abend */
export function abendStempel(n) {
    return `<span class="abend-stempel" title="Dein ${n}. Abend in der Oper"><span class="abend-stempel__zahl">${n}.</span><span class="abend-stempel__wort">Abend</span></span>`;
}
