-- Lot K (Jean-Guy, 07/12) — l'acquéreur propose un jour et une heure, prouvé dans la base :
--   §1 les deux fonctions remplacées : un seul exemplaire chacune (l'ancien n'existe plus), fermées
--      au navigateur, ouvertes au serveur ; les colonnes fermées au navigateur en écriture ;
--   §2 l'appel du code de `main` (quatre arguments nommés) écrit exactement comme avant, et ne pose
--      aucune proposition ;
--   §3 le lien : ses propositions sur la demande de chaque bien qu'il veut visiter (une demande
--      vivante les reçoit en plus, sans doublon, triées ; une demande « depuis le dossier » naît avec
--      elles), sur la sélection celles du lien seules ; sans « Je veux le visiter », rien de gardé ;
--   §4 les refus, sans rien écrire : plus de trois, une passée, au-delà de trois mois ; la forme
--      (pas un quart d'heure, un doublon, un nul, trop nombreuses) refusée par la base ;
--   §5 la présentation : l'appel de `main` comme avant ; ses propositions s'ajoutent aux demandes
--      vivantes des biens qu'il veut visiter, jamais à un bien retiré ; terminée, rien ne se réécrit ;
--   §6 la borne de six : trois par le lien et trois pendant la présentation, sur la même demande.
--
--   docker exec -i supabase_db_acm-studio psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/jour_et_heure_proposes.sql

begin;

insert into auth.users (id, email) values
  ('1a000000-0000-0000-0000-0000000000a1', 'ca@lotk.test');
insert into public.agencies (id, name) values
  ('1a000000-1111-0000-0000-000000000000', 'Agence A lot K');
insert into public.profiles (id, agency_id, first_name, last_name, email, role) values
  ('1a000000-0000-0000-0000-0000000000a1', '1a000000-1111-0000-0000-000000000000', 'Carl', 'Conseiller', 'ca@lotk.test', 'advisor');
insert into public.buyers (id, agency_id, advisor_id, name, cities) values
  ('1a000000-2222-0000-0000-000000000000', '1a000000-1111-0000-0000-000000000000', '1a000000-0000-0000-0000-0000000000a1', 'Famille Test', array['Vence']);
-- Quatre sélections : M (l'appel de main), L (le lien), N (sans visite), P (la présentation).
insert into public.buyer_selections (id, agency_id, buyer_id) values
  ('1a000000-3333-0000-0000-00000000000d', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000'),
  ('1a000000-3333-0000-0000-00000000000a', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000'),
  ('1a000000-3333-0000-0000-00000000000b', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000'),
  ('1a000000-3333-0000-0000-00000000000c', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000');
insert into public.buyer_selection_items (id, agency_id, selection_id, position, source, reference, label) values
  ('1a000000-4444-0000-0000-0000000000d1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000d', 1, 'listing', 'https://exemple.invalid/m', 'M'),
  ('1a000000-4444-0000-0000-0000000000a1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a', 1, 'listing', 'https://exemple.invalid/a', 'A'),
  ('1a000000-4444-0000-0000-0000000000a2', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a', 2, 'listing', 'https://exemple.invalid/b', 'B'),
  ('1a000000-4444-0000-0000-0000000000a3', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a', 3, 'listing', 'https://exemple.invalid/c', 'C'),
  ('1a000000-4444-0000-0000-0000000000b1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000b', 1, 'listing', 'https://exemple.invalid/n', 'N'),
  ('1a000000-4444-0000-0000-0000000000c1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000c', 1, 'listing', 'https://exemple.invalid/p', 'P'),
  ('1a000000-4444-0000-0000-0000000000c2', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000c', 2, 'listing', 'https://exemple.invalid/q', 'Q'),
  ('1a000000-4444-0000-0000-0000000000c3', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000c', 3, 'listing', 'https://exemple.invalid/r', 'R');
-- Une demande vivante « pendant la présentation » sur A, avec une proposition déjà là.
insert into public.buyer_visit_requests (id, agency_id, buyer_id, buyer_selection_item_id, requested_during, proposed_moments) values
  ('1a000000-5555-0000-0000-0000000000a1', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000',
   '1a000000-4444-0000-0000-0000000000a1', 'presentation', array[date_trunc('hour', now()) + interval '5 days']);

create function pg_temp.act_as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform set_config('role', 'service_role', true);
end $$;
create function pg_temp.attempt(p_sql text) returns text language plpgsql as $$
declare v_rows int;
begin
  execute p_sql;
  get diagnostics v_rows = row_count;
  return v_rows::text;
exception
  when insufficient_privilege then return 'refus';
  when raise_exception then return 'refus métier : ' || sqlerrm;
  when no_data_found then return 'refus métier : ' || sqlerrm;
  when check_violation then return 'refus de forme';
end $$;
create function pg_temp.expect(p_label text, p_got text, p_want text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then
    raise exception 'FAIL % : attendu %, obtenu %', p_label, p_want, p_got;
  end if;
  raise notice 'ok — %', p_label;
end $$;
-- Un instant à venir, à l'heure pile (donc au quart d'heure), dans N jours.
create function pg_temp.in_days(p_days int) returns timestamptz language sql as $$
  select date_trunc('hour', now()) + make_interval(days => p_days)
$$;

-- §1
select pg_temp.expect('§1 l''ancienne réponse du lien n''existe plus',
  (to_regprocedure('public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[])') is null)::text, 'true');
select pg_temp.expect('§1 l''ancienne fin de présentation n''existe plus',
  (to_regprocedure('public.finish_buyer_presentation(uuid, uuid, jsonb, text[])') is null)::text, 'true');
select pg_temp.expect('§1 un seul exemplaire de chacune',
  (select count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('submit_buyer_dossier_answers', 'finish_buyer_presentation')), '2');
select pg_temp.expect('§1 les deux fonctions et le nettoyage fermés au navigateur',
  (has_function_privilege('authenticated', 'public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   or has_function_privilege('anon', 'public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   or has_function_privilege('authenticated', 'public.finish_buyer_presentation(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   or has_function_privilege('anon', 'public.finish_buyer_presentation(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   or has_function_privilege('authenticated', 'public.clean_proposed_moments(timestamptz[])', 'execute')
   or has_function_privilege('anon', 'public.clean_proposed_moments(timestamptz[])', 'execute')
   or has_function_privilege('authenticated', 'public.proposed_moments_ok(timestamptz[], integer)', 'execute')
   or has_function_privilege('anon', 'public.proposed_moments_ok(timestamptz[], integer)', 'execute'))::text, 'false');
select pg_temp.expect('§1 ouvertes au serveur',
  (has_function_privilege('service_role', 'public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   and has_function_privilege('service_role', 'public.finish_buyer_presentation(uuid, uuid, jsonb, text[], timestamptz[])', 'execute')
   and has_function_privilege('service_role', 'public.clean_proposed_moments(timestamptz[])', 'execute')
   and has_function_privilege('service_role', 'public.proposed_moments_ok(timestamptz[], integer)', 'execute'))::text, 'true');
select pg_temp.expect('§1 les propositions fermées au navigateur, en écriture',
  (has_column_privilege('authenticated', 'public.buyer_selections', 'dossier_proposals', 'UPDATE')
   or has_column_privilege('authenticated', 'public.buyer_selections', 'dossier_proposals', 'INSERT')
   or has_column_privilege('authenticated', 'public.buyer_visit_requests', 'proposed_moments', 'UPDATE')
   or has_column_privilege('authenticated', 'public.buyer_visit_requests', 'proposed_moments', 'INSERT'))::text, 'false');

select pg_temp.act_as_service();

-- §2 l'appel de main : quatre arguments nommés, comme PostgREST les passe.
select pg_temp.expect('§2 l''appel de main est accepté',
  public.submit_buyer_dossier_answers(
    p_agency_id => '1a000000-1111-0000-0000-000000000000',
    p_selection_id => '1a000000-3333-0000-0000-00000000000d',
    p_answers => '[{"itemId":"1a000000-4444-0000-0000-0000000000d1","answer":"visit"}]'::jsonb,
    p_availability => array['sunday', 'sat_morning'])::text, '1');
select pg_temp.expect('§2 comme avant : une demande « depuis le dossier » avec ses créneaux, sans proposition',
  (select requested_during || ' ' || availability::text || ' ' || proposed_moments::text from public.buyer_visit_requests
   where buyer_selection_item_id = '1a000000-4444-0000-0000-0000000000d1'),
  'dossier {sat_morning,sunday} {}');
select pg_temp.expect('§2 la sélection garde ses créneaux, sans proposition',
  (select dossier_availability::text || ' ' || dossier_proposals::text from public.buyer_selections
   where id = '1a000000-3333-0000-0000-00000000000d'),
  '{sat_morning,sunday} {}');

-- §4 les refus d'abord : rien ne doit être écrit.
select pg_temp.expect('§4 plus de trois propositions : refusé',
  pg_temp.attempt(format($$select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a',
    '[{"itemId":"1a000000-4444-0000-0000-0000000000a1","answer":"visit"}]'::jsonb, '{}', array[%L, %L, %L, %L]::timestamptz[])$$,
    pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(4))),
  'refus métier : too_many_proposals');
select pg_temp.expect('§4 une proposition passée : refusée',
  pg_temp.attempt(format($$select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a',
    '[{"itemId":"1a000000-4444-0000-0000-0000000000a1","answer":"visit"}]'::jsonb, '{}', array[%L]::timestamptz[])$$,
    pg_temp.in_days(-1))),
  'refus métier : proposal_out_of_range');
select pg_temp.expect('§4 au-delà de trois mois : refusée',
  pg_temp.attempt(format($$select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a',
    '[{"itemId":"1a000000-4444-0000-0000-0000000000a1","answer":"visit"}]'::jsonb, '{}', array[%L]::timestamptz[])$$,
    pg_temp.in_days(120))),
  'refus métier : proposal_out_of_range');
select pg_temp.expect('§4 pas au quart d''heure : refusée par la base',
  pg_temp.attempt(format($$select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a',
    '[{"itemId":"1a000000-4444-0000-0000-0000000000a1","answer":"visit"}]'::jsonb, '{}', array[%L]::timestamptz[])$$,
    pg_temp.in_days(2) + interval '7 minutes')),
  'refus de forme');
select pg_temp.expect('§4 rien n''a été écrit par les refus',
  (select count(*)::text from public.buyer_item_responses r join public.buyer_selection_items i on i.id = r.selection_item_id
   where i.selection_id = '1a000000-3333-0000-0000-00000000000a'), '0');
select pg_temp.expect('§4 la demande vivante de A n''a rien reçu',
  (select cardinality(proposed_moments)::text from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000a1'), '1');
reset role;
select pg_temp.expect('§4 la forme : un doublon refusé par la base',
  pg_temp.attempt(format($$update public.buyer_visit_requests set proposed_moments = array[%L, %L]::timestamptz[]
    where id = '1a000000-5555-0000-0000-0000000000a1'$$, pg_temp.in_days(2), pg_temp.in_days(2))),
  'refus de forme');
select pg_temp.expect('§4 la forme : un nul refusé par la base',
  pg_temp.attempt(format($$update public.buyer_visit_requests set proposed_moments = array[%L, null]::timestamptz[]
    where id = '1a000000-5555-0000-0000-0000000000a1'$$, pg_temp.in_days(2))),
  'refus de forme');
select pg_temp.expect('§4 la forme : quatre sur la sélection refusées par la base',
  pg_temp.attempt(format($$update public.buyer_selections set dossier_proposals = array[%L, %L, %L, %L]::timestamptz[]
    where id = '1a000000-3333-0000-0000-00000000000a'$$, pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(4))),
  'refus de forme');
select pg_temp.expect('§4 la forme : sept sur une demande refusées par la base',
  pg_temp.attempt(format($$update public.buyer_visit_requests set proposed_moments = array[%L, %L, %L, %L, %L, %L, %L]::timestamptz[]
    where id = '1a000000-5555-0000-0000-0000000000a1'$$, pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3),
    pg_temp.in_days(4), pg_temp.in_days(6), pg_temp.in_days(7), pg_temp.in_days(8))),
  'refus de forme');

-- §3 le lien
select pg_temp.act_as_service();
select pg_temp.expect('§3 trois réponses écrites',
  public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000a',
    '[{"itemId":"1a000000-4444-0000-0000-0000000000a1","answer":"visit"},
      {"itemId":"1a000000-4444-0000-0000-0000000000a2","answer":"visit"},
      {"itemId":"1a000000-4444-0000-0000-0000000000a3","answer":"no","reasons":["price"]}]'::jsonb,
    array['sat_morning'],
    array[pg_temp.in_days(3), pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(5)])::text, '3');
select pg_temp.expect('§3 la demande vivante de A reçoit ses propositions en plus, sans doublon, triées',
  (select proposed_moments = array[pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(5)]
   from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000a1')::text, 'true');
select pg_temp.expect('§3 une demande « depuis le dossier » naît sur B, avec elles',
  (select requested_during || ' ' || (proposed_moments = array[pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(5)])::text
   from public.buyer_visit_requests where buyer_selection_item_id = '1a000000-4444-0000-0000-0000000000a2'),
  'dossier true');
select pg_temp.expect('§3 « Pas pour moi » : aucune demande',
  (select count(*)::text from public.buyer_visit_requests where buyer_selection_item_id = '1a000000-4444-0000-0000-0000000000a3'), '0');
select pg_temp.expect('§3 la sélection garde celles du lien, triées, sans doublon',
  (select dossier_proposals = array[pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(5)]
   from public.buyer_selections where id = '1a000000-3333-0000-0000-00000000000a')::text, 'true');
select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000b',
  '[{"itemId":"1a000000-4444-0000-0000-0000000000b1","answer":"maybe"}]'::jsonb, array['sunday'], array[pg_temp.in_days(2)]);
select pg_temp.expect('§3 sans « Je veux le visiter » : ni créneau ni proposition gardés',
  (select dossier_availability::text || ' ' || dossier_proposals::text from public.buyer_selections
   where id = '1a000000-3333-0000-0000-00000000000b'), '{} {}');

-- §5 la présentation : P et Q « visiter », R retiré ; une demande vivante sur P et R.
insert into public.buyer_item_responses (agency_id, buyer_id, selection_item_id, answer, answered_during) values
  ('1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000', '1a000000-4444-0000-0000-0000000000c1', 'visit', 'presentation'),
  ('1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000', '1a000000-4444-0000-0000-0000000000c3', 'visit', 'presentation');
insert into public.buyer_visit_requests (id, agency_id, buyer_id, buyer_selection_item_id, requested_during) values
  ('1a000000-5555-0000-0000-0000000000c1', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000',
   '1a000000-4444-0000-0000-0000000000c1', 'presentation'),
  ('1a000000-5555-0000-0000-0000000000c3', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000',
   '1a000000-4444-0000-0000-0000000000c3', 'presentation');
update public.buyer_selection_items set removed_at = now() where id = '1a000000-4444-0000-0000-0000000000c3';
select pg_temp.expect('§5 l''appel de main est accepté',
  public.finish_buyer_presentation(
    p_agency_id => '1a000000-1111-0000-0000-000000000000',
    p_selection_id => '1a000000-3333-0000-0000-00000000000c',
    p_deck => '{"items":[]}'::jsonb,
    p_availability => array['weekday_evening'])::text, 'true');
select pg_temp.expect('§5 comme avant : ses créneaux sur P, aucune proposition',
  (select availability::text || ' ' || proposed_moments::text from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000c1'),
  '{weekday_evening} {}');
select pg_temp.expect('§5 terminée : rien ne se réécrit',
  public.finish_buyer_presentation('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000c',
    '{"items":[]}'::jsonb, array['sunday'], array[pg_temp.in_days(2)])::text, 'false');
select pg_temp.expect('§5 et sa demande n''a rien reçu de plus',
  (select availability::text || ' ' || proposed_moments::text from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000c1'),
  '{weekday_evening} {}');
-- Une autre présentation, avec ses propositions : E et F « visiter », F retiré, G sans réponse.
reset role;
insert into public.buyer_selections (id, agency_id, buyer_id) values
  ('1a000000-3333-0000-0000-00000000000e', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000');
insert into public.buyer_selection_items (id, agency_id, selection_id, position, source, reference, label) values
  ('1a000000-4444-0000-0000-0000000000e1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000e', 1, 'listing', 'https://exemple.invalid/e', 'E'),
  ('1a000000-4444-0000-0000-0000000000e2', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000e', 2, 'listing', 'https://exemple.invalid/f', 'F'),
  ('1a000000-4444-0000-0000-0000000000e3', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000e', 3, 'listing', 'https://exemple.invalid/g', 'G');
insert into public.buyer_item_responses (agency_id, buyer_id, selection_item_id, answer, answered_during) values
  ('1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000', '1a000000-4444-0000-0000-0000000000e1', 'visit', 'presentation'),
  ('1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000', '1a000000-4444-0000-0000-0000000000e2', 'visit', 'presentation');
insert into public.buyer_visit_requests (id, agency_id, buyer_id, buyer_selection_item_id, requested_during) values
  ('1a000000-5555-0000-0000-0000000000e1', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000',
   '1a000000-4444-0000-0000-0000000000e1', 'presentation'),
  ('1a000000-5555-0000-0000-0000000000e2', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000',
   '1a000000-4444-0000-0000-0000000000e2', 'presentation');
update public.buyer_selection_items set removed_at = now() where id = '1a000000-4444-0000-0000-0000000000e2';
select pg_temp.act_as_service();
select pg_temp.expect('§5 trop de propositions : refusée, rien de terminé',
  pg_temp.attempt(format($$select public.finish_buyer_presentation('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000e',
    '{"items":[]}'::jsonb, '{}', array[%L, %L, %L, %L]::timestamptz[])$$,
    pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3), pg_temp.in_days(4))),
  'refus métier : too_many_proposals');
select pg_temp.expect('§5 et la présentation n''est pas terminée',
  (select (presented_at is null)::text from public.buyer_selections where id = '1a000000-3333-0000-0000-00000000000e'), 'true');
select pg_temp.expect('§5 avec ses propositions : terminée',
  public.finish_buyer_presentation('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000e',
    '{"items":[]}'::jsonb, '{}', array[pg_temp.in_days(4), pg_temp.in_days(1)])::text, 'true');
select pg_temp.expect('§5 ses propositions sur E, triées',
  (select proposed_moments = array[pg_temp.in_days(1), pg_temp.in_days(4)]
   from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000e1')::text, 'true');
select pg_temp.expect('§5 jamais sur un bien retiré',
  (select proposed_moments::text from public.buyer_visit_requests where id = '1a000000-5555-0000-0000-0000000000e2'), '{}');
select pg_temp.expect('§5 G sans réponse : aucune demande',
  (select count(*)::text from public.buyer_visit_requests where buyer_selection_item_id = '1a000000-4444-0000-0000-0000000000e3'), '0');

-- §6 la borne de six : trois par le lien, puis trois autres pendant la présentation, sur la même
-- demande — toutes gardées, sans refus (gardien-sql, 07/12).
reset role;
insert into public.buyer_selections (id, agency_id, buyer_id) values
  ('1a000000-3333-0000-0000-00000000000f', '1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000');
insert into public.buyer_selection_items (id, agency_id, selection_id, position, source, reference, label) values
  ('1a000000-4444-0000-0000-0000000000f1', '1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000f', 1, 'listing', 'https://exemple.invalid/s', 'S');
select pg_temp.act_as_service();
select public.submit_buyer_dossier_answers('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000f',
  '[{"itemId":"1a000000-4444-0000-0000-0000000000f1","answer":"visit"}]'::jsonb, '{}',
  array[pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3)]);
reset role;
insert into public.buyer_item_responses (agency_id, buyer_id, selection_item_id, answer, answered_during) values
  ('1a000000-1111-0000-0000-000000000000', '1a000000-2222-0000-0000-000000000000', '1a000000-4444-0000-0000-0000000000f1', 'visit', 'presentation');
select pg_temp.act_as_service();
select pg_temp.expect('§6 trois de plus pendant la présentation : terminée',
  public.finish_buyer_presentation('1a000000-1111-0000-0000-000000000000', '1a000000-3333-0000-0000-00000000000f',
    '{"items":[]}'::jsonb, '{}', array[pg_temp.in_days(4), pg_temp.in_days(6), pg_temp.in_days(7)])::text, 'true');
select pg_temp.expect('§6 les six sur la même demande, triées',
  (select proposed_moments = array[pg_temp.in_days(1), pg_temp.in_days(2), pg_temp.in_days(3),
     pg_temp.in_days(4), pg_temp.in_days(6), pg_temp.in_days(7)]
   from public.buyer_visit_requests where buyer_selection_item_id = '1a000000-4444-0000-0000-0000000000f1')::text, 'true');

rollback;
