-- Lot I (Jean-Guy, 04/12) — d'où viennent les biens proposés, à la SOURCE DE VÉRITÉ :
--   §1 la première étape d'un clic crée la ligne ; le coût s'AJOUTE, les comptes se REMPLACENT ;
--   §2 une autre agence, une autre sorte de recherche : refusées ; une ligne de plus d'une heure ne
--      bouge plus, sans erreur ;
--   §3 des arguments qui vont ensemble : refusés s'ils viennent seuls ; les contraintes ;
--   §4 les droits, en toutes lettres : ni anon ni le navigateur, la table comme la fonction ;
--      le navigateur ne lit rien, même sa propre agence ;
--   §5 l'agence supprimée emporte ses lignes.
--
--   docker exec -i supabase_db_acm-studio psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/mesure_des_sources.sql
-- Une transaction annulée. Chaque assertion RAISE en cas d'échec ; chaque refus est attrapé dans son
-- propre bloc, et un bloc qui ne refuse pas échoue (leçon M164).

begin;

insert into auth.users (id) values ('22011111-1111-1111-1111-111111111111');
insert into public.agencies (id, name) values
  ('220aaaaa-0000-0000-0000-000000000000', 'A220'),
  ('220bbbbb-0000-0000-0000-000000000000', 'B220');
insert into public.profiles (id, agency_id, first_name, last_name, email, role) values
  ('22011111-1111-1111-1111-111111111111', '220aaaaa-0000-0000-0000-000000000000',
   'Al', 'A', 'a220@t.l', 'advisor');

-- §1 — un clic : Stream Estate (60 annonces, 60 centimes), puis le classement, puis « Chercher
-- encore » (20 annonces) et un dernier classement.
select public.record_search_mix('220c0000-0000-0000-0000-000000000001',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', 60, 60, 'v1');
select public.record_search_mix('220c0000-0000-0000-0000-000000000001',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', null, null, null, 9, 0, 0, 0);
select public.record_search_mix('220c0000-0000-0000-0000-000000000001',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', 20, 20);
select public.record_search_mix('220c0000-0000-0000-0000-000000000001',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', null, null, null, 4, 15, 7, 2);
do $$
declare
  v public.search_source_mix%rowtype;
begin
  select * into v from public.search_source_mix where id = '220c0000-0000-0000-0000-000000000001';
  if v.billed_adverts <> 80 or v.cost_cents <> 80 then
    raise exception 'FAIL 1: le coût ne s''ajoute pas (% annonces, % centimes)', v.billed_adverts, v.cost_cents;
  end if;
  if v.stream_only <> 4 or v.portals_only <> 15 or v.both_sources <> 7 or v.portals_read <> 2 then
    raise exception 'FAIL 1: les comptes ne sont pas ceux du dernier classement';
  end if;
  if not v.stream_called or v.stream_version <> 'v1' then
    raise exception 'FAIL 1: Stream Estate appelé et sa version ne sont pas gardés';
  end if;
  if (select count(*) from public.search_source_mix
      where agency_id = '220aaaaa-0000-0000-0000-000000000000') <> 1 then
    raise exception 'FAIL 1: un clic fait plus d''une ligne';
  end if;
end $$;

-- Une recherche des portails seuls : jamais « Stream Estate appelé ».
select public.record_search_mix('220c0000-0000-0000-0000-000000000002',
  '220aaaaa-0000-0000-0000-000000000000', 'ideal', null, null, null, 0, 12, 0, 1);
do $$
begin
  if (select stream_called or cost_cents <> 0 from public.search_source_mix
      where id = '220c0000-0000-0000-0000-000000000002') then
    raise exception 'FAIL 1: une recherche sans Stream Estate compte un coût';
  end if;
end $$;

-- §2 — une autre agence, une autre sorte de recherche : refusées ; une ligne trop ancienne : intacte.
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000001',
      '220bbbbb-0000-0000-0000-000000000000', 'competitors', 10, 10);
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 2: une autre agence complète la ligne';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000001',
      '220aaaaa-0000-0000-0000-000000000000', 'ideal', null, null, null, 1, 1, 1, 1);
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 2: une autre sorte de recherche complète la ligne';
end $$;
update public.search_source_mix set created_at = now() - interval '2 hours'
  where id = '220c0000-0000-0000-0000-000000000002';
select public.record_search_mix('220c0000-0000-0000-0000-000000000002',
  '220aaaaa-0000-0000-0000-000000000000', 'ideal', 20, 20, null, 5, 5, 5, 3);
do $$
begin
  if (select stream_called or billed_adverts <> 0 or stream_only <> 0 or portals_only <> 12
             or portals_read <> 1
      from public.search_source_mix where id = '220c0000-0000-0000-0000-000000000002') then
    raise exception 'FAIL 2: une ligne de plus d''une heure se complète encore';
  end if;
end $$;

-- §3 — des arguments qui vont ensemble ; les contraintes.
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000003',
      '220aaaaa-0000-0000-0000-000000000000', 'newcomers', 20, null);
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 3: des annonces facturées sans leur coût';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000003',
      '220aaaaa-0000-0000-0000-000000000000', 'newcomers', null, null, null, 3, null, null);
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 3: un compte sans les deux autres';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000004',
      '220aaaaa-0000-0000-0000-000000000000', 'veille', 20, 20);
  exception when check_violation then
    return;
  end;
  raise exception 'FAIL 3: une sorte de recherche hors liste';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000005',
      '220aaaaa-0000-0000-0000-000000000000', 'competitors', null, null, null, 0, 0, 0, 5);
  exception when check_violation then
    return;
  end;
  raise exception 'FAIL 3: plus de quatre portails lus';
