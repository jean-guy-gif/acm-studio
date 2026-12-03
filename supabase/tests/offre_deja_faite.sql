-- Lot E (Jean-Guy, 03/12) — une offre déjà faite, à la SOURCE DE VÉRITÉ :
--   §1 acceptée à la création : la fiche « en visite » passe « Sous offre » ; les heures sont celles
--      de la base ;
--   §2 « en attente » ne change rien ; acceptée ensuite, la fiche passe « Sous offre » ;
--   §3 refusée ne change rien ; une réponse donnée ne change plus ; prix, date, bien et acquéreur
--      ne se modifient pas ;
--   §4 le bien d'un autre acquéreur, d'une autre agence ou retiré, un auteur d'une autre agence, une
--      date à venir, une réponse avant l'offre, un prix hors bornes : refusés ;
--   §5 une fiche « A acheté » ou « Abandonné » ne change pas de statut ; une fiche archivée ne
--      reçoit pas d'offre ; une seule offre en attente par bien ;
--   §6 les droits, en toutes lettres : anon rien, le navigateur la lecture seule, le serveur tout ;
--   §7 le navigateur lit son agence et n'écrit rien ; une autre agence et un membre retiré ne lisent
--      rien ;
--   §8 l'auteur se vide par la suppression de son compte ; la fiche supprimée emporte ses offres.
--
--   docker exec -i supabase_db_acm-studio psql -U postgres -d postgres \
--     -v ON_ERROR_STOP=1 < supabase/tests/offre_deja_faite.sql
-- Une transaction annulée. Chaque assertion RAISE en cas d'échec ; chaque refus est attrapé par
-- son code exact (leçon M164 : jamais un refus qui passerait pour un autre).

begin;

insert into auth.users (id) values
  ('21811111-1111-1111-1111-111111111111'),
  ('21822222-2222-2222-2222-222222222222'),
  ('21833333-3333-3333-3333-333333333333'),
  ('21844444-4444-4444-4444-444444444444');
insert into public.agencies (id, name) values
  ('218aaaaa-0000-0000-0000-000000000000', 'A218'),
  ('218bbbbb-0000-0000-0000-000000000000', 'B218');
insert into public.profiles (id, agency_id, first_name, last_name, email, role) values
  ('21811111-1111-1111-1111-111111111111', '218aaaaa-0000-0000-0000-000000000000',
   'Al', 'A', 'a218@t.l', 'advisor'),
  ('21822222-2222-2222-2222-222222222222', '218bbbbb-0000-0000-0000-000000000000',
   'Bo', 'B', 'b218@t.l', 'advisor'),
  ('21844444-4444-4444-4444-444444444444', '218aaaaa-0000-0000-0000-000000000000',
   'Dé', 'D', 'd218@t.l', 'advisor');
insert into public.profiles (id, agency_id, first_name, last_name, email, role, removed_at) values
  ('21833333-3333-3333-3333-333333333333', '218aaaaa-0000-0000-0000-000000000000',
   'Ré', 'R', 'r218@t.l', 'advisor', now());

-- Trois fiches de l'agence A (en visite, en recherche, a acheté), une de l'agence B.
insert into public.buyers (id, agency_id, advisor_id, name, cities, status) values
  ('218ccccc-0000-0000-0000-000000000001', '218aaaaa-0000-0000-0000-000000000000',
   '21811111-1111-1111-1111-111111111111', 'Famille Une', array['Antibes'], 'visiting'),
  ('218ccccc-0000-0000-0000-000000000002', '218aaaaa-0000-0000-0000-000000000000',
   '21811111-1111-1111-1111-111111111111', 'Famille Deux', array['Antibes'], 'searching'),
  ('218ccccc-0000-0000-0000-000000000003', '218aaaaa-0000-0000-0000-000000000000',
   '21811111-1111-1111-1111-111111111111', 'Famille Trois', array['Antibes'], 'bought'),
  ('218ccccc-0000-0000-0000-000000000004', '218bbbbb-0000-0000-0000-000000000000',
   '21822222-2222-2222-2222-222222222222', 'Famille B', array['Antibes'], 'visiting');
