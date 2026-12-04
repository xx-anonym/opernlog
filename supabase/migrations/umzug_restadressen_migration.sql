-- Domainumzug, Phase 3 vorbereiten (4.12.2026): die Datenbank holt den
-- Spielplan von opernlog.de statt von opernlog.vercel.app.
--
-- Seit dem Umzug am 18.11.2026 ist opernlog.de die Adresse der App; die alte
-- liefert noch aus, damit installierte Apps vom Home-Bildschirm ihren Hinweis
-- zeigen können. Später leitet sie fest weiter (Phase 3). pg_net folgt einer
-- Weiterleitung nicht von selbst – der Abruf am Morgen bekäme dann statt der
-- Datei eine 308 und meldete nichts mehr. Deshalb schon jetzt die neue
-- Adresse. Sonst wie in spielplan_mitteilungen_migration.sql.
--
-- Ausgeführt am 4.12.2026 über die Supabase-Schnittstelle.

CREATE OR REPLACE FUNCTION public.spielplan_holen()
RETURNS BIGINT
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    abruf BIGINT;
BEGIN
    DELETE FROM public.spielplan_abruf WHERE angelegt < now() - interval '2 days';
    abruf := net.http_get(
        url := 'https://opernlog.de/daten/spielplan.json',
        timeout_milliseconds := 20000);
    INSERT INTO public.spielplan_abruf (id) VALUES (abruf);
    RETURN abruf;
END;
$$;
REVOKE ALL ON FUNCTION public.spielplan_holen() FROM PUBLIC, anon, authenticated;
