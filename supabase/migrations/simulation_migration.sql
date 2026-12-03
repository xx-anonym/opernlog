-- Simulation: ein Admin sieht OpernLog aus Sicht eines Nutzers (src/simulation.js).
--
-- Die App tauscht in der Simulation nur die Kennung aus; das Token bleibt das
-- des Admins. Öffentliche Tabellen (Abende, Profile, Folgen …) kann er damit
-- ohnehin lesen. Für die privaten – Listen, Freundschaftsanfragen, geplante
-- Abende, Mail-Einstellungen, Vorschläge – gibt es hier eine zusätzliche
-- Leseregel. Sie greift nur, solange im Protokoll eine offene Simulation
-- genau dieses Admins für genau diesen Nutzer steht, höchstens zwölf Stunden.
-- Außerhalb einer Simulation sieht ein Admin also nichts mehr als vorher.
--
-- Momentaufnahmen gehören dazu, Zeilen wie Dateien (Jonas, 3.12.2026: im
-- Dashboard sähe er sie ohnehin). Nicht dabei sind Einladungscodes und
-- Mitteilungs-Abos – die App braucht sie zum Ansehen nicht.
--
-- Schreiben bleibt, wie es ist: jede Regel fürs Schreiben verlangt weiter
-- die eigene Kennung, und die App sperrt in der Simulation jedes Schreiben.
--
-- Mehrfaches Ausführen ist gefahrlos.

-- ── Protokoll: wer hat wann wessen Sicht angesehen ────────────────────────

CREATE TABLE IF NOT EXISTS simulation_protokoll (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_id  UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    nutzer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    beginn    TIMESTAMPTZ NOT NULL DEFAULT now(),
    ende      TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS simulation_protokoll_offen
    ON simulation_protokoll (admin_id, nutzer_id) WHERE ende IS NULL;

ALTER TABLE simulation_protokoll ENABLE ROW LEVEL SECURITY;

-- Keine Regeln und keine Rechte für die Datenschnittstelle: geschrieben wird
-- nur über die Funktionen unten, gelesen im Dashboard.
REVOKE ALL ON simulation_protokoll FROM anon, authenticated;

-- ── Läuft gerade eine Simulation dieses Admins für diesen Nutzer? ─────────
--
-- Mit Besitzerrechten, weil das Protokoll für niemanden lesbar ist. Der Join
-- auf admins sorgt dafür, dass ein entzogenes Adminrecht sofort wirkt.

CREATE OR REPLACE FUNCTION public.simuliert(nutzer UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.simulation_protokoll p
        JOIN public.admins a ON a.user_id = p.admin_id
        WHERE p.admin_id = (SELECT auth.uid())
          AND p.nutzer_id = nutzer
          AND p.ende IS NULL
          AND p.beginn > now() - interval '12 hours'
    );
$$;

REVOKE ALL ON FUNCTION public.simuliert(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simuliert(UUID) TO authenticated;

-- ── Beginnen und beenden ──────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.simulation_beginnen(ziel UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE user_id = (SELECT auth.uid())) THEN
        RAISE EXCEPTION 'Nur für Admins' USING ERRCODE = '42501';
    END IF;
    IF ziel = (SELECT auth.uid()) THEN
        RAISE EXCEPTION 'Das eigene Konto lässt sich nicht simulieren';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = ziel) THEN
        RAISE EXCEPTION 'Diesen Nutzer gibt es nicht';
    END IF;
    INSERT INTO public.simulation_protokoll (admin_id, nutzer_id)
    VALUES ((SELECT auth.uid()), ziel);
END;
$$;

REVOKE ALL ON FUNCTION public.simulation_beginnen(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simulation_beginnen(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.simulation_beenden(ziel UUID)
RETURNS VOID
LANGUAGE SQL
SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.simulation_protokoll
    SET ende = now()
    WHERE admin_id = (SELECT auth.uid()) AND nutzer_id = ziel AND ende IS NULL;
$$;

REVOKE ALL ON FUNCTION public.simulation_beenden(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simulation_beenden(UUID) TO authenticated;

-- ── Zusätzliche Leseregeln auf den privaten Tabellen ──────────────────────

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON lists;
CREATE POLICY "Admins lesen in der Simulation" ON lists
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON friend_requests;
CREATE POLICY "Admins lesen in der Simulation" ON friend_requests
    FOR SELECT TO authenticated USING (public.simuliert(sender_id) OR public.simuliert(receiver_id));

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON geplante_besuche;
CREATE POLICY "Admins lesen in der Simulation" ON geplante_besuche
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON mail_einstellungen;
CREATE POLICY "Admins lesen in der Simulation" ON mail_einstellungen
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON suggestions;
CREATE POLICY "Admins lesen in der Simulation" ON suggestions
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

DROP POLICY IF EXISTS "Admins lesen in der Simulation" ON andenken;
CREATE POLICY "Admins lesen in der Simulation" ON andenken
    FOR SELECT TO authenticated USING (public.simuliert(user_id));

-- Die Dateien liegen unter <user_id>/… im Eimer andenken. CASE statt AND,
-- weil Postgres die Reihenfolge in AND nicht zusagt und ein Ordnername, der
-- keine UUID ist, sonst die Umwandlung scheitern ließe.
DROP POLICY IF EXISTS "Admins sehen Andenken in der Simulation" ON storage.objects;
CREATE POLICY "Admins sehen Andenken in der Simulation" ON storage.objects
    FOR SELECT TO authenticated USING (
        bucket_id = 'andenken' AND CASE
            WHEN (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN public.simuliert(((storage.foldername(name))[1])::uuid)
            ELSE false
        END
    );
