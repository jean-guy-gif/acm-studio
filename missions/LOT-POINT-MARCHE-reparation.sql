-- Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — 1 c, la réparation des six lignes
-- à 30 € (trois concurrents SeLoger, leurs trois constats datés). Les 30 € sont l'abonnement de
-- Castorus, lus par erreur (voir docs/DECISIONS.md, 09/12).
--
-- À JOUER EN PRODUCTION SEULEMENT après le « oui » de Jean-Guy et une sauvegarde vérifiée
-- (npm run sauvegarde, puis npm run sauvegarde:verifier). Une seule instruction : si un comptage
-- ne tombe pas sur la prédiction, elle s'arrête et rien n'est écrit.
--
-- Les concurrents reprennent leur dernier prix valable, relevé avant le 30, et restent « À
-- vérifier » (`price` est déjà dans leurs champs à vérifier ; le cas contraire est prévu) :
--   716abc2c  Cagnes-sur-Mer (SeLoger 26YP2FGW5U1H)  30 → 336 000 €    relevé du 02/11
--   41ace4cb  Biot (SeLoger 264420733)               30 → 1 660 000 €  relevé du 26/10
--   84211763  Le Thoronet (SeLoger 26M9QBULBAJK)      30 → 450 000 €    relevé du 18/11
--                                                       (toujours affiché 450 000 € le 09/12)
-- Les trois constats à 30 € sont SUPPRIMÉS : ce jour-là, la page n'a donné aucun prix du bien.
-- Réécrire leur prix inventerait une lecture qui n'a pas eu lieu (M47 : un constat dit ce qu'ACM a
-- lu ce jour-là) ; la variante, si Jean-Guy la préfère, est en commentaire plus bas.
--   301af4df  Cagnes-sur-Mer  constat du 02/12
--   e7a16d4c  Le Thoronet     constat du 25/11
--   f432191c  Biot            constat du 23/11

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

  -- Variante (si Jean-Guy préfère garder les constats au dernier prix valable), à la place du
  -- « delete » ci-dessus :
  -- update public.listing_observations o set price = v.price, price_per_square_meter = null
  --   from (values ('301af4df-87c6-4f77-9631-4d266b25be54'::uuid, 336000),
  --                ('e7a16d4c-78d1-400d-b817-abf0839c0b98'::uuid, 450000),
  --                ('f432191c-1c8e-422d-a35c-13af9b94bfc8'::uuid, 1660000)) as v(id, price)
  --  where o.id = v.id and o.price = 30;
end $$;

-- Comptage après (lecture seule), à rejouer : 0 et 0 attendus, et les trois prix réparés.
-- select (select count(*) from public.comparables where price < 10000) as concurrents_sous_10000,
--        (select count(*) from public.listing_observations where price < 10000) as constats_sous_10000;
-- select id, price, 'price' = any(fields_to_verify) as a_verifier from public.comparables
--  where id in ('716abc2c-e57a-4d9b-b15e-a600a47de80b', '41ace4cb-ee0e-4599-991b-35add1db887e',
--               '84211763-59ff-4cbe-948b-bec7ffec12e4');
