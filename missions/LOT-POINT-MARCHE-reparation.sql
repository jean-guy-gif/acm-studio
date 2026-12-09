-- Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — 1 c, la réparation des six lignes
-- à 30 € (trois concurrents SeLoger, leurs trois constats datés). Les 30 € sont l'abonnement de
-- Castorus, lus par erreur (voir docs/DECISIONS.md, 09/12).
--
-- « Oui » de Jean-Guy le 09/12. À jouer en production après une sauvegarde vérifiée
-- (npm run sauvegarde, puis npm run sauvegarde:verifier). Une seule instruction : si un comptage
-- ne tombe pas sur la prédiction, elle s'arrête et rien n'est écrit.
--
-- Les concurrents reprennent leur dernier prix valable, relevé avant le 30, et restent « À
-- vérifier » (`price` est déjà dans leurs champs à vérifier ; le cas contraire est prévu) :
--   716abc2c  Cagnes-sur-Mer (SeLoger 26YP2FGW5U1H)  30 → 336 000 €    relevé du 02/11
--   41ace4cb  Biot (SeLoger 264420733)               30 → 1 660 000 €  relevé du 26/10
--   84211763  Le Thoronet (SeLoger 26M9QBULBAJK)      30 → 450 000 €    relevé du 18/11
--                                                       (toujours affiché 450 000 € le 09/12)
-- Les trois constats à 30 € sont SUPPRIMÉS (oui de Jean-Guy, 09/12 : pas de réécriture) : ce
-- jour-là, la page n'a donné aucun prix du bien (M47 : un constat dit ce qu'ACM a lu ce jour-là).
--   301af4df  Cagnes-sur-Mer  constat du 02/12
--   e7a16d4c  Le Thoronet     constat du 25/11
--   f432191c  Biot            constat du 23/11
-- Les trois Points marché figés avec ce 30 € sont SUPPRIMÉS aussi (Jean-Guy, 09/12) ; aucun lien n'a
-- jamais été créé sur ces trois dossiers (garde : zéro, sinon rien n'est écrit). Les autres points
-- de ces dossiers restent (Cagnes-sur-Mer du 02/11, Le Thoronet du 18/11 ; Biot n'en a pas d'autre).
--   584b7078  Cagnes-sur-Mer  point du 02/12
--   0669ca71  Biot            point du 23/11
--   a5d7122d  Le Thoronet     point du 25/11

do $$
declare
  n integer;
begin
  set local lock_timeout = '5s';

  -- Comptage avant : la prédiction.
  select count(*) into n from public.comparables
   where price = 30
     and id in ('716abc2c-e57a-4d9b-b15e-a600a47de80b',
                '41ace4cb-ee0e-4599-991b-35add1db887e',
                '84211763-59ff-4cbe-948b-bec7ffec12e4');
  if n <> 3 then raise exception 'Prédiction : 3 concurrents à 30 €, trouvés %', n; end if;

  select count(*) into n from public.comparables where price < 10000;
  if n <> 3 then raise exception 'Prédiction : 3 concurrents sous 10 000 € en tout, trouvés %', n; end if;

  select count(*) into n from public.listing_observations
   where price = 30
     and id in ('301af4df-87c6-4f77-9631-4d266b25be54',
                'e7a16d4c-78d1-400d-b817-abf0839c0b98',
                'f432191c-1c8e-422d-a35c-13af9b94bfc8');
  if n <> 3 then raise exception 'Prédiction : 3 constats à 30 €, trouvés %', n; end if;

  select count(*) into n from public.listing_observations where price < 10000;
  if n <> 3 then raise exception 'Prédiction : 3 constats sous 10 000 € en tout, trouvés %', n; end if;

  select count(*) into n from public.project_market_updates
   where (id, project_id) in (
     ('584b7078-e0b0-48af-9437-ced9fb2ed9f2'::uuid, '1143f554-ff80-41b2-a01c-dd3c331a6a1c'::uuid),
     ('0669ca71-230c-49ac-89f1-ad4ebe531c85'::uuid, '1912d449-6dd9-41ae-abfc-3c85a7ea0984'::uuid),
     ('a5d7122d-18b7-40d7-8577-fa3bf62fa7be'::uuid, '955bd13d-0523-48fc-8407-21c65233e3f7'::uuid));
  if n <> 3 then raise exception 'Prédiction : 3 Points marché à supprimer, trouvés %', n; end if;

  select count(*) into n from public.project_market_updates
   where project_id in ('1143f554-ff80-41b2-a01c-dd3c331a6a1c', '1912d449-6dd9-41ae-abfc-3c85a7ea0984',
                        '955bd13d-0523-48fc-8407-21c65233e3f7');
  if n <> 5 then raise exception 'Prédiction : 5 Points marché sur les trois dossiers, trouvés %', n; end if;

  select count(*) into n from public.project_market_update_links
   where project_id in ('1143f554-ff80-41b2-a01c-dd3c331a6a1c', '1912d449-6dd9-41ae-abfc-3c85a7ea0984',
                        '955bd13d-0523-48fc-8407-21c65233e3f7');
  if n <> 0 then raise exception 'Prédiction : aucun lien sur les trois dossiers, trouvés %', n; end if;

  -- Les concurrents : le dernier prix valable, « À vérifier ».
  update public.comparables c
     set price = v.price,
         fields_to_verify = case
           when 'price' = any(c.fields_to_verify) then c.fields_to_verify
           else array_append(c.fields_to_verify, 'price')
         end
    from (values ('716abc2c-e57a-4d9b-b15e-a600a47de80b'::uuid, 336000),
                 ('41ace4cb-ee0e-4599-991b-35add1db887e'::uuid, 1660000),
                 ('84211763-59ff-4cbe-948b-bec7ffec12e4'::uuid, 450000)) as v(id, price)
   where c.id = v.id and c.price = 30;
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'Attendu : 3 concurrents réparés, faits %', n; end if;

  -- Les constats faux : supprimés.
  delete from public.listing_observations
   where price = 30
     and id in ('301af4df-87c6-4f77-9631-4d266b25be54',
                'e7a16d4c-78d1-400d-b817-abf0839c0b98',
                'f432191c-1c8e-422d-a35c-13af9b94bfc8');
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'Attendu : 3 constats supprimés, faits %', n; end if;

  -- Les trois Points marché figés avec le 30 € : supprimés ; les deux autres restent.
  delete from public.project_market_updates
   where id in ('584b7078-e0b0-48af-9437-ced9fb2ed9f2', '0669ca71-230c-49ac-89f1-ad4ebe531c85',
                'a5d7122d-18b7-40d7-8577-fa3bf62fa7be');
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'Attendu : 3 Points marché supprimés, faits %', n; end if;

  select count(*) into n from public.project_market_updates
   where project_id in ('1143f554-ff80-41b2-a01c-dd3c331a6a1c', '1912d449-6dd9-41ae-abfc-3c85a7ea0984',
                        '955bd13d-0523-48fc-8407-21c65233e3f7');
  if n <> 2 then raise exception 'Attendu : 2 Points marché restants, trouvés %', n; end if;
end $$;

-- Comptage après (lecture seule) : 0 et 0, les trois prix réparés « À vérifier », deux Points
-- marché restants (Cagnes-sur-Mer du 02/11, Le Thoronet du 18/11).
-- select (select count(*) from public.comparables where price < 10000) as concurrents_sous_10000,
--        (select count(*) from public.listing_observations where price < 10000) as constats_sous_10000;
-- select id, price, 'price' = any(fields_to_verify) as a_verifier from public.comparables
--  where id in ('716abc2c-e57a-4d9b-b15e-a600a47de80b', '41ace4cb-ee0e-4599-991b-35add1db887e',
--               '84211763-59ff-4cbe-948b-bec7ffec12e4');
-- select id, project_id, made_at from public.project_market_updates
--  where project_id in ('1143f554-ff80-41b2-a01c-dd3c331a6a1c', '1912d449-6dd9-41ae-abfc-3c85a7ea0984',
--                       '955bd13d-0523-48fc-8407-21c65233e3f7') order by made_at;
