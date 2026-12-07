-- Lot K (demande de Jean-Guy, 07/12) — l'acquéreur propose un jour et une heure.
--
-- En plus des cinq créneaux larges (« Samedi matin »…), l'acquéreur peut proposer jusqu'à trois
-- jours et heures précis, sur le lien du dossier ou pendant la présentation. Ils se gardent comme
-- les créneaux :
--   - `buyer_visit_requests.proposed_moments` : ceux de la demande de visite, la réunion sans
--     doublon de ce qu'il a donné sur le lien et pendant la présentation (six au plus), triés ;
--   - `buyer_selections.dossier_proposals` : ceux donnés SUR LE LIEN, et eux seuls (trois au plus),
--     pour que la seconde ouverture redise ce qu'il a répondu (comme `dossier_availability`).
-- Les contraintes ne regardent que la forme (nombre, aucun nul, aucun doublon, au quart d'heure,
-- après le 01/12/2026), par une fonction immuable ; les bornes qui dépendent de maintenant (dans le
-- futur, trois mois au plus) sont vérifiées par les deux fonctions d'écriture, jamais par une
-- contrainte (une ligne vraie hier ne doit pas devenir fausse demain).
--
-- Les deux fonctions d'écriture reçoivent un cinquième argument, `p_proposals`, vide par défaut :
-- elles sont remplacées (supprimées puis recréées dans la même transaction), pour qu'il n'en reste
-- qu'un exemplaire — deux exemplaires rendraient ambigu l'appel par noms de PostgREST. Le code de
-- `main` les appelle avec quatre arguments nommés : il écrit exactement comme avant (prouvé par
-- `jour_et_heure_proposes.sql`). Réservées au serveur (clé service), comme avant.
--
-- Compatible avec le code de `main` : deux colonnes vides par défaut, que `main` ne lit ni n'écrit ;
-- aucune ligne modifiée.

set local lock_timeout = '5s';

