// Darf eine Seite von selbst nach dem Standort fragen? (seit 27.12.2026)
//
// "Aktuelle Termine" und "In der Nähe" fragten beim Öffnen sofort, ohne ein
// Wort dazu. Eine Frage, deren Grund man nicht kennt, lehnt man ab – und dann
// ist der Standort eine Woche lang gesperrt. Von selbst gefragt wird deshalb
// nur noch, wer ihn der App schon einmal gegeben hat. Alle anderen bekommen
// einen Knopf, der sagt, wofür.

/** @returns {Promise<boolean>} */
export async function standortSchonErlaubt(umgebung = globalThis) {
    try {
        // Derselbe Schlüssel wie in utils.js (POSITION_KEY); das Alter ist hier egal.
        if (umgebung.localStorage?.getItem('opernlog:position')) return true;
    } catch { /* ohne Speicher entscheidet die Freigabe */ }
    try {
        return (await umgebung.navigator?.permissions?.query({ name: 'geolocation' }))?.state === 'granted';
    } catch {
        return false;
    }
}