end $$;

do $$
begin
  begin
    perform public.record_search_mix(null, '220aaaaa-0000-0000-0000-000000000000', 'competitors');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 3: une ligne sans identifiant';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000006', null, 'competitors');
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 3: une ligne sans agence';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000006',
      '220aaaaa-0000-0000-0000-000000000000', null);
  exception when raise_exception then
    return;
  end;
  raise exception 'FAIL 3: une ligne sans sorte de recherche';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000007',
      '220aaaaa-0000-0000-0000-000000000000', 'competitors', 20, 20, 'v3');
  exception when check_violation then
    return;
  end;
  raise exception 'FAIL 3: une version de Stream Estate hors liste';
end $$;
do $$
begin
  begin
    perform public.record_search_mix('220c0000-0000-0000-0000-000000000008',
      '220aaaaa-0000-0000-0000-000000000000', 'competitors', null, null, null, -1, 0, 0, 0);
  exception when check_violation then
    return;
  end;
  raise exception 'FAIL 3: un compte négatif';
end $$;

-- Deux premières étapes d'un même clic : la seconde complète la ligne, jamais d'erreur de clé.
select public.record_search_mix('220c0000-0000-0000-0000-000000000009',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', 30, 30, 'v2');
select public.record_search_mix('220c0000-0000-0000-0000-000000000009',
  '220aaaaa-0000-0000-0000-000000000000', 'competitors', 10, 10);
do $$
begin
  if (select billed_adverts <> 40 or stream_version <> 'v2'
      from public.search_source_mix where id = '220c0000-0000-0000-0000-000000000009') then
    raise exception 'FAIL 3: la seconde étape ne complète pas la ligne';
  end if;
end $$;

-- §4 — les droits.
do $$
begin
  if has_table_privilege('anon', 'public.search_source_mix', 'SELECT')
     or has_table_privilege('anon', 'public.search_source_mix', 'INSERT')
     or has_table_privilege('authenticated', 'public.search_source_mix', 'SELECT')
     or has_table_privilege('authenticated', 'public.search_source_mix', 'INSERT')
     or has_table_privilege('authenticated', 'public.search_source_mix', 'UPDATE')
     or has_table_privilege('authenticated', 'public.search_source_mix', 'DELETE')
     or has_table_privilege('authenticated', 'public.search_source_mix', 'TRUNCATE')
     or has_table_privilege('anon', 'public.search_source_mix', 'UPDATE')
     or has_table_privilege('anon', 'public.search_source_mix', 'DELETE')
     or has_table_privilege('anon', 'public.search_source_mix', 'TRUNCATE') then
    raise exception 'FAIL 4: la table s''ouvre au navigateur';
  end if;
  if not has_table_privilege('service_role', 'public.search_source_mix', 'SELECT') then
    raise exception 'FAIL 4: le serveur ne lit pas la table';
  end if;
  if has_function_privilege('anon',
       'public.record_search_mix(uuid, uuid, text, integer, integer, text, integer, integer, integer, integer)',
       'EXECUTE')
     or has_function_privilege('authenticated',
       'public.record_search_mix(uuid, uuid, text, integer, integer, text, integer, integer, integer, integer)',
       'EXECUTE') then
    raise exception 'FAIL 4: le navigateur écrit par la fonction';
  end if;
  if not has_function_privilege('service_role',
       'public.record_search_mix(uuid, uuid, text, integer, integer, text, integer, integer, integer, integer)',
       'EXECUTE') then
    raise exception 'FAIL 4: le serveur n''écrit pas par la fonction';
  end if;
end $$;

-- Le serveur, sous son propre rôle : il écrit par la fonction et lit la table.
set local role service_role;
select public.record_search_mix('220c0000-0000-0000-0000-00000000000a',
  '220aaaaa-0000-0000-0000-000000000000', 'newcomers', 20, 20, 'v1', 3, 0, 0, 0);
do $$
begin
  if (select stream_only <> 3 from public.search_source_mix
      where id = '220c0000-0000-0000-0000-00000000000a') then
    raise exception 'FAIL 4: le serveur n''écrit pas sous son rôle';
  end if;
end $$;
reset role;

set local role authenticated;
set local request.jwt.claims to '{"sub": "22011111-1111-1111-1111-111111111111", "role": "authenticated"}';
do $$
declare
  v_count integer;
begin
  begin
    select count(*) into v_count from public.search_source_mix;
  exception when insufficient_privilege then
    return;
  end;
  if v_count <> 0 then
    raise exception 'FAIL 4: le navigateur lit les lignes de son agence';
  end if;
end $$;
reset role;

-- §5 — l'agence supprimée emporte ses lignes.
delete from public.profiles where agency_id = '220aaaaa-0000-0000-0000-000000000000';
delete from public.agencies where id = '220aaaaa-0000-0000-0000-000000000000';
do $$
begin
  if exists (select 1 from public.search_source_mix
             where agency_id = '220aaaaa-0000-0000-0000-000000000000') then
    raise exception 'FAIL 5: l''agence supprimée laisse ses lignes';
  end if;
end $$;

rollback;