-- Les deux tables, verrouillées dans l'ordre où les fonctions d'écriture les prennent (les
-- sélections d'abord, puis les demandes de visite) : un acquéreur qui répond pendant l'application
-- attend, sans interblocage (gardien-sql, 07/12). Posé dans un bloc : la CLI refuse un `lock table`
-- au premier niveau (M157).
do $$
begin
  lock table public.buyer_selections, public.buyer_visit_requests in access exclusive mode;
end $$;

create function public.proposed_moments_ok(p_moments timestamptz[], p_max integer)
returns boolean
language sql
immutable
set search_path = public
as $$
  select cardinality(p_moments) <= p_max
    and array_position(p_moments, null) is null
    and cardinality(p_moments) = (select count(distinct moment) from unnest(p_moments) as moment)
    and not exists (
      select 1 from unnest(p_moments) as moment
      where mod(extract(epoch from moment), 900) <> 0
         or moment < timestamptz '2026-12-01 00:00:00+01'
    )
$$;
comment on function public.proposed_moments_ok(timestamptz[], integer) is
  'Lot K — la forme des jours et heures proposés par l''acquéreur : au plus p_max, aucun nul, aucun doublon, au quart d''heure, après le 01/12/2026.';
-- Fermée au navigateur (comme `jsonb_to_text_array`) ; ouverte au serveur, qui seul écrit ces deux
-- tables : la contrainte s'exécute avec les droits de celui qui écrit.
revoke all on function public.proposed_moments_ok(timestamptz[], integer) from public, anon, authenticated;
grant execute on function public.proposed_moments_ok(timestamptz[], integer) to service_role;

alter table public.buyer_selections add column dossier_proposals timestamptz[] not null default '{}'
  constraint buyer_selections_dossier_proposals_ok
    check (public.proposed_moments_ok(dossier_proposals, 3));
comment on column public.buyer_selections.dossier_proposals is
  'Lot K — les jours et heures proposés par l''acquéreur sur le lien du dossier ; écrits par submit_buyer_dossier_answers seule.';

alter table public.buyer_visit_requests add column proposed_moments timestamptz[] not null default '{}'
  constraint buyer_visit_requests_proposed_moments_ok
    check (public.proposed_moments_ok(proposed_moments, 6));
comment on column public.buyer_visit_requests.proposed_moments is
  'Lot K — les jours et heures proposés par l''acquéreur pour cette visite (lien et présentation, sans doublon, triés) ; écrits par submit_buyer_dossier_answers et finish_buyer_presentation seules.';

-- Les propositions reçues, relues par la base : sans doublon, triées, trois au plus, dans le futur
-- et à trois mois au plus (un jour de marge pour l'heure de Paris).
create function public.clean_proposed_moments(p_proposals timestamptz[])
returns timestamptz[]
language plpgsql
stable
set search_path = public
as $$
declare
  v_moments timestamptz[];
begin
  v_moments := array(
    select distinct moment from unnest(coalesce(p_proposals, '{}')) as moment
    where moment is not null
    order by moment
  );
  if cardinality(v_moments) > 3 then
    raise exception 'too_many_proposals' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(v_moments) as moment
    where moment <= now() or moment > now() + interval '3 months 1 day'
  ) then
    raise exception 'proposal_out_of_range' using errcode = 'P0001';
  end if;
  return v_moments;
end;
$$;
revoke all on function public.clean_proposed_moments(timestamptz[]) from public, anon, authenticated;
grant execute on function public.clean_proposed_moments(timestamptz[]) to service_role;

-- La présentation terminée : ses propositions s'ajoutent, comme ses créneaux, aux demandes vivantes
-- des biens qu'il veut visiter (jamais un bien retiré), sans doublon.
drop function public.finish_buyer_presentation(uuid, uuid, jsonb, text[]);
create function public.finish_buyer_presentation(
  p_agency_id uuid,
  p_selection_id uuid,
  p_deck jsonb,
  p_availability text[],
  p_proposals timestamptz[] default '{}'
) returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_presented timestamptz;
  v_found boolean;
  v_props timestamptz[];
begin
  if p_deck is null or jsonb_typeof(p_deck) <> 'object' then
    raise exception 'presented_deck_missing' using errcode = 'P0001';
  end if;
  select true, presented_at into v_found, v_presented
  from public.buyer_selections
  where id = p_selection_id and agency_id = p_agency_id
  for update;
  if v_found is null then
    raise exception 'buyer_selection_not_found' using errcode = 'P0002';
  end if;
  -- Déjà terminée : rien ne se réécrit.
  if v_presented is not null then
    return false;
  end if;
  v_props := public.clean_proposed_moments(p_proposals);

  -- Décisions de Jean-Guy (25/10) : un bien retiré ne reçoit pas de créneaux ; les créneaux
  -- s'AJOUTENT à ceux déjà posés (une demande « depuis le dossier » peut en avoir), sans doublon,
  -- dans l'ordre de la liste — jamais en écrasement. Lot K : ses propositions de même.
  if cardinality(coalesce(p_availability, '{}')) > 0 or cardinality(v_props) > 0 then
    update public.buyer_visit_requests r
      set availability = array(
            select slot
            from unnest(array['sat_morning', 'sat_afternoon', 'sunday', 'weekday_day', 'weekday_evening']::text[])
              with ordinality as slots(slot, rank)
            where slot = any(r.availability || coalesce(p_availability, '{}'))
            order by rank
          ),
          proposed_moments = array(
            select distinct moment from unnest(r.proposed_moments || v_props) as moment
            order by moment
          )
    from public.buyer_selection_items i, public.buyer_item_responses a
    where r.buyer_selection_item_id = i.id
      and i.selection_id = p_selection_id and i.agency_id = p_agency_id and i.removed_at is null
      and r.agency_id = p_agency_id and r.cancelled_at is null and r.visited_at is null
      and a.selection_item_id = i.id and a.answered_during = 'presentation' and a.answer = 'visit';
  end if;

  update public.buyer_selections
    set presented_at = now(), presented_deck = p_deck
  where id = p_selection_id and agency_id = p_agency_id;
  return true;
end;
$$;
revoke all on function public.finish_buyer_presentation(uuid, uuid, jsonb, text[], timestamptz[]) from public, anon, authenticated;
grant execute on function public.finish_buyer_presentation(uuid, uuid, jsonb, text[], timestamptz[]) to service_role;

-- La réponse du lien : ses propositions vont, comme ses créneaux, sur la demande de visite de
-- chaque bien qu'il veut visiter ; celles du lien, et elles seules, sur la sélection.
drop function public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[]);
create function public.submit_buyer_dossier_answers(
  p_agency_id uuid,
  p_selection_id uuid,
  p_answers jsonb,
  p_availability text[],
  p_proposals timestamptz[] default '{}'
) returns integer
language plpgsql
set search_path = public
as $$
declare
  v_buyer uuid;
  v_archived timestamptz;
  v_presented timestamptz;
  v_answer jsonb;
  v_item uuid;
  v_kind text;
  v_reasons text[];
  v_slots text[];
  v_props timestamptz[];
  v_count integer := 0;
  v_visits integer := 0;
