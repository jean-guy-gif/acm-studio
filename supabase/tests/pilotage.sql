-- Lot L (Jean-Guy, 09/12) — le pilotage des opérateurs, à la SOURCE DE VÉRITÉ :
--   §1 les droits : ni anon ni le navigateur, la seule clé de service ; `security definer`, sans
--      chemin de recherche ;
--   §2 ne comptent jamais : l'agence de démonstration, l'agence des tests, les dossiers d'exemple,
--      les dossiers archivés, les fiches archivées ou de démonstration ;
--   §3 vendeur : chaque fait à son mois de Paris (le minuit de Paris n'est pas celui d'UTC), les
--      comptes, la part d'exclusifs, les médianes, les moyennes, le seuil de 3, le total (masqué
--      quand une agence est sous le seuil) ;
--   §4 acquéreur : les biens envoyés une fois par fiche et par mois (M135), les réponses, les
--      visites, le délai jusqu'à la première visite ; les documents et les offres du mois en cours
--      (la base date elle-même un document signé) ;
--   §5 les raisons de refus, des réponses et des visites « Pas pour moi » ;
--   §6 prospection : un bien une fois, concurrent de deux mandats ou démarché pour un acquéreur ;
--   §7 plateforme : les comptes et les comptes actifs (connexion ou session), les coûts, les
--      plafonds ;
--   §8 une période hors bornes est refusée : des mois entiers seulement, cinq ans au plus.
--
--   docker exec -i supabase_db_acm-studio psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/pilotage.sql
-- Une transaction annulée. Chaque assertion RAISE en cas d'échec ; chaque refus est attrapé dans son
-- propre bloc, et un bloc qui ne refuse pas échoue (leçon M164). Les faits datés librement sont en
-- mars 2025, un mois où aucun autre test n'écrit ; ceux que la base date elle-même sont du mois en
-- cours.

begin;

-- Une valeur rendue (arrondie au centième) et sur combien de faits.
create function pg_temp.got(p_section text, p_indicator text, p_agency uuid, p_from date, p_to date)
returns table (value numeric, sample integer)
language sql
as $$
  select round(c.value, 2), c.sample
    from public.pilotage_counts(p_from, p_to) c
   where c.section = p_section and c.indicator = p_indicator
     and c.agency_id is not distinct from p_agency
$$;

-- La valeur attendue (nulle : pas de ligne, ou une valeur sous le seuil) et, si on la donne,
-- l'échantillon attendu.
create function pg_temp.expect(
  p_label text, p_section text, p_indicator text, p_agency uuid, p_from date, p_to date,
  p_value numeric, p_sample integer default null
)
returns void
language plpgsql
as $$
declare
  v_value numeric;
  v_sample integer;
begin
  select g.value, g.sample into v_value, v_sample
    from pg_temp.got(p_section, p_indicator, p_agency, p_from, p_to) g;
  if v_value is distinct from p_value then
    raise exception 'FAIL %: % au lieu de %', p_label, v_value, p_value;
  end if;
  if p_sample is not null and v_sample is distinct from p_sample then
    raise exception 'FAIL %: échantillon % au lieu de %', p_label, v_sample, p_sample;
  end if;
end;
$$;

-- Les agences : deux vraies, la démonstration, les tests.
insert into public.agencies (id, name) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'A pilotage'),
  ('f1bbbbbb-0000-0000-0000-000000000000', 'B pilotage'),
  ('f1eeeeee-0000-0000-0000-000000000000', 'TEST AUTOMATIQUE — pilotage');
insert into public.agencies (id, name, is_demo) values
  ('f1dddddd-0000-0000-0000-000000000000', 'D démonstration', true);
insert into public.agency_search_budgets (agency_id, monthly_cap_cents) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 5000);
insert into public.agency_ai_budgets (agency_id, monthly_cap_cents) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 2000);

