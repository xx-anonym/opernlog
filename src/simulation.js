// Simulation: ein Admin sieht OpernLog so, wie ein bestimmter Nutzer es sieht
// (Jonas, 3.12.2026 – nützlich bei Problemen, die nur ein Konto hat).
//
// Wie es geht: Auf jeder fremden Profilseite steht für Admins der Knopf
// "Simulation". Er schreibt einen Eintrag in die Datenbank
// (simulation_protokoll, siehe supabase/migrations/simulation_migration.sql),
// merkt sich das Ziel hier im sessionStorage und lädt die Seite neu. Danach
// gibt getSession() in src/store/supabase.js eine Sitzung mit der Kennung des
// Nutzers zurück – alle Abfragen, die nach "meinen" Daten fragen, holen also
// seine. Das Token bleibt das des Admins; private Tabellen gibt die Datenbank
// nur frei, solange im Protokoll eine offene Simulation steht.
//
// Nur lesen: In der Simulation sperrt src/store/supabase.js jedes Schreiben
// (Tabellen, Funktionen, Dateien), und der Store legt nichts im localStorage
// ab. Momentaufnahmen sieht der Admin wie der Nutzer (Jonas, 3.12.2026: erst
// ausgeblendet, dann doch dabei – im Dashboard sähe er sie ohnehin).
//
// sessionStorage und nicht localStorage: die Simulation gilt nur für diesen
// Tab und endet spätestens, wenn er zugeht. Ein zweiter Tab bleibt der Admin.

const SCHLUESSEL = 'opernlog_simulation';

/** Was die Oberfläche sagt, wenn in der Simulation etwas gespeichert werden soll. */
export const SIMULATION_NUR_LESEN = 'In der Simulation wird nichts gespeichert.';

/**
 * Die laufende Simulation dieses Tabs, oder null.
 * Ob der Tab dafür berechtigt ist, prüft src/store/supabase.js beim ersten
 * Blick auf die Sitzung; ist er es nicht, verschwindet der Eintrag.
 * @returns {{id: string, name: string}|null}
 */
export function simulation(speicher = globalThis.sessionStorage) {
    try {
        const wert = JSON.parse(speicher?.getItem(SCHLUESSEL) || 'null');
        return wert && typeof wert.id === 'string' && wert.id ? { id: wert.id, name: String(wert.name || '') } : null;
    } catch {
        return null;
    }
}

export function simulationMerken({ id, name }, speicher = globalThis.sessionStorage) {
    speicher.setItem(SCHLUESSEL, JSON.stringify({ id, name }));
}

export function simulationVergessen(speicher = globalThis.sessionStorage) {
    try { speicher?.removeItem(SCHLUESSEL); } catch { /* egal */ }
}

/**
 * Die Sitzung, mit der die App in der Simulation rechnet: die echte, nur mit
 * der Kennung des simulierten Nutzers. E-Mail und Metadaten des Admins
 * bleiben draußen, damit nirgends seine Adresse als die des Nutzers steht.
 */
export function simulierteSitzung(echt, ziel) {
    return {
        ...echt,
        user: { id: ziel.id, email: '', user_metadata: { username: ziel.name }, app_metadata: {} },
        simuliert: true,
    };
}

/** Seite neu aufbauen, z. B. nach Beginn oder Ende einer Simulation. */
export function neuAufbauen(hash) {
    window.location.hash = hash;
    window.location.reload();
}