insert into public.buyer_selections (id, agency_id, buyer_id) values
  ('218dddd1-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000001'),
  ('218dddd2-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000002'),
  ('218dddd3-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000003'),
  ('218dddd4-0000-0000-0000-000000000000', '218bbbbb-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000004');
insert into public.buyer_selection_items (id, agency_id, selection_id, position, source, reference, label)
values
  ('218eeee1-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218dddd1-0000-0000-0000-000000000000', 1, 'listing', 'https://exemple.invalid/1', 'Appartement'),
  ('218eeee2-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218dddd1-0000-0000-0000-000000000000', 2, 'listing', 'https://exemple.invalid/2', 'Appartement'),
  ('218eeee3-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218dddd2-0000-0000-0000-000000000000', 1, 'listing', 'https://exemple.invalid/3', 'Appartement'),
  ('218eeee4-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218dddd3-0000-0000-0000-000000000000', 1, 'listing', 'https://exemple.invalid/4', 'Appartement'),
  ('218eeee5-0000-0000-0000-000000000000', '218bbbbb-0000-0000-0000-000000000000',
   '218dddd4-0000-0000-0000-000000000000', 1, 'listing', 'https://exemple.invalid/5', 'Appartement');
-- Un bien retiré de la sélection de la Famille Une (retrait doux, M122).
insert into public.buyer_selection_items
  (id, agency_id, selection_id, position, source, reference, label, removed_at)
values
  ('218eeee6-0000-0000-0000-000000000000', '218aaaaa-0000-0000-0000-000000000000',
   '218dddd1-0000-0000-0000-000000000000', 3, 'listing', 'https://exemple.invalid/6', 'Appartement',
   now());

-- §1 — acceptée à la création : « Sous offre » ; les heures sont celles de la base.
insert into public.buyer_outside_offers
  (id, agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on,
   noted_by, created_at, answered_at)
values
  ('218fffff-0000-0000-0000-000000000001', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000001', '218eeee1-0000-0000-0000-000000000000', 372000,
   current_date - 2, 'accepted', current_date - 1, '21811111-1111-1111-1111-111111111111',
   '2001-01-01', '2001-01-01');
do $$
declare
  r record;
begin
  select status into r from public.buyers where id = '218ccccc-0000-0000-0000-000000000001';
  if r.status is distinct from 'under_offer' then
    raise exception 'FAIL 1: une offre acceptée ne fait pas passer la fiche « Sous offre » (%)', r.status;
  end if;
  select created_at, answered_at into r
    from public.buyer_outside_offers where id = '218fffff-0000-0000-0000-000000000001';
  if r.created_at < now() - interval '1 minute' or r.answered_at is null
     or r.answered_at < now() - interval '1 minute' then
    raise exception 'FAIL 1: les heures ne sont pas celles de la base';
  end if;
end $$;