-- Les comptes : en A, l'un connecté il y a 2 jours, l'autre il y a 40 jours mais avec une session
-- d'hier, un troisième retiré ; en B, un compte jamais connecté.
insert into auth.users (id, last_sign_in_at) values
  ('f1111111-1111-1111-1111-111111111111', now() - interval '2 days'),
  ('f1222222-2222-2222-2222-222222222222', now() - interval '40 days'),
  ('f1333333-3333-3333-3333-333333333333', now() - interval '1 day'),
  ('f1444444-4444-4444-4444-444444444444', null),
  ('f1555555-5555-5555-5555-555555555555', now()),
  ('f1666666-6666-6666-6666-666666666666', now());
insert into auth.sessions (id, user_id, created_at, updated_at) values
  ('f1a00000-0000-0000-0000-000000000001', 'f1222222-2222-2222-2222-222222222222',
   now() - interval '1 day', now() - interval '1 day');
insert into public.profiles (id, agency_id, first_name, last_name, email, role) values
  ('f1111111-1111-1111-1111-111111111111', 'f1aaaaaa-0000-0000-0000-000000000000', 'Al', 'A', 'a1@pilotage.t', 'advisor'),
  ('f1222222-2222-2222-2222-222222222222', 'f1aaaaaa-0000-0000-0000-000000000000', 'Ma', 'A', 'a2@pilotage.t', 'manager'),
  ('f1444444-4444-4444-4444-444444444444', 'f1bbbbbb-0000-0000-0000-000000000000', 'Bo', 'B', 'b1@pilotage.t', 'manager'),
  ('f1555555-5555-5555-5555-555555555555', 'f1dddddd-0000-0000-0000-000000000000', 'Dé', 'D', 'd1@pilotage.t', 'manager'),
  ('f1666666-6666-6666-6666-666666666666', 'f1eeeeee-0000-0000-0000-000000000000', 'Te', 'T', 't1@pilotage.t', 'manager');
insert into public.profiles (id, agency_id, first_name, last_name, email, role, removed_at) values
  ('f1333333-3333-3333-3333-333333333333', 'f1aaaaaa-0000-0000-0000-000000000000', 'Ré', 'A', 'a3@pilotage.t', 'advisor', now());

