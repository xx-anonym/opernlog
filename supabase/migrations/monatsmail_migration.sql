-- Monatsmail (seit 4.12.2026, Jonas: "finde ich alles gut … nur dieser
-- monat. layout sehr ansprechend gestalten!").
--
-- Am Monatsanfang eine Mail "Dein Opernmonat Dezember" mit zwei Teilen:
--   1. Wem man folgt (personen_folgen), wenn er in diesem Monat in der Nähe
--      auftritt. Der Server kennt keinen Standort: "Nähe" heißt im Umkreis von
--      100 km um das Stammhaus oder um ein Haus, an dem man schon mindestens
--      zweimal war – dieselbe Regel wie auf der Startseite, nur ohne GPS.
--   2. Was in diesem Monat am Stammhaus läuft, mit "noch nicht gesehen" an
--      Werken, die man weder geloggt noch als gesehen markiert hat.
-- Ohne Inhalt geht keine Mail raus; das entscheidet die Edge Function
-- mail-senden (monat.js), die die Termine aus person/personen.json und
-- daten/spielplan.json liest.
--
-- Nur wer sie einschaltet (mail_einstellungen.monatsmail, Vorgabe aus). Jede
-- Mail trägt einen Link zum Abbestellen ohne Anmeldung (abmelde_token).
--
-- Dazu zwei neue Felder im Profil, beide unter "Profil bearbeiten":
--   stammhaus           Kennung eines Hauses; leer heißt: das meistbesuchte
--   lieblingskomponist  Name wie im Werkkatalog; leer heißt: der errechnete
-- Beide sind so öffentlich wie das übrige Profil – sie stehen ohnehin auf der
-- Profilseite.
--
-- Ausgeführt am 4.12.2026 über die Supabase-Schnittstelle.

-- ── Profil: Stammhaus und Lieblingskomponist ──────────────────────────────

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stammhaus TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS lieblingskomponist TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_stammhaus_laenge') THEN
        ALTER TABLE public.profiles ADD CONSTRAINT profiles_stammhaus_laenge
            CHECK (stammhaus IS NULL OR char_length(stammhaus) BETWEEN 1 AND 100);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_lieblingskomponist_laenge') THEN
        ALTER TABLE public.profiles ADD CONSTRAINT profiles_lieblingskomponist_laenge
            CHECK (lieblingskomponist IS NULL OR char_length(lieblingskomponist) BETWEEN 1 AND 100);
    END IF;
END $$;

-- profiles hat Rechte auf die ganze Tabelle (aus der Zeit vor dem 30.10.2026),
-- die neuen Spalten sind damit schon erreichbar. Trotzdem ausdrücklich: die
-- App liest Profile mit select('*'), und fehlte das Recht auf eine Spalte,
-- schlüge jedes Laden eines Profils fehl.
GRANT SELECT (stammhaus, lieblingskomponist) ON public.profiles TO anon, authenticated;
GRANT UPDATE (stammhaus, lieblingskomponist) ON public.profiles TO authenticated;

-- ── Einstellung und Link zum Abbestellen ─────────────────────────────────

ALTER TABLE public.mail_einstellungen ADD COLUMN IF NOT EXISTS monatsmail BOOLEAN NOT NULL DEFAULT false;
-- Zufällig, nicht erratbar (122 Bit). Wer ihn hat, kann nur die Monatsmail
-- dieses Kontos aus- und wieder einschalten – sonst nichts.
ALTER TABLE public.mail_einstellungen ADD COLUMN IF NOT EXISTS abmelde_token UUID NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS mail_einstellungen_abmelde_token ON public.mail_einstellungen (abmelde_token);

-- Abbestellen (und Rückgängig) über den Link in der Mail, ohne Anmeldung:
-- opernlog.de/#/abbestellen?t=… ruft das auf. Liefert true, wenn es den
-- Link gibt, sonst null.
CREATE OR REPLACE FUNCTION public.monatsmail_per_link(p_token UUID, p_an BOOLEAN DEFAULT false)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER
SET search_path = ''
AS $$
    UPDATE public.mail_einstellungen
       SET monatsmail = coalesce(p_an, false), geaendert_am = now()
     WHERE abmelde_token = p_token
    RETURNING true;
$$;
REVOKE ALL ON FUNCTION public.monatsmail_per_link(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.monatsmail_per_link(UUID, BOOLEAN) TO anon, authenticated;

-- ── Was die Edge Function für eine Mail braucht ───────────────────────────

-- Nur für eingeschaltete Konten mit bestätigter Adresse; sonst null, und die
-- Funktion schickt nichts. Die Termine selbst rechnet sie aus den Dateien.
CREATE OR REPLACE FUNCTION public.mail_monat_daten(p_empfaenger UUID)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT json_build_object(
        'adresse', u.email,
        'name', p.username,
        'monat', to_char(current_date, 'YYYY-MM'),
        'stammhaus', p.stammhaus,
        -- Je Haus die Zahl der Abende: daraus das meistbesuchte (wenn kein
        -- Stammhaus gewählt ist) und die Häuser mit mindestens zwei Abenden.
        'besuche', (SELECT coalesce(json_agg(json_build_object('haus', b.house_id, 'abende', b.anzahl)), '[]'::json)
                    FROM (SELECT v.house_id, count(*) AS anzahl FROM public.visits v
                          WHERE v.user_id = p_empfaenger AND v.house_id IS NOT NULL
                          GROUP BY v.house_id) b),
        'gefolgt', (SELECT coalesce(json_agg(json_build_object('schluessel', f.schluessel, 'name', f.name) ORDER BY f.name), '[]'::json)
                    FROM public.personen_folgen f WHERE f.user_id = p_empfaenger),
        -- Geloggt oder als gesehen markiert: dann kein "noch nicht gesehen".
        'gesehen', (SELECT coalesce(json_agg(DISTINCT w.id), '[]'::json)
                    FROM (SELECT v.opera_id AS id FROM public.visits v WHERE v.user_id = p_empfaenger
                          UNION SELECT s.opera_id FROM public.seen_operas s WHERE s.user_id = p_empfaenger) w
                    WHERE w.id IS NOT NULL),
        'token', e.abmelde_token
    )
    FROM auth.users u
    JOIN public.mail_einstellungen e ON e.user_id = u.id
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE u.id = p_empfaenger
      AND u.email IS NOT NULL
      AND u.email_confirmed_at IS NOT NULL
      AND e.monatsmail
    LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.mail_monat_daten(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mail_monat_daten(UUID) TO service_role;

-- ── Der Lauf am Monatsanfang ─────────────────────────────────────────────

-- Vom 1. bis 3. eines Monats alle 15 Minuten zwischen 6 und 7 Uhr UTC
-- (7 Uhr in Deutschland im Winter, 8 Uhr im Sommer), höchstens 50 je Lauf:
-- so viele gehen gleichzeitig an die Edge Function, nicht mehr. Wer am 2.
-- einschaltet, bekommt die Mail für diesen Monat noch. Je Konto und Monat
-- nur einmal (push_protokoll), auch wenn die Funktion nichts schickt, weil
-- es nichts zu berichten gibt.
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

SELECT cron.schedule('mail-monat', '*/15 6 1-3 * *', 'SELECT public.mail_monatsmails()');

-- ── Einmalig: Dezember 2026 außer der Reihe ──────────────────────────────

-- Jonas, 4.12.2026: "für dezember soll außerplanmäßig auch eine mail kommen,
-- heute noch". Ein Lauf am selben Abend um 22 Uhr (21 Uhr UTC) für alle, die
-- bis dahin eingeschaltet haben; Termine ab dem 4. Dezember. Der Auftrag
-- löscht sich danach selbst, sonst liefe er jedes Jahr am 4. Dezember.
SELECT cron.schedule('mail-monat-dezember-2026', '0 21 4 12 *',
    $$SELECT public.mail_monatsmails('2026-12-01'); SELECT cron.unschedule('mail-monat-dezember-2026');$$);
