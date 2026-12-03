-- Lot E (Jean-Guy, 03/12) — Une offre déjà faite.
--
-- Une offre faite avec le modèle de l'agence, en dehors d'ACM (un acquéreur qui finance avec un
-- prêt : l'offre avec prêt n'est pas encore dans ACM, lot B), se note sur la fiche de l'acquéreur :
-- le bien de sa sélection, le prix, la date de l'offre, la réponse du vendeur (en attente, acceptée,
-- refusée) et sa date. Aucun document, aucune signature, aucun texte juridique.
--
--   1. `buyer_outside_offers` : lue par l'agence, écrite par le serveur seul. Le bien est un bien
--      d'une sélection de CET acquéreur, de cette agence, pas retiré ; le mandat se lit sur le bien
--      (`source = 'project'`), aucune colonne à tenir. L'auteur est de l'agence ; les heures, de la
--      base. Une réponse donnée ne change plus : seule « en attente » devient acceptée ou refusée ;
--      le reste ne se modifie pas (sauf l'auteur vidé par la suppression de son compte).
--   2. Acceptée — à la création ou en sortant d'« en attente » —, elle fait passer la fiche « Sous
--      offre », dans la même écriture, depuis « en recherche » ou « en visite » seulement : la règle
--      de l'acceptation d'une offre signée (M138, `buyer_under_offer_on_acceptance`).
--
-- Compatible avec le code de `main` : une table neuve, aucune ligne modifiée, aucune fonction
-- existante touchée. Les droits sont donnés en toutes lettres, rôle du serveur compris (le retrait
-- des droits donnés d'office, annoncé par Supabase).

set local lock_timeout = '5s';

create table public.buyer_outside_offers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  buyer_id uuid not null references public.buyers (id) on delete cascade,
  buyer_selection_item_id uuid not null
    references public.buyer_selection_items (id) on delete cascade,
  price integer not null check (price between 1 and 999999999),
  -- Une date d'offre plausible : pas avant 2020 (relecture du gardien-sql).
  offered_on date not null check (offered_on >= date '2020-01-01'),
  answer text not null default 'pending' check (answer in ('pending', 'accepted', 'refused')),
  answered_on date,
  answered_at timestamptz,
  noted_by uuid references public.profiles (id) on delete set null,
  constraint buyer_outside_offers_answer_dated
    check ((answer = 'pending') = (answered_on is null)),
  constraint buyer_outside_offers_answer_after
    check (answered_on is null or answered_on >= offered_on)
);

create index buyer_outside_offers_agency on public.buyer_outside_offers (agency_id);
create index buyer_outside_offers_buyer on public.buyer_outside_offers (buyer_id);
create index buyer_outside_offers_item on public.buyer_outside_offers (buyer_selection_item_id);
create index buyer_outside_offers_noted_by on public.buyer_outside_offers (noted_by);
-- Une seule offre en attente par bien et par acquéreur : un double clic n'en note pas deux.
create unique index buyer_outside_offers_one_pending
  on public.buyer_outside_offers (buyer_id, buyer_selection_item_id)
  where answer = 'pending';

comment on table public.buyer_outside_offers is
  'Lot E — une offre faite avec le modèle de l''agence, en dehors d''ACM : le bien d''une sélection de l''acquéreur, le prix, la date, la réponse du vendeur et sa date ; aucun document ; écrite par le serveur seul.';

-- Le bien, de la sélection de cet acquéreur et de cette agence ; l'auteur, de l'agence ; les heures,
-- de la base ; les dates, au plus aujourd'hui à Paris ; une réponse donnée ne change plus.
create function public.check_buyer_outside_offer()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Paris')::date;
begin
  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id
       or new.created_at is distinct from old.created_at
       or new.agency_id is distinct from old.agency_id
       or new.buyer_id is distinct from old.buyer_id
       or new.buyer_selection_item_id is distinct from old.buyer_selection_item_id
       or new.price is distinct from old.price
       or new.offered_on is distinct from old.offered_on then
      raise exception 'buyer_outside_offers : une offre notée ne se modifie pas' using errcode = 'check_violation';
    end if;
    -- L'auteur ne se vide que par la suppression de son compte (`on delete set null`) : son profil
    -- n'existe alors déjà plus (comme la M138).
    if new.noted_by is distinct from old.noted_by
       and (new.noted_by is not null
            or exists (select 1 from public.profiles p where p.id = old.noted_by)) then
      raise exception 'buyer_outside_offers : l''auteur ne change pas' using errcode = 'check_violation';
    end if;
    if new.answer is distinct from old.answer or new.answered_on is distinct from old.answered_on then
      if old.answer <> 'pending' then
        raise exception 'buyer_outside_offers : la réponse du vendeur est déjà notée' using errcode = 'check_violation';
      end if;
      if new.answered_on > today then
        raise exception 'buyer_outside_offers : la réponse est datée après aujourd''hui' using errcode = 'check_violation';
      end if;
      new.answered_at := case when new.answer = 'pending' then null else now() end;
    else
      new.answered_at := old.answered_at;
    end if;
    new.updated_at := now();
    return new;
  end if;

  -- Une fiche archivée ne reçoit plus rien (comme `answer_buyer_item`, M122).
  if not exists (
    select 1 from public.buyers b
    where b.id = new.buyer_id and b.agency_id = new.agency_id and b.archived_at is null
  ) then
    raise exception 'buyer_outside_offers : l''acquéreur n''est pas de cette agence, ou sa fiche est archivée' using errcode = 'check_violation';
  end if;
  if not exists (
    select 1
    from public.buyer_selection_items i
    join public.buyer_selections s on s.id = i.selection_id
    where i.id = new.buyer_selection_item_id
      and i.agency_id = new.agency_id
      and s.agency_id = new.agency_id
      and s.buyer_id = new.buyer_id
      and i.removed_at is null
  ) then
    raise exception 'buyer_outside_offers : le bien n''est pas dans une sélection de cet acquéreur' using errcode = 'check_violation';
  end if;
  if new.noted_by is null or not exists (
    select 1 from public.profiles p where p.id = new.noted_by and p.agency_id = new.agency_id
  ) then
    raise exception 'buyer_outside_offers : l''auteur n''est pas de cette agence' using errcode = 'check_violation';
  end if;
  if new.offered_on > today or (new.answered_on is not null and new.answered_on > today) then
    raise exception 'buyer_outside_offers : une date après aujourd''hui' using errcode = 'check_violation';
  end if;
  new.created_at := now();
  new.updated_at := now();
  new.answered_at := case when new.answer = 'pending' then null else now() end;
  return new;
end $$;

revoke all on function public.check_buyer_outside_offer() from public, anon, authenticated;

create trigger buyer_outside_offers_check
  before insert or update on public.buyer_outside_offers
  for each row execute function public.check_buyer_outside_offer();

-- Acceptée : la fiche passe « Sous offre », depuis « en recherche » ou « en visite » seulement
-- (M138) ; un refus, ou « en attente », ne change rien.
create function public.buyer_under_offer_on_outside_offer()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.answer = 'accepted' and (tg_op = 'INSERT' or old.answer is distinct from 'accepted') then
    update public.buyers b
    set status = 'under_offer', status_changed_at = now(), updated_at = now()
    where b.id = new.buyer_id
      and b.agency_id = new.agency_id
      and b.archived_at is null
      and b.status in ('searching', 'visiting');
  end if;
  return new;
end $$;

revoke all on function public.buyer_under_offer_on_outside_offer() from public, anon, authenticated;

create trigger buyer_outside_offers_under_offer
  after insert or update on public.buyer_outside_offers
  for each row execute function public.buyer_under_offer_on_outside_offer();

alter table public.buyer_outside_offers enable row level security;
create policy buyer_outside_offers_agency_read on public.buyer_outside_offers
  for select to authenticated
  using (agency_id = public.get_current_agency_id());

revoke all on table public.buyer_outside_offers from public, anon, authenticated;
grant select on table public.buyer_outside_offers to authenticated;
grant select, insert, update, delete on table public.buyer_outside_offers to service_role;

-- La garde : si un droit n'est pas celui-là, la migration s'annule. Elle lit aussi ce qui viendrait
-- de PUBLIC et des droits posés sur une seule colonne, et le droit de vider la table (lots B et C).
do $$
declare
  t text := 'public.buyer_outside_offers';
begin
  if has_any_column_privilege('anon', t, 'SELECT')
     or has_any_column_privilege('anon', t, 'INSERT')
     or has_any_column_privilege('anon', t, 'UPDATE')
     or has_table_privilege('anon', t, 'DELETE')
     or has_table_privilege('anon', t, 'TRUNCATE') then
    raise exception 'offre_deja_faite : anon a un droit sur %', t;
  end if;
  if not has_table_privilege('authenticated', t, 'SELECT') then
    raise exception 'offre_deja_faite : le navigateur ne lit pas %', t;
  end if;
  if has_any_column_privilege('authenticated', t, 'INSERT')
     or has_any_column_privilege('authenticated', t, 'UPDATE')
     or has_table_privilege('authenticated', t, 'DELETE')
     or has_table_privilege('authenticated', t, 'TRUNCATE') then
    raise exception 'offre_deja_faite : le navigateur peut écrire dans %', t;
  end if;
  if not (
    has_table_privilege('service_role', t, 'SELECT')
    and has_table_privilege('service_role', t, 'INSERT')
    and has_table_privilege('service_role', t, 'UPDATE')
    and has_table_privilege('service_role', t, 'DELETE')
  ) then
    raise exception 'offre_deja_faite : le serveur ne peut pas écrire dans %', t;
  end if;
  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'buyer_outside_offers' and c.relrowsecurity
  ) then
    raise exception 'offre_deja_faite : la table n''a pas sa RLS';
  end if;
end $$;