-- §2 — « en attente » ne change rien ; acceptée ensuite : « Sous offre ».
insert into public.buyer_outside_offers
  (id, agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
values
  ('218fffff-0000-0000-0000-000000000002', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000002', '218eeee3-0000-0000-0000-000000000000', 410000,
   current_date - 1, '21811111-1111-1111-1111-111111111111');
do $$
begin
  if (select status from public.buyers where id = '218ccccc-0000-0000-0000-000000000002')
     is distinct from 'searching' then
    raise exception 'FAIL 2: une offre en attente change le statut de la fiche';
  end if;
  if (select answered_at from public.buyer_outside_offers
      where id = '218fffff-0000-0000-0000-000000000002') is not null then
    raise exception 'FAIL 2: une offre en attente porte une heure de réponse';
  end if;
end $$;
update public.buyer_outside_offers set answer = 'accepted', answered_on = current_date
  where id = '218fffff-0000-0000-0000-000000000002';
do $$
begin
  if (select status from public.buyers where id = '218ccccc-0000-0000-0000-000000000002')
     is distinct from 'under_offer' then
    raise exception 'FAIL 2: acceptée ensuite, la fiche ne passe pas « Sous offre »';
  end if;
  if (select answered_at from public.buyer_outside_offers
      where id = '218fffff-0000-0000-0000-000000000002') is null then
    raise exception 'FAIL 2: la réponse n''est pas datée par la base';
  end if;
end $$;

-- §3 — refusée ne change rien ; une réponse donnée ne change plus ; le reste ne se modifie pas.
update public.buyers set status = 'visiting' where id = '218ccccc-0000-0000-0000-000000000002';
insert into public.buyer_outside_offers
  (id, agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on,
   noted_by)
values
  ('218fffff-0000-0000-0000-000000000003', '218aaaaa-0000-0000-0000-000000000000',
   '218ccccc-0000-0000-0000-000000000002', '218eeee3-0000-0000-0000-000000000000', 395000,
   current_date - 3, 'refused', current_date - 2, '21811111-1111-1111-1111-111111111111');
do $$
begin
  if (select status from public.buyers where id = '218ccccc-0000-0000-0000-000000000002')
     is distinct from 'visiting' then
    raise exception 'FAIL 3: une offre refusée change le statut de la fiche';
  end if;
  begin
    update public.buyer_outside_offers set answer = 'accepted'
      where id = '218fffff-0000-0000-0000-000000000003';
    raise exception 'FAIL 3: une réponse refusée devient acceptée';
  exception when check_violation then
    if sqlerrm not like '%déjà notée%' then raise; end if;
  end;
  begin
    update public.buyer_outside_offers set price = 1
      where id = '218fffff-0000-0000-0000-000000000001';
    raise exception 'FAIL 3: le prix d''une offre notée se modifie';
  exception when check_violation then
    if sqlerrm not like '%ne se modifie pas%' then raise; end if;
  end;
  begin
    update public.buyer_outside_offers set buyer_selection_item_id = '218eeee2-0000-0000-0000-000000000000'
      where id = '218fffff-0000-0000-0000-000000000001';
    raise exception 'FAIL 3: le bien d''une offre notée se modifie';
  exception when check_violation then
    if sqlerrm not like '%ne se modifie pas%' then raise; end if;
  end;
  begin
    update public.buyer_outside_offers set noted_by = '21844444-4444-4444-4444-444444444444'
      where id = '218fffff-0000-0000-0000-000000000001';
    raise exception 'FAIL 3: l''auteur d''une offre change';
  exception when check_violation then
    if sqlerrm not like '%auteur ne change pas%' then raise; end if;
  end;
end $$;

-- §4 — ce qui est refusé à la création.
do $$
begin
  begin
    -- Le bien de la Famille Deux, noté pour la Famille Une.
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee3-0000-0000-0000-000000000000', 300000, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: le bien d''un autre acquéreur accepté';
  exception when check_violation then
    if sqlerrm not like '%pas dans une sélection%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee5-0000-0000-0000-000000000000', 300000, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: le bien d''une autre agence accepté';
  exception when check_violation then
    if sqlerrm not like '%pas dans une sélection%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee6-0000-0000-0000-000000000000', 300000, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: un bien retiré de la sélection accepté';
  exception when check_violation then
    if sqlerrm not like '%pas dans une sélection%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218bbbbb-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee1-0000-0000-0000-000000000000', 300000, current_date,
            '21822222-2222-2222-2222-222222222222');
    raise exception 'FAIL 4: une fiche d''une autre agence acceptée';
  exception when check_violation then
    if sqlerrm not like '%pas de cette agence%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date,
            '21822222-2222-2222-2222-222222222222');
    raise exception 'FAIL 4: un auteur d''une autre agence accepté';
  exception when check_violation then
    if sqlerrm not like '%auteur n''est pas de cette agence%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date + 2,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: une offre datée après aujourd''hui acceptée';
  exception when check_violation then
    if sqlerrm not like '%après aujourd''hui%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on,
       noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date, 'accepted',
            current_date - 1, '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: une réponse avant l''offre acceptée';
  exception when check_violation then
    if sqlerrm not like '%answer_after%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date, 'accepted',
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: une réponse sans date acceptée';
  exception when check_violation then
    if sqlerrm not like '%answer_dated%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 0, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4: un prix de 0 € accepté';
  exception when check_violation then
    if sqlerrm not like '%price_check%' then raise; end if;
  end;
end $$;

