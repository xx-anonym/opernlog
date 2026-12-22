-- Einakterabende und Il trittico in Mails und Mitteilungen (23.12.2026, Jonas:
-- "stell beides live und pass die monatsmail an", danach "ja, stell mail und
-- mitteilung zum saisonrückblick auch um").
--
-- Geloggt wird je Werk. Wer die drei Teile von Il trittico einzeln einträgt,
-- war trotzdem nur einmal in der Oper. Die App zählt seitdem Abende statt
-- Einträge (alsAbende in src/data/abende.js); hier dieselbe Regel für
--   mail_monat_daten       das meistbesuchte Haus und Häuser mit zwei Abenden
--   mail_saison_daten      Zahl der Abende und Haus der Spielzeit
--   push_saisonrueckblick  "12 Abende in 4 Häusern"
-- Dazu gelten in der Monatsmail mit dem Ganzen die Teile als gesehen und mit
-- allen Teilen das Ganze.
--
-- Sonst sind die drei Funktionen unverändert aus monatsmail_migration.sql,
-- mail_saison_migration.sql und push_migration.sql. Es werden keine Daten
-- geändert. Mehrfaches Ausführen ist gefahrlos.

-- ── Wie viele Abende je Haus ──────────────────────────────────────────────

-- Verschiedene Werke am selben Tag im selben Haus sind ein Abend, wenn ein
-- Einakter dabei ist. Dasselbe Werk zweimal am Tag sind zwei, ebenso zwei
-- abendfüllende Opern. Die Einakter aus operas.js kennt die Datenbank nicht,
-- deshalb die Liste; tests/checks/mail.test.js vergleicht sie mit dem Katalog.
-- Kommt dort ein Einakter dazu, braucht es eine neue Fassung dieser Funktion.
CREATE OR REPLACE FUNCTION public.abende_je_haus(p_nutzer UUID, p_von DATE DEFAULT '-infinity', p_bis DATE DEFAULT 'infinity')
RETURNS TABLE (house_id TEXT, abende BIGINT, letzter DATE)
LANGUAGE sql STABLE
SET search_path = ''
AS $$
    WITH je_werk AS (
        SELECT v.house_id AS haus, v.date AS tag, count(*) AS oft,
               coalesce(v.opera_id = ANY (ARRAY[
                   'ring-rheingold', 'gianni-schicchi', 'suor-angelica', 'il-tabarro', 'salome', 'elektra',
                   'capriccio', 'daphne', 'blaubart', 'bassariden', 'cavalleria-rusticana'
               ]) OR EXISTS (SELECT 1 FROM public.catalog_operas c WHERE c.id = v.opera_id AND c.acts = 1), false) AS einakter
        FROM public.visits v
        WHERE v.user_id = p_nutzer AND v.date BETWEEN p_von AND p_bis
        GROUP BY v.house_id, v.date, v.opera_id
    ), je_tag AS (
        SELECT w.haus, w.tag,
               CASE WHEN w.haus IS NOT NULL AND bool_or(w.einakter) THEN max(w.oft) ELSE sum(w.oft) END AS anzahl
        FROM je_werk w
        GROUP BY w.haus, w.tag
    )
    SELECT t.haus, sum(t.anzahl)::bigint, max(t.tag) FROM je_tag t GROUP BY t.haus;
$$;
-- Nur für die Funktionen unten; sie laufen mit den Rechten ihres Besitzers.
REVOKE ALL ON FUNCTION public.abende_je_haus(UUID, DATE, DATE) FROM PUBLIC, anon, authenticated;

-- ── Monatsmail ────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.mail_monat_daten(p_empfaenger UUID)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    WITH enthaelt (ganzes, teil) AS (
        VALUES ('il-trittico', 'il-tabarro'),
               ('il-trittico', 'suor-angelica'),
               ('il-trittico', 'gianni-schicchi')
    ), direkt AS (
        -- Geloggt oder als gesehen markiert.
        SELECT v.opera_id AS id FROM public.visits v WHERE v.user_id = p_empfaenger AND v.opera_id IS NOT NULL
        UNION
        SELECT s.opera_id FROM public.seen_operas s WHERE s.user_id = p_empfaenger AND s.opera_id IS NOT NULL
    ), gesehen AS (
        SELECT d.id FROM direkt d
        UNION
        SELECT t.teil FROM enthaelt t JOIN direkt d ON d.id = t.ganzes
        UNION
        SELECT t.ganzes FROM enthaelt t LEFT JOIN direkt d ON d.id = t.teil
        GROUP BY t.ganzes HAVING count(d.id) = count(*)
    )
    SELECT json_build_object(
        'adresse', u.email,
        'name', p.username,
        'monat', to_char(current_date, 'YYYY-MM'),
        'stammhaus', p.stammhaus,
        -- Je Haus die Zahl der Abende: daraus das meistbesuchte (wenn kein
        -- Stammhaus gewählt ist) und die Häuser mit mindestens zwei Abenden.
        'besuche', (SELECT coalesce(json_agg(json_build_object('haus', b.house_id, 'abende', b.anzahl)), '[]'::json)
                    FROM (SELECT h.house_id, h.abende AS anzahl FROM public.abende_je_haus(p_empfaenger) h
                          WHERE h.house_id IS NOT NULL) b),
        'gefolgt', (SELECT coalesce(json_agg(json_build_object('schluessel', f.schluessel, 'name', f.name) ORDER BY f.name), '[]'::json)
                    FROM public.personen_folgen f WHERE f.user_id = p_empfaenger),
        -- Für diese Werke kein "noch nicht gesehen".
        'gesehen', (SELECT coalesce(json_agg(g.id ORDER BY g.id), '[]'::json) FROM gesehen g),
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

-- ── Mail zum Saisonrückblick ──────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.mail_saison_daten(p_empfaenger UUID)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    WITH grenzen AS (
        SELECT public.mail_saison_start() AS start_jahr
    ), besuche AS (
        SELECT v.* FROM public.visits v, grenzen g
        WHERE v.user_id = p_empfaenger
          AND v.date BETWEEN make_date(g.start_jahr, 8, 1) AND make_date(g.start_jahr + 1, 7, 31)
    ), bester AS (
        SELECT a.opera_id, a.house_id, a.date, a.rating
        FROM besuche a
        ORDER BY a.rating DESC NULLS LAST, a.date DESC
        LIMIT 1
    ), je_haus AS (
        SELECT h.* FROM grenzen g
        CROSS JOIN LATERAL public.abende_je_haus(p_empfaenger, make_date(g.start_jahr, 8, 1), make_date(g.start_jahr + 1, 7, 31)) h
    ), haus AS (
        SELECT h.house_id, h.abende AS anzahl
        FROM je_haus h
        ORDER BY h.abende DESC, h.letzter DESC
        LIMIT 1
    )
    SELECT json_build_object(
        'adresse', u.email,
        'name', p.username,
        'saison', public.mail_saison_etikett(g.start_jahr),
        'abende', (SELECT coalesce(sum(h.abende), 0)::bigint FROM je_haus h),
        'haeuser', (SELECT count(DISTINCT house_id) FROM besuche),
        'werke', (SELECT count(DISTINCT opera_id) FROM besuche),
        'erstmals', (SELECT count(DISTINCT a.opera_id) FROM besuche a
                     WHERE NOT EXISTS (SELECT 1 FROM public.visits w
                                       WHERE w.user_id = p_empfaenger AND w.opera_id = a.opera_id
                                         AND w.date < make_date(g.start_jahr, 8, 1))),
        'abend', (SELECT json_build_object(
                      'werk', b.opera_id,
                      'werk_titel', (SELECT c.title FROM public.catalog_operas c WHERE c.id = b.opera_id),
                      'haus', b.house_id,
                      'haus_name', (SELECT c.name FROM public.catalog_houses c WHERE c.id = b.house_id),
                      'datum', b.date,
                      'sterne', b.rating)
                  FROM bester b),
        'haus', (SELECT json_build_object(
                     'haus', h.house_id,
                     'haus_name', (SELECT c.name FROM public.catalog_houses c WHERE c.id = h.house_id),
                     'abende', h.anzahl)
                 FROM haus h)
    )
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    CROSS JOIN grenzen g
    WHERE u.id = p_empfaenger
      AND public.mail_saison_faellig(p_empfaenger)
    LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.mail_saison_daten(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mail_saison_daten(UUID) TO service_role;

-- ── Mitteilung zum Saisonrückblick ────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.push_saisonrueckblick(p_heute DATE DEFAULT current_date)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    start_jahr INT;
    etikett TEXT;
    r RECORD;
    anzahl INT := 0;
BEGIN
    -- Die zuletzt abgeschlossene Spielzeit, wie lastCompletedSeasonStartYear()
    -- in der App: am 31. Juli zählt die laufende schon als abgeschlossen.
    start_jahr := CASE
        WHEN (extract(month FROM p_heute), extract(day FROM p_heute)) >= (7, 31)
            THEN extract(year FROM p_heute)::int - 1
        ELSE extract(year FROM p_heute)::int - 2
    END;
    etikett := start_jahr || '/' || lpad(((start_jahr + 1) % 100)::text, 2, '0');

    FOR r IN
        SELECT n.user_id, sum(h.abende)::bigint AS abende, count(h.house_id) AS haeuser
        FROM (SELECT DISTINCT v.user_id FROM public.visits v
              WHERE v.date BETWEEN make_date(start_jahr, 8, 1) AND make_date(start_jahr + 1, 7, 31)) n
        CROSS JOIN LATERAL public.abende_je_haus(n.user_id, make_date(start_jahr, 8, 1), make_date(start_jahr + 1, 7, 31)) h
        GROUP BY n.user_id
    LOOP
        IF public.push_einmal('saison', r.user_id || ':' || etikett, r.user_id, interval '300 days') THEN
            PERFORM public.push_senden(ARRAY[r.user_id], 'Dein Saisonrückblick ' || etikett,
                r.abende || CASE WHEN r.abende = 1 THEN ' Abend' ELSE ' Abende' END
                    || ' in ' || r.haeuser || CASE WHEN r.haeuser = 1 THEN ' Haus' ELSE ' Häusern' END
                    || ' – so war deine Spielzeit.',
                '#/season', 'saison');
            anzahl := anzahl + 1;
        END IF;
    END LOOP;
    RETURN anzahl;
END;
$$;
REVOKE ALL ON FUNCTION public.push_saisonrueckblick(DATE) FROM PUBLIC, anon, authenticated;