begin
  select s.buyer_id, b.archived_at, s.presented_at into v_buyer, v_archived, v_presented
  from public.buyer_selections s
  join public.buyers b on b.id = s.buyer_id and b.agency_id = p_agency_id
  where s.id = p_selection_id and s.agency_id = p_agency_id
  for update of s;
  if v_buyer is null then
    raise exception 'buyer_selection_not_found' using errcode = 'P0002';
  end if;
  if v_archived is not null then
    raise exception 'buyer_archived' using errcode = 'P0001';
  end if;
  if v_presented is not null then
    raise exception 'presentation_finished' using errcode = 'P0001';
  end if;
  if exists (
    select 1
    from public.buyer_item_responses r
    join public.buyer_selection_items i on i.id = r.selection_item_id
    where i.selection_id = p_selection_id and r.answered_during = 'dossier'
  ) then
    raise exception 'already_answered' using errcode = 'P0001';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) = 0 then
    raise exception 'no_answer' using errcode = 'P0001';
  end if;

  -- Les créneaux, dans l'ordre de la liste fermée, sans doublon.
  v_slots := array(
    select slot
    from unnest(array['sat_morning', 'sat_afternoon', 'sunday', 'weekday_day', 'weekday_evening']::text[])
      with ordinality as slots(slot, rank)
    where slot = any(coalesce(p_availability, '{}'))
    order by rank
  );
  v_props := public.clean_proposed_moments(p_proposals);

  for v_answer in select value from jsonb_array_elements(p_answers) loop
    v_item := (v_answer ->> 'itemId')::uuid;
    v_kind := v_answer ->> 'answer';
    v_reasons := case
      when v_kind = 'no' and jsonb_typeof(v_answer -> 'reasons') = 'array'
        then array(select jsonb_array_elements_text(v_answer -> 'reasons'))
      else '{}'
    end;
    if not exists (
      select 1 from public.buyer_selection_items
      where id = v_item and selection_id = p_selection_id and agency_id = p_agency_id
        and removed_at is null
    ) then
      raise exception 'item_not_in_selection' using errcode = 'P0001';
    end if;

    insert into public.buyer_item_responses
      (agency_id, buyer_id, selection_item_id, answer, reasons, answered_during)
    values (p_agency_id, v_buyer, v_item, v_kind, v_reasons, 'dossier');

    if v_kind = 'visit' then
      v_visits := v_visits + 1;
      update public.buyer_visit_requests r
        set availability = array(
              select slot
              from unnest(array['sat_morning', 'sat_afternoon', 'sunday', 'weekday_day', 'weekday_evening']::text[])
                with ordinality as slots(slot, rank)
              where slot = any(r.availability || v_slots)
              order by rank
            ),
            proposed_moments = array(
              select distinct moment from unnest(r.proposed_moments || v_props) as moment
              order by moment
            )
      where r.buyer_selection_item_id = v_item and r.agency_id = p_agency_id
        and r.cancelled_at is null and r.visited_at is null;
      if not found then
        insert into public.buyer_visit_requests
          (agency_id, buyer_id, buyer_selection_item_id, requested_during, availability, proposed_moments)
        values (p_agency_id, v_buyer, v_item, 'dossier', v_slots, v_props);
      end if;
    end if;
    v_count := v_count + 1;
  end loop;
  -- Ses créneaux et ses propositions du lien, gardés seulement s'il veut visiter au moins un bien.
  update public.buyer_selections
    set dossier_availability = case when v_visits > 0 then v_slots else '{}' end,
        dossier_proposals = case when v_visits > 0 then v_props else '{}' end
  where id = p_selection_id and agency_id = p_agency_id;
  return v_count;
end;
$$;
revoke all on function public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[], timestamptz[]) from public, anon, authenticated;
grant execute on function public.submit_buyer_dossier_answers(uuid, uuid, jsonb, text[], timestamptz[]) to service_role;

notify pgrst, 'reload schema';