-- §4 bis — les refus que la relecture a vérifiés à la main (gardien-sql, 03/12).
do $$
begin
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on,
       noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date - 1, 'accepted',
            current_date + 2, '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4b: une réponse datée après aujourd''hui acceptée à la création';
  exception when check_violation then
    if sqlerrm not like '%après aujourd''hui%' then raise; end if;
  end;
  begin
    update public.buyer_outside_offers set answer = 'refused', answered_on = current_date + 2
      where id = '218fffff-0000-0000-0000-000000000002';
    raise exception 'FAIL 4b: une réponse datée après aujourd''hui acceptée par mise à jour';
  exception when check_violation then
    if sqlerrm not like '%déjà notée%' and sqlerrm not like '%après aujourd''hui%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date);
    raise exception 'FAIL 4b: une offre sans auteur acceptée';
  exception when check_violation then
    if sqlerrm not like '%auteur n''est pas de cette agence%' then raise; end if;
  end;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, date '2019-12-31',
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4b: une offre datée de 2019 acceptée';
  exception when check_violation then
    if sqlerrm not like '%offered_on_check%' then raise; end if;
  end;
end $$;

-- Une réponse à venir, sur une offre en attente : la branche de la mise à jour.
insert into public.buyer_outside_offers
  (id, agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
values ('218fffff-0000-0000-0000-000000000005', '218aaaaa-0000-0000-0000-000000000000',
        '218ccccc-0000-0000-0000-000000000001', '218eeee2-0000-0000-0000-000000000000', 350000,
        current_date - 1, '21811111-1111-1111-1111-111111111111');
do $$
begin
  begin
    update public.buyer_outside_offers set answer = 'refused', answered_on = current_date + 2
      where id = '218fffff-0000-0000-0000-000000000005';
    raise exception 'FAIL 4b: une réponse à venir notée sur une offre en attente';
  exception when check_violation then
    if sqlerrm not like '%après aujourd''hui%' then raise; end if;
  end;
  -- Une seule offre en attente par bien et par acquéreur (un double clic).
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 350000, current_date - 1,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 4b: deux offres en attente sur le même bien';
  exception when unique_violation then null;
  end;
end $$;
delete from public.buyer_outside_offers where id = '218fffff-0000-0000-0000-000000000005';

-- §5 — une fiche « A acheté » ne change pas de statut ; « Abandonné » non plus ; une fiche
-- archivée ne reçoit pas d'offre.
insert into public.buyer_outside_offers
  (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on, noted_by)
values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000003',
        '218eeee4-0000-0000-0000-000000000000', 500000, current_date, 'accepted', current_date,
        '21811111-1111-1111-1111-111111111111');
do $$
begin
  if (select status from public.buyers where id = '218ccccc-0000-0000-0000-000000000003')
     is distinct from 'bought' then
    raise exception 'FAIL 5: une fiche « A acheté » change de statut';
  end if;
end $$;
update public.buyers set status = 'abandoned' where id = '218ccccc-0000-0000-0000-000000000002';
insert into public.buyer_outside_offers
  (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on, noted_by)
values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000002',
        '218eeee3-0000-0000-0000-000000000000', 380000, current_date, 'accepted', current_date,
        '21811111-1111-1111-1111-111111111111');
do $$
begin
  if (select status from public.buyers where id = '218ccccc-0000-0000-0000-000000000002')
     is distinct from 'abandoned' then
    raise exception 'FAIL 5: une fiche « Abandonné » change de statut';
  end if;
end $$;
update public.buyers set archived_at = now() where id = '218ccccc-0000-0000-0000-000000000003';
do $$
begin
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000003',
            '218eeee4-0000-0000-0000-000000000000', 500000, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 5: une fiche archivée reçoit une offre';
  exception when check_violation then
    if sqlerrm not like '%archivée%' then raise; end if;
  end;
end $$;
update public.buyers set archived_at = null where id = '218ccccc-0000-0000-0000-000000000003';