-- Les dossiers vendeur. A1 à A4 en mars ; A5 créé le 28/02 à 23 h 30 UTC, soit le 1er mars à
-- Paris ; A6 créé le 31/03 à 22 h 30 UTC, soit le 1er avril à Paris ; un exemple et un archivé.
insert into public.projects (id, agency_id, advisor_id, seller_name, status, created_at, live_started_at, is_example) values
  ('f1c00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A1', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-12 09:00+00', false),
  ('f1c00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A2', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-14 09:00+00', false),
  ('f1c00000-0000-0000-0000-000000000003', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A3', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-15 09:00+00', false),
  ('f1c00000-0000-0000-0000-000000000004', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A4', 'ready_for_meeting', '2025-03-10 09:00+00', null, false),
  ('f1c00000-0000-0000-0000-000000000005', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A5', 'draft', '2025-02-28 23:30+00', null, false),
  ('f1c00000-0000-0000-0000-000000000006', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'A6', 'draft', '2025-03-31 22:30+00', null, false),
  ('f1c00000-0000-0000-0000-00000000000a', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'AX', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-16 09:00+00', true),
  ('f1c00000-0000-0000-0000-00000000000b', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'AR', 'archived', '2025-03-10 09:00+00', null, false),
  ('f1c00000-0000-0000-0000-00000000000c', 'f1bbbbbb-0000-0000-0000-000000000000', 'f1444444-4444-4444-4444-444444444444', 'B1', 'ready_for_meeting', '2025-03-05 09:00+00', '2025-03-06 09:00+00', false),
  ('f1c00000-0000-0000-0000-00000000000d', 'f1dddddd-0000-0000-0000-000000000000', 'f1555555-5555-5555-5555-555555555555', 'D1', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-10 09:00+00', false),
  ('f1c00000-0000-0000-0000-00000000000e', 'f1eeeeee-0000-0000-0000-000000000000', 'f1666666-6666-6666-6666-666666666666', 'T1', 'ready_for_meeting', '2025-03-10 09:00+00', '2025-03-10 09:00+00', false);

-- Le prix reformulé après le marché (M94), écrit avant la conclusion.
insert into public.live_seller_summary (project_id, agency_id, seller_revised_property_price) values
  ('f1c00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 395000),
  ('f1c00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 480000);

-- Les conclusions. A1 : exclusif, compromis et vente ; A2 : simple, compromis ; A3 : exclusif ;
-- A4 : à relancer ; l'exemple, B1 (exclusif), la démonstration, les tests.
insert into public.project_meeting_conclusions
  (project_id, agency_id, outcome, mandate_type, concluded_at, frozen_seller_perceived_price,
   frozen_advisor_analysis, commercialization_price, compromise_signed_on, deed_planned_on,
   sale_buyer_origin, deed_signed_on, sale_price, follow_up_motive)
values
  ('f1c00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-12 10:00+00', 400000, 380000, 390000, '2025-03-25', '2025-03-30', 'outside', '2025-03-30', 385000, null),
  ('f1c00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'signed', 'simple',
   '2025-03-14 10:00+00', 500000, 450000, 470000, '2025-03-30', '2025-04-15', 'outside', null, null, null),
  ('f1c00000-0000-0000-0000-000000000003', 'f1aaaaaa-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-15 10:00+00', 600000, 600000, 600000, null, null, null, null, null, null),
  ('f1c00000-0000-0000-0000-000000000004', 'f1aaaaaa-0000-0000-0000-000000000000', 'follow_up', null,
   '2025-03-16 10:00+00', 300000, null, null, null, null, null, null, null, 'thinking_price'),
  ('f1c00000-0000-0000-0000-00000000000a', 'f1aaaaaa-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-16 10:00+00', 700000, 700000, 700000, null, null, null, null, null, null),
  ('f1c00000-0000-0000-0000-00000000000c', 'f1bbbbbb-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-06 10:00+00', 1000000, null, 1000000, null, null, null, null, null, null),
  ('f1c00000-0000-0000-0000-00000000000d', 'f1dddddd-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-10 10:00+00', 800000, 800000, 800000, null, null, null, null, null, null),
  ('f1c00000-0000-0000-0000-00000000000e', 'f1eeeeee-0000-0000-0000-000000000000', 'signed', 'exclusive',
   '2025-03-10 10:00+00', 800000, 800000, 800000, null, null, null, null, null, null);

-- §1 — les droits.
do $$
begin
  if has_function_privilege('anon', 'public.pilotage_counts(date, date)', 'execute')
     or has_function_privilege('authenticated', 'public.pilotage_counts(date, date)', 'execute')
     or has_function_privilege('anon', 'public.pilotage_counted_agencies()', 'execute')
     or has_function_privilege('authenticated', 'public.pilotage_counted_agencies()', 'execute') then
    raise exception 'FAIL 1: le navigateur ou anon peut appeler le pilotage';
  end if;
  if not has_function_privilege('service_role', 'public.pilotage_counts(date, date)', 'execute')
     or not has_function_privilege('service_role', 'public.pilotage_counted_agencies()', 'execute') then
    raise exception 'FAIL 1: la clé de service ne peut pas appeler le pilotage';
  end if;
  if exists (
    select 1 from pg_proc
     where proname in ('pilotage_counts', 'pilotage_counted_agencies')
       and pronamespace = 'public'::regnamespace
       and (not prosecdef or not ('search_path=""' = any (coalesce(proconfig, '{}'))))
  ) then
    raise exception 'FAIL 1: une fonction du pilotage n''est pas security definer sans chemin de recherche';
  end if;
end $$;

-- §2 — ne comptent jamais : la démonstration, les tests ; leurs plafonds non plus.
do $$
begin
  if (select array_agg(c.agency_id order by c.agency_name)
        from public.pilotage_counted_agencies() c
       where c.agency_id in ('f1aaaaaa-0000-0000-0000-000000000000', 'f1bbbbbb-0000-0000-0000-000000000000',
                             'f1dddddd-0000-0000-0000-000000000000', 'f1eeeeee-0000-0000-0000-000000000000'))
     is distinct from array['f1aaaaaa-0000-0000-0000-000000000000', 'f1bbbbbb-0000-0000-0000-000000000000']::uuid[] then
    raise exception 'FAIL 2: les agences comptées ne sont pas A et B seules';
  end if;
  if (select (c.search_cap_cents, c.ai_cap_cents)::text from public.pilotage_counted_agencies() c
       where c.agency_id = 'f1aaaaaa-0000-0000-0000-000000000000') <> '(5000,2000)'
     or (select (c.search_cap_cents, c.ai_cap_cents)::text from public.pilotage_counted_agencies() c
          where c.agency_id = 'f1bbbbbb-0000-0000-0000-000000000000') <> '(,)' then
    raise exception 'FAIL 2: les plafonds d''aujourd''hui ne sont pas rendus tels quels';
  end if;
  if exists (
    select 1 from public.pilotage_counts('2025-01-01', '2025-06-01') c
     where c.agency_id in ('f1dddddd-0000-0000-0000-000000000000', 'f1eeeeee-0000-0000-0000-000000000000')
  ) then
    raise exception 'FAIL 2: la démonstration ou les tests sont comptés';
  end if;
end $$;

-- §3 — vendeur, mars 2025 (Paris).
select pg_temp.expect('3 dossiers A (le 1er mars à Paris compte, le 1er avril non ; ni exemple ni archivé)',
  'vendeur', 'dossiers', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 5);
select pg_temp.expect('3 dossiers A en avril',
  'vendeur', 'dossiers', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-04-01', '2025-05-01', 1);
select pg_temp.expect('3 dossiers au total', 'vendeur', 'dossiers', null, '2025-03-01', '2025-04-01', 6);
select pg_temp.expect('3 Live lancés A', 'vendeur', 'live_lances', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 3);
select pg_temp.expect('3 rendez-vous conclus A', 'vendeur', 'rdv_conclus', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 4);
select pg_temp.expect('3 mandats signés A', 'vendeur', 'mandats_signes', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 3);
select pg_temp.expect('3 mandats signés au total', 'vendeur', 'mandats_signes', null, '2025-03-01', '2025-04-01', 4);
select pg_temp.expect('3 part d''exclusifs A', 'vendeur', 'part_exclusifs', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 66.67, 3);
select pg_temp.expect('3 part d''exclusifs B, sous le seuil', 'vendeur', 'part_exclusifs', 'f1bbbbbb-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null, 1);
-- B est sous le seuil : le total ne se montre pas (sinon 4 × 75 − 3 × 66,67 rendrait B).
select pg_temp.expect('3 part d''exclusifs au total, masquée avec B', 'vendeur', 'part_exclusifs', null, '2025-03-01', '2025-04-01', null, 4);
select pg_temp.expect('3 prix au départ A (médiane de 4)', 'vendeur', 'prix_depart', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 450000, 4);
select pg_temp.expect('3 prix au départ au total, masqué avec B', 'vendeur', 'prix_depart', null, '2025-03-01', '2025-04-01', null, 5);
select pg_temp.expect('3 prix après le marché A, sous le seuil', 'vendeur', 'prix_apres_marche', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null, 2);
select pg_temp.expect('3 prix du mandat A', 'vendeur', 'prix_mandat', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 470000, 3);
select pg_temp.expect('3 prix du mandat au total, masqué avec B', 'vendeur', 'prix_mandat', null, '2025-03-01', '2025-04-01', null, 4);
-- B n'a pas d'analyse du conseiller : le total se lit, celui de A seul.
select pg_temp.expect('3 face au conseiller au total, B sans fait', 'vendeur', 'ecart_conseiller', null, '2025-03-01', '2025-04-01', 2.36, 3);
select pg_temp.expect('3 prix de vente A, sous le seuil', 'vendeur', 'prix_vente', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null, 1);
select pg_temp.expect('3 du départ au mandat A', 'vendeur', 'depart_au_mandat', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', -2.83, 3);
select pg_temp.expect('3 face au conseiller A', 'vendeur', 'ecart_conseiller', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 2.36, 3);
select pg_temp.expect('3 délai mandat → compromis A, sous le seuil', 'vendeur', 'delai_compromis', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null, 2);

-- Le seuil tombe à trois : un troisième compromis en mars, et la médiane se lit (13,08 ; 16,08 ;
-- 6,08 jours → 13,08).
update public.project_meeting_conclusions
   set compromise_signed_on = '2025-03-21', deed_planned_on = '2025-04-20', sale_buyer_origin = 'outside'
 where project_id = 'f1c00000-0000-0000-0000-000000000003';
select pg_temp.expect('3 délai mandat → compromis A, à trois', 'vendeur', 'delai_compromis', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 13.08, 3);

-- §4 — acquéreur. Trois fiches en mars, une archivée, une de démonstration ; une en B.
insert into public.buyers (id, agency_id, advisor_id, name, cities, created_at, archived_at, demo) values
  ('f1d00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'K1', array['Vence'], '2025-03-01 09:00+00', null, false),
  ('f1d00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'K2', array['Vence'], '2025-03-02 09:00+00', null, false),
  ('f1d00000-0000-0000-0000-000000000003', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'K3', array['Vence'], '2025-03-03 09:00+00', null, false),
  ('f1d00000-0000-0000-0000-00000000000a', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'KA', array['Vence'], '2025-03-04 09:00+00', '2025-03-20 09:00+00', false),
  ('f1d00000-0000-0000-0000-00000000000d', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1111111-1111-1111-1111-111111111111', 'KD', array['Vence'], '2025-03-05 09:00+00', null, true),
  ('f1d00000-0000-0000-0000-00000000000b', 'f1bbbbbb-0000-0000-0000-000000000000', 'f1444444-4444-4444-4444-444444444444', 'KB', array['Vence'], '2025-03-06 09:00+00', null, false);
-- Les sélections : S1 (K1) présentée le 09/03 et partagée le 12/03 ; S2 (K2) partagée le 11/03,
-- un de ses biens retiré ; S3 (K3) jamais envoyée ; SA (la fiche archivée) présentée.
insert into public.buyer_selections (id, agency_id, buyer_id, presented_at) values
  ('f1e00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', '2025-03-09 10:00+00'),
  ('f1e00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000002', null),
  ('f1e00000-0000-0000-0000-000000000003', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000003', null),
  ('f1e00000-0000-0000-0000-00000000000a', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-00000000000a', '2025-03-09 10:00+00');
insert into public.buyer_selection_items (id, agency_id, selection_id, position, source, reference, label, removed_at) values
  ('f1f00000-0000-0000-0000-000000000011', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-000000000001', 1, 'listing', 'https://ex.invalid/a', 'Maison', null),
  ('f1f00000-0000-0000-0000-000000000012', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-000000000001', 2, 'listing', 'https://ex.invalid/b', 'Maison', null),
  ('f1f00000-0000-0000-0000-000000000021', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-000000000002', 1, 'listing', 'https://ex.invalid/a', 'Maison', null),
  ('f1f00000-0000-0000-0000-000000000022', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-000000000002', 2, 'listing', 'https://ex.invalid/c', 'Maison', '2025-03-11 08:00+00'),
  ('f1f00000-0000-0000-0000-000000000031', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-000000000003', 1, 'listing', 'https://ex.invalid/d', 'Maison', null),
  ('f1f00000-0000-0000-0000-0000000000a1', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1e00000-0000-0000-0000-00000000000a', 1, 'listing', 'https://ex.invalid/a', 'Maison', null);
insert into public.buyer_events (agency_id, buyer_id, kind, selection_id, occurred_at, created_by) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000002', 'link_shared',
   'f1e00000-0000-0000-0000-000000000002', '2025-03-11 10:00+00', 'f1111111-1111-1111-1111-111111111111'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'link_shared',
   'f1e00000-0000-0000-0000-000000000001', '2025-03-12 10:00+00', 'f1111111-1111-1111-1111-111111111111');
-- Les réponses : K1 « Pas pour moi » sur A, en présentation puis par le lien ; K2 veut visiter A.
insert into public.buyer_item_responses (agency_id, buyer_id, selection_item_id, answer, reasons, answered_during, answered_at) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'f1f00000-0000-0000-0000-000000000011',
   'no', array['price', 'surface'], 'presentation', '2025-03-09 10:05+00'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'f1f00000-0000-0000-0000-000000000011',
   'no', array['price'], 'dossier', '2025-03-10 10:00+00'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000002', 'f1f00000-0000-0000-0000-000000000021',
   'visit', '{}', 'dossier', '2025-03-11 10:00+00');
-- Les visites : K1 faite le 11/03 (10 jours après sa fiche), K2 le 14/03 (12 jours), K3 le 23/03
-- (20 jours, « Pas pour moi », gêné par le prix et la luminosité) puis une seconde le 25/03 ; une
-- annulée ; celle de la fiche archivée.
insert into public.buyer_visit_requests
  (agency_id, buyer_id, buyer_selection_item_id, requested_during, requested_at, visited_at, cancelled_at,
   outcome, opinion, disliked)
values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'f1f00000-0000-0000-0000-000000000011',
   'conseiller', '2025-03-05 09:00+00', '2025-03-11 10:00+00', null, 'visited', null, '{}'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000002', 'f1f00000-0000-0000-0000-000000000021',
   'dossier', '2025-03-06 09:00+00', '2025-03-14 09:00+00', null, 'visited', null, '{}'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000003', 'f1f00000-0000-0000-0000-000000000031',
   'conseiller', '2025-03-07 09:00+00', '2025-03-23 09:00+00', null, 'declined', 'not_for_me', array['price', 'light']),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000003', 'f1f00000-0000-0000-0000-000000000031',
   'conseiller', '2025-03-24 09:00+00', '2025-03-25 09:00+00', null, 'visited', null, '{}'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'f1f00000-0000-0000-0000-000000000012',
   'conseiller', '2025-03-08 09:00+00', null, '2025-03-09 09:00+00', 'to_plan', null, '{}'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-00000000000a', 'f1f00000-0000-0000-0000-0000000000a1',
   'conseiller', '2025-03-08 09:00+00', '2025-03-10 09:00+00', null, 'visited', null, '{}');

select pg_temp.expect('4 fiches A (ni archivée, ni démonstration)', 'acquereur', 'fiches', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 3);
select pg_temp.expect('4 fiches au total', 'acquereur', 'fiches', null, '2025-03-01', '2025-04-01', 4);
select pg_temp.expect('4 biens envoyés A (une fois par fiche, retiré exclu)', 'acquereur', 'biens_envoyes', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 3);
select pg_temp.expect('4 réponses A (un bien, une réponse)', 'acquereur', 'reponses', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 2);
select pg_temp.expect('4 visites demandées A (annulée exclue)', 'acquereur', 'visites_demandees', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 4);
select pg_temp.expect('4 visites faites A', 'acquereur', 'visites_faites', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 4);
select pg_temp.expect('4 délai fiche → première visite A', 'acquereur', 'delai_premiere_visite', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 12, 3);

-- Le mois en cours : un envoi noté, un bon de visite, une offre signée et acceptée, une offre déjà
-- faite et acceptée (la base date elle-même ce qui est signé).
insert into public.buyer_proposals (agency_id, buyer_id, property_key, source, reference, origin, label) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001', 'listing:ex:a', 'listing',
   'https://ex.invalid/a', 'competitor', 'Maison');
insert into public.buyer_documents
  (id, agency_id, buyer_id, kind, template_version, fields, rendered_text, content_sha256, signature_paths, valid_until)
values
  ('f1900000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000001',
   'visit_voucher', 'v1', '{}', 'BON', repeat('a', 64), array['f1aaaaaa-0000-0000-0000-000000000000/b/signature-1.png'], null),
  ('f1900000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000002',
   'purchase_offer', 'v1', '{}', 'OFFRE', repeat('a', 64), array['f1aaaaaa-0000-0000-0000-000000000000/o/signature-1.png'],
   current_date + 7);
insert into public.buyer_document_acceptances (agency_id, document_id, decision, signer_names, signature_paths) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1900000-0000-0000-0000-000000000002', 'accepted',
   array['M. Vendeur'], array['f1aaaaaa-0000-0000-0000-000000000000/o/vendeur-1.png']);
insert into public.buyer_outside_offers
  (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on, noted_by)
values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'f1d00000-0000-0000-0000-000000000003', 'f1f00000-0000-0000-0000-000000000031',
   400000, (now() at time zone 'Europe/Paris')::date, 'accepted', (now() at time zone 'Europe/Paris')::date,
   'f1111111-1111-1111-1111-111111111111');
do $$
declare
  v_from date := date_trunc('month', now() at time zone 'Europe/Paris')::date;
  v_to date := (date_trunc('month', now() at time zone 'Europe/Paris') + interval '1 month')::date;
  v_a uuid := 'f1aaaaaa-0000-0000-0000-000000000000';
begin
  perform pg_temp.expect('4 biens envoyés A ce mois-ci (un envoi noté)', 'acquereur', 'biens_envoyes', v_a, v_from, v_to, 1);
  perform pg_temp.expect('4 bons de visite A', 'acquereur', 'bons_de_visite', v_a, v_from, v_to, 1);
  perform pg_temp.expect('4 offres A (signée et déjà faite)', 'acquereur', 'offres', v_a, v_from, v_to, 2);
  perform pg_temp.expect('4 offres acceptées A', 'acquereur', 'offres_acceptees', v_a, v_from, v_to, 2);
end $$;

-- §5 — les raisons de refus : le prix une fois sur les réponses (deux moments, un bien) et une fois
-- après la visite.
-- Le même « Pas pour moi · le prix » en présentation puis par le lien : une fois.
select pg_temp.expect('5 refus : le prix', 'refus', 'price', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 2);
select pg_temp.expect('5 refus : la surface', 'refus', 'surface', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1);
select pg_temp.expect('5 refus : la luminosité', 'refus', 'light', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1);
select pg_temp.expect('5 refus : une raison que personne n''a donnée', 'refus', 'parking', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null);

-- §6 — prospection : p1 concurrent de deux mandats et démarché pour un acquéreur, compté une fois ;
-- p2 et sa collaboration obtenue ; p3 démarché et sa collaboration refusée ; le concurrent d'un
-- dossier d'exemple.
insert into public.comparables (id, agency_id, project_id, title, price, surface_area, is_selected, display_order,
                                listing_url, prospecting_handed_at, prospecting_meeting_at, prospecting_collaboration_at) values
  ('f1b00000-0000-0000-0000-000000000001', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1c00000-0000-0000-0000-000000000004',
   'p1', 300000, 60, true, 0, 'https://ex.invalid/p1', '2025-03-05 09:00+00', '2025-03-10 09:00+00', null),
  ('f1b00000-0000-0000-0000-000000000002', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1c00000-0000-0000-0000-000000000005',
   'p1', 300000, 60, true, 0, 'https://ex.invalid/p1', '2025-03-06 09:00+00', null, null),
  ('f1b00000-0000-0000-0000-000000000003', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1c00000-0000-0000-0000-000000000004',
   'p2', 300000, 60, true, 1, 'https://ex.invalid/p2', '2025-03-08 09:00+00', null, '2025-03-20 09:00+00'),
  ('f1b00000-0000-0000-0000-00000000000a', 'f1aaaaaa-0000-0000-0000-000000000000', 'f1c00000-0000-0000-0000-00000000000a',
   'p4', 300000, 60, true, 0, 'https://ex.invalid/p4', '2025-03-10 09:00+00', null, null);
insert into public.buyer_prospects (agency_id, listing_url, listing_key, prospecting_handed_at, prospecting_collaboration_declined_at) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'https://ex.invalid/p1', 'ex:p1', '2025-03-07 09:00+00', null),
  ('f1aaaaaa-0000-0000-0000-000000000000', 'https://ex.invalid/p3', 'ex:p3', '2025-03-09 09:00+00', '2025-03-21 09:00+00');
select pg_temp.expect('6 démarchés A (un bien une fois, exemple exclu)', 'prospection', 'demarches', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 3);
select pg_temp.expect('6 rendez-vous A', 'prospection', 'rdv', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1);
select pg_temp.expect('6 collaborations obtenues A', 'prospection', 'collaborations_obtenues', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1);
select pg_temp.expect('6 collaborations refusées A', 'prospection', 'collaborations_refusees', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1);
select pg_temp.expect('6 mandats rentrés A : aucun', 'prospection', 'mandats_rentres', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null);

-- §7 — plateforme : les coûts de mars, puis les comptes d'aujourd'hui.
insert into public.stream_estate_usage (agency_id, adverts, created_at) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 40, '2025-03-10 09:00+00'),
  ('f1aaaaaa-0000-0000-0000-000000000000', 20, '2025-03-11 09:00+00'),
  ('f1dddddd-0000-0000-0000-000000000000', 99, '2025-03-11 09:00+00');
insert into public.ai_usage (agency_id, purpose, model, cost_millicents, created_at) values
  ('f1aaaaaa-0000-0000-0000-000000000000', 'notes', 'eu.anthropic.claude-sonnet-4-6', 1500, '2025-03-10 09:00+00');
select pg_temp.expect('7 coût de la recherche A (centimes)', 'plateforme', 'cout_recherche_cents', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 60);
select pg_temp.expect('7 coût de l''IA A (millièmes de centime)', 'plateforme', 'cout_ia_millicents', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', 1500);
do $$
declare
  v_from date := date_trunc('month', now() at time zone 'Europe/Paris')::date;
  v_to date := (date_trunc('month', now() at time zone 'Europe/Paris') + interval '1 month')::date;
begin
  perform pg_temp.expect('7 comptes A (le retiré exclu)', 'plateforme', 'comptes', 'f1aaaaaa-0000-0000-0000-000000000000', v_from, v_to, 2);
  perform pg_temp.expect('7 comptes actifs A (une connexion, une session)', 'plateforme', 'comptes_actifs', 'f1aaaaaa-0000-0000-0000-000000000000', v_from, v_to, 2);
  perform pg_temp.expect('7 comptes B', 'plateforme', 'comptes', 'f1bbbbbb-0000-0000-0000-000000000000', v_from, v_to, 1);
  perform pg_temp.expect('7 comptes actifs B : aucun', 'plateforme', 'comptes_actifs', 'f1bbbbbb-0000-0000-0000-000000000000', v_from, v_to, null);
  -- Un mois passé n'a pas de comptes : la base n'en garde pas l'historique.
  perform pg_temp.expect('7 comptes en mars 2025 : rien', 'plateforme', 'comptes', 'f1aaaaaa-0000-0000-0000-000000000000', '2025-03-01', '2025-04-01', null);
end $$;

-- §8 — une période hors bornes est refusée.
do $$
begin
  begin
    perform * from public.pilotage_counts('2025-04-01', '2025-03-01');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 8: une période à l''envers est acceptée';
end $$;
do $$
begin
  begin
    perform * from public.pilotage_counts('2019-01-01', '2025-03-01');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 8: une période de plus de cinq ans est acceptée';
end $$;
do $$
begin
  begin
    perform * from public.pilotage_counts('2025-03-10', '2025-04-01');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 8: une période qui ne commence pas le 1er du mois est acceptée';
end $$;
do $$
begin
  begin
    perform * from public.pilotage_counts('2025-03-01', '2025-03-11');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 8: une période qui ne finit pas le 1er du mois est acceptée';
end $$;
do $$
begin
  begin
    perform * from public.pilotage_counts(null, '2025-03-01');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 8: une période sans début est acceptée';
end $$;

select 'pilotage.sql : tout est vert' as resultat;

rollback;
