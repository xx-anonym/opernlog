-- Monatsmail für alle (4.12.2026, abends).
--
-- Bis eben musste man die Monatsmail selbst einschalten (monatsmail_migration.sql,
-- Vorgabe aus). Jonas: "die monatsmail ist standardmäßig eingeschaltet" –
-- auf Nachfrage "Ab jetzt für alle an", auch für bestehende Konten.
-- Abbestellen geht weiter mit einem Klick über den Link in jeder Mail und
-- unter Einstellungen → E-Mails; ein ausdrückliches Aus bleibt aus.
--
-- Ausgeführt am 4.12.2026 über die Supabase-Schnittstelle.

ALTER TABLE public.mail_einstellungen ALTER COLUMN monatsmail SET DEFAULT true;

-- Bis zu diesem Abend hat niemand die Monatsmail ausgeschaltet: einschalten
-- konnte man sie erst seit wenigen Stunden, und verschickt war noch keine
-- (also auch kein Abbestell-Link). Jedes false hier ist die alte Vorgabe.
UPDATE public.mail_einstellungen SET monatsmail = true, geaendert_am = now() WHERE NOT monatsmail;

-- Wie bisher, nur legt der Lauf zuerst für jedes bestätigte Konto ohne
-- eigene Zeile eine an: mit den Vorgaben (bei_anfrage an wie ohne Zeile,
-- Monatsmail an) und einer eigenen Kennung für den Abbestell-Link, den
-- mail_monat_daten in die Mail gibt. Ohne Zeile gälte die Mail als an, hätte
-- aber keinen Link zum Abbestellen.
CREATE OR REPLACE FUNCTION public.mail_monatsmails(p_heute DATE DEFAULT current_date)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    monat TEXT;
    nutzer UUID;
    anzahl integer := 0;
BEGIN
    IF extract(day FROM p_heute) > 3 THEN
        RETURN 0;
    END IF;
    INSERT INTO public.mail_einstellungen (user_id)
    SELECT u.id FROM auth.users u
    WHERE u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL
    ON CONFLICT (user_id) DO NOTHING;

    monat := to_char(p_heute, 'YYYY-MM');
    FOR nutzer IN
        SELECT e.user_id FROM public.mail_einstellungen e
        JOIN auth.users u ON u.id = e.user_id
        WHERE e.monatsmail
          AND u.email IS NOT NULL
          AND u.email_confirmed_at IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM public.push_protokoll l
                          WHERE l.art = 'mail-monat' AND l.schluessel = e.user_id || ':' || monat)
        LIMIT 50
    LOOP
        BEGIN
            IF public.push_einmal('mail-monat', nutzer || ':' || monat, nutzer, interval '25 days') THEN
                PERFORM public.mail_senden('monat', nutzer, nutzer);
                anzahl := anzahl + 1;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'mail_monatsmails: %', SQLERRM;
        END;
    END LOOP;
    RETURN anzahl;
END;
$$;
REVOKE ALL ON FUNCTION public.mail_monatsmails(DATE) FROM PUBLIC, anon, authenticated;