-- §6 — les droits, en toutes lettres.
do $$
begin
  if has_table_privilege('anon', 'public.buyer_outside_offers', 'SELECT')
     or has_table_privilege('anon', 'public.buyer_outside_offers', 'INSERT')
     or has_table_privilege('anon', 'public.buyer_outside_offers', 'UPDATE')
     or has_table_privilege('anon', 'public.buyer_outside_offers', 'DELETE') then
    raise exception 'FAIL 6: anon a un droit sur les offres déjà faites';
  end if;
  if not has_table_privilege('authenticated', 'public.buyer_outside_offers', 'SELECT') then
    raise exception 'FAIL 6: le navigateur ne lit pas les offres déjà faites';
  end if;
  if has_any_column_privilege('authenticated', 'public.buyer_outside_offers', 'INSERT')
     or has_any_column_privilege('authenticated', 'public.buyer_outside_offers', 'UPDATE')
     or has_table_privilege('authenticated', 'public.buyer_outside_offers', 'DELETE')
     or has_table_privilege('authenticated', 'public.buyer_outside_offers', 'TRUNCATE') then
    raise exception 'FAIL 6: le navigateur peut écrire une offre déjà faite';
  end if;
  if not (
    has_table_privilege('service_role', 'public.buyer_outside_offers', 'SELECT')
    and has_table_privilege('service_role', 'public.buyer_outside_offers', 'INSERT')
    and has_table_privilege('service_role', 'public.buyer_outside_offers', 'UPDATE')
    and has_table_privilege('service_role', 'public.buyer_outside_offers', 'DELETE')
  ) then
    raise exception 'FAIL 6: le serveur ne peut pas écrire les offres déjà faites';
  end if;
  if has_function_privilege('authenticated', 'public.check_buyer_outside_offer()', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.buyer_under_offer_on_outside_offer()', 'EXECUTE') then
    raise exception 'FAIL 6: le navigateur peut appeler une fonction de la table';
  end if;
end $$;

-- §7 — le navigateur lit son agence et n'écrit rien.
select set_config('request.jwt.claims',
  '{"sub":"21811111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.buyer_outside_offers) <> 5 then
    raise exception 'FAIL 7: l''agence ne lit pas ses offres déjà faites';
  end if;
  begin
    insert into public.buyer_outside_offers
      (agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
    values ('218aaaaa-0000-0000-0000-000000000000', '218ccccc-0000-0000-0000-000000000001',
            '218eeee2-0000-0000-0000-000000000000', 300000, current_date,
            '21811111-1111-1111-1111-111111111111');
    raise exception 'FAIL 7: le navigateur note une offre';
  exception when insufficient_privilege then
    if sqlerrm <> 'permission denied for table buyer_outside_offers' then raise; end if;
  end;
  begin
    update public.buyer_outside_offers set answer = 'refused', answered_on = current_date
      where id = '218fffff-0000-0000-0000-000000000002';
    raise exception 'FAIL 7: le navigateur modifie une offre';
  exception when insufficient_privilege then
    if sqlerrm <> 'permission denied for table buyer_outside_offers' then raise; end if;
  end;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"21822222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.buyer_outside_offers) <> 0 then
    raise exception 'FAIL 7: une autre agence lit les offres déjà faites';
  end if;
end $$;
reset role;
select set_config('request.jwt.claims',
  '{"sub":"21833333-3333-3333-3333-333333333333","role":"authenticated"}', true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.buyer_outside_offers) <> 0 then
    raise exception 'FAIL 7: un membre retiré lit les offres déjà faites';
  end if;
end $$;
reset role;

-- §8 — l'auteur se vide par la suppression de son compte ; la fiche emporte ses offres.
insert into public.buyer_outside_offers
  (id, agency_id, buyer_id, buyer_selection_item_id, price, offered_on, noted_by)
values ('218fffff-0000-0000-0000-000000000009', '218aaaaa-0000-0000-0000-000000000000',
        '218ccccc-0000-0000-0000-000000000001', '218eeee2-0000-0000-0000-000000000000', 365000,
        current_date, '21844444-4444-4444-4444-444444444444');
delete from public.profiles where id = '21844444-4444-4444-4444-444444444444';
do $$
begin
  if (select noted_by from public.buyer_outside_offers
      where id = '218fffff-0000-0000-0000-000000000009') is not null then
    raise exception 'FAIL 8: l''auteur ne se vide pas avec son compte';
  end if;
end $$;
delete from public.buyers where id = '218ccccc-0000-0000-0000-000000000001';
do $$
begin
  if exists (select 1 from public.buyer_outside_offers
             where buyer_id = '218ccccc-0000-0000-0000-000000000001') then
    raise exception 'FAIL 8: la fiche supprimée laisse ses offres';
  end if;
end $$;

rollback;
