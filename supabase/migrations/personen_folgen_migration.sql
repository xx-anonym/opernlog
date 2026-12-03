-- Personen folgen (seit 4.12.2026): Sängerinnen, Dirigenten, Regie.
--
-- Wer jemandem folgt, sieht dessen kommende Abende unter "Personen" und,
-- wenn es in der Nähe ist, auf der Startseite (src/data/folgen.js). Die
-- Termine selbst kommen aus den Besetzungen der Häuser
-- (person/personen.json), nicht aus der Datenbank.
--
-- Eine feste Kennung je Person gibt es nicht; gefolgt wird einem Namen.
-- schluessel ist der Name in der Form, in der die App Namen vergleicht
-- (lockererSchluessel in src/data/personenIndex.js: klein, ohne Akzente),
-- damit "Ève-Maud" und "Eve-Maud" eine Person bleiben. name ist die
-- Schreibweise zum Anzeigen.
--
-- Privat wie die vorgemerkten Abende: wem man folgt, sieht nur man selbst.
-- Ändern gibt es nicht – entfolgen und neu folgen.
--
-- Mit dem Konto verschwindet die Liste (ON DELETE CASCADE).
--
-- Mehrfaches Ausführen ist gefahrlos.

CREATE TABLE IF NOT EXISTS personen_folgen (
    user_id    UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    schluessel TEXT NOT NULL CHECK (length(schluessel) BETWEEN 1 AND 200),
    name       TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, schluessel)
);

ALTER TABLE personen_folgen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Eigenes Folgen lesen" ON personen_folgen;
CREATE POLICY "Eigenes Folgen lesen" ON personen_folgen FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Eigenes Folgen anlegen" ON personen_folgen;
CREATE POLICY "Eigenes Folgen anlegen" ON personen_folgen FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Eigenes Folgen löschen" ON personen_folgen;
CREATE POLICY "Eigenes Folgen löschen" ON personen_folgen FOR DELETE
    USING ((SELECT auth.uid()) = user_id);

-- Die Admin-Simulation (simulation_migration.sql) sieht, wem der Nutzer
-- folgt – sonst zeigte sie "Personen" anders, als er es sieht.
DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON personen_folgen;
CREATE POLICY "Admins lesen in der Simulation" ON personen_folgen
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

-- Rechte ausdrücklich (siehe rls.test.js): nur Angemeldete, nur lesen,
-- anlegen und löschen.
REVOKE ALL ON personen_folgen FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON personen_folgen TO authenticated;
