-- Lot I (Jean-Guy, 04/12) — D'où viennent les biens proposés.
--
-- À chaque recherche — « Chercher les concurrents », les nouveaux venus du Point marché, « Trouver
-- sur le marché » d'un acquéreur —, combien de biens proposés viennent seulement de Stream Estate,
-- seulement des portails lus par l'extension, ou des deux, avec ce que la recherche a coûté. Lu par
-- les opérateurs seuls, en bas de /erreurs : c'est ce qui dira si l'on peut réduire Stream Estate.
--
--   1. `search_source_mix` : une ligne par clic. Rien de personnel : ni dossier, ni acquéreur, ni
--      utilisateur, ni annonce ; l'agence seule, partie avec elle. Fermée au navigateur sur le
--      modèle de `app_errors` (une politique qui dit non, aucun droit pour anon ni authenticated).
--   2. `record_search_mix` : la seule écriture, réservée au serveur (clé de service). La première
--      étape d'un clic crée la ligne ; les suivantes la complètent : le coût de Stream Estate
--      s'AJOUTE (« Chercher encore »), les comptes se REMPLACENT (le dernier classement vaut). Une
--      ligne ne se complète que pour la même agence et la même sorte de recherche (sinon, refus) ;
--      après une heure, elle ne bouge plus (« Relire les portails » le lendemain ne la touche pas,
--      sans erreur : ce n'est pas une nouvelle recherche).
--
-- Compatible avec le code de `main` : une table neuve, une fonction neuve, aucune ligne modifiée.

set local lock_timeout = '5s';

create table public.search_source_mix (
  -- L'identifiant du clic, tiré par l'écran (ou par le serveur pour les nouveaux venus).
  id uuid primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  kind text not null check (kind in ('competitors', 'ideal', 'newcomers')),
  stream_called boolean not null default false,
  stream_version text check (stream_version in ('v1', 'v2')),
  billed_adverts integer not null default 0 check (billed_adverts between 0 and 100000),
  cost_cents integer not null default 0 check (cost_cents between 0 and 10000000),
  stream_only integer not null default 0 check (stream_only between 0 and 1000),
  portals_only integer not null default 0 check (portals_only between 0 and 1000),
  both_sources integer not null default 0 check (both_sources between 0 and 1000),
  -- Combien de portails ont été lus (une carte au moins) : sans eux, « Stream Estate seul » mesure
  -- aussi les ratés des portails.
  portals_read smallint not null default 0 check (portals_read between 0 and 4)
);

create index search_source_mix_created_at on public.search_source_mix (created_at desc);
create index search_source_mix_agency on public.search_source_mix (agency_id, created_at desc);

comment on table public.search_source_mix is
  'Lot I — une ligne par recherche : les biens proposés venus de Stream Estate seul, des portails seuls ou des deux, et le coût ; lue par les opérateurs seuls ; écrite par record_search_mix.';

alter table public.search_source_mix enable row level security;

-- Une politique qui dit non, écrite : la table n'est pas « sans politique », elle est fermée.
create policy search_source_mix_closed_to_browser on public.search_source_mix
  for all
  to authenticated
  using (false)
  with check (false);

revoke all on table public.search_source_mix from public, anon, authenticated;
grant select, insert, update, delete on table public.search_source_mix to service_role;

-- La seule écriture. `p_billed` et `p_cost_cents` (l'étape Stream Estate) s'ajoutent ; les comptes
-- (une étape de classement) remplacent les précédents ; un argument nul ne touche à rien.
create function public.record_search_mix(
  p_id uuid,
  p_agency_id uuid,
  p_kind text,
  p_billed integer default null,
  p_cost_cents integer default null,
  p_stream_version text default null,
  p_stream_only integer default null,
  p_portals_only integer default null,
  p_both integer default null,
  p_portals_read integer default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.search_source_mix%rowtype;
begin
  if p_id is null or p_agency_id is null or p_kind is null then
    raise exception 'record_search_mix : identifiant, agence et sorte de recherche requis';
  end if;
  if (p_billed is null) <> (p_cost_cents is null) then
    raise exception 'record_search_mix : les annonces facturées et leur coût vont ensemble';
  end if;
  if (p_stream_only is null) <> (p_portals_only is null) or (p_stream_only is null) <> (p_both is null) then
    raise exception 'record_search_mix : les trois comptes vont ensemble';
  end if;

  -- La première étape crée la ligne. Deux premières étapes au même instant (un double clic) : la
  -- seconde ne trouve rien à insérer et complète la ligne de la première, sous son verrou.
  insert into public.search_source_mix (
    id, agency_id, kind, stream_called, stream_version, billed_adverts, cost_cents,
    stream_only, portals_only, both_sources, portals_read
  ) values (
    p_id, p_agency_id, p_kind, p_billed is not null, p_stream_version,
    coalesce(p_billed, 0), coalesce(p_cost_cents, 0),
    coalesce(p_stream_only, 0), coalesce(p_portals_only, 0), coalesce(p_both, 0),
    coalesce(p_portals_read, 0)
  )
  on conflict (id) do nothing;
  if found then
    return;
  end if;

  select * into v_row from public.search_source_mix where id = p_id for update;

  if v_row.agency_id <> p_agency_id or v_row.kind <> p_kind then
    raise exception 'record_search_mix : cette ligne n''est pas celle de cette recherche';
  end if;
  if v_row.created_at < now() - interval '1 hour' then
    return;
  end if;

  update public.search_source_mix set
    updated_at = now(),
    stream_called = stream_called or p_billed is not null,
    stream_version = coalesce(p_stream_version, stream_version),
    billed_adverts = billed_adverts + coalesce(p_billed, 0),
    cost_cents = cost_cents + coalesce(p_cost_cents, 0),
    stream_only = coalesce(p_stream_only, stream_only),
    portals_only = coalesce(p_portals_only, portals_only),
    both_sources = coalesce(p_both, both_sources),
    portals_read = coalesce(p_portals_read, portals_read)
  where id = p_id;
end;
$$;

revoke all on function public.record_search_mix(
  uuid, uuid, text, integer, integer, text, integer, integer, integer, integer
) from public, anon, authenticated;
grant execute on function public.record_search_mix(
  uuid, uuid, text, integer, integer, text, integer, integer, integer, integer
) to service_role;
