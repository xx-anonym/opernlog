-- Eine gesendete Freundschaftsanfrage zurückziehen (seit 1.12.2026).
--
-- Die Freunde-Seite zeigt jetzt auch die gesendeten, noch offenen Anfragen.
-- Löschen dürfen Nutzer in friend_requests nichts (es gibt nur eine
-- SELECT-Richtlinie); deshalb eine Funktion mit Besitzerrechten wie
-- decline_friend_request, die nur die eigene, noch offene Anfrage entfernt.
--
-- Wie alle diese Funktionen nur für Angemeldete (siehe
-- funktionsrechte_migration.sql und tests/checks/rls.test.js).
--
-- Mehrfaches Ausführen ist gefahrlos.

CREATE OR REPLACE FUNCTION public.withdraw_friend_request(request_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  DELETE FROM public.friend_requests
    WHERE id = request_id AND sender_id = auth.uid() AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not authorized';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.withdraw_friend_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_friend_request(UUID) TO authenticated;
