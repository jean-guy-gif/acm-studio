-- Lot L (Jean-Guy, 09/12) — « Pilotage », pour les opérateurs seuls.
--
-- Une page qui montre, par agence et au total, par mois, des compteurs : vendeur, acquéreur,
-- prospection, plateforme. « Ne donne aux opérateurs aucun accès aux dossiers des agences : des
-- compteurs seulement. » C'est la base qui compte : la page n'appelle que ces deux fonctions, et
-- elles ne rendent que des nombres déjà comptés — jamais une ligne de dossier, un nom de client, un
-- identifiant de dossier ou de fiche.
--
--   1. `pilotage_counted_agencies()` : les agences qui comptent — jamais l'agence de démonstration
--      (`is_demo`, M114), jamais l'agence des tests (son nom commence par « TEST AUTOMATIQUE », le
--      critère de `npm run nettoyer:test`) —, avec leurs plafonds d'aujourd'hui (nuls quand ils ne
--      sont pas posés : le serveur applique ses valeurs par défaut).
--   2. `pilotage_counts(p_from, p_to)` : pour chaque mois civil de Paris de la période [p_from,
--      p_to[, chaque compteur, par agence et au total (`agency_id` nul). Chaque fait se range au mois
--      où il a eu lieu. Ne comptent jamais : les dossiers d'exemple (M97), les dossiers archivés,
--      les fiches acquéreur archivées ou de démonstration (comme le tableau du manager et « Ce
--      mois-ci », M110, M135).
--
--      Quatre sortes de valeur : `count` (une somme), `median`, `mean`, `share` (une part, en %).
--      `sample` dit sur combien de faits la valeur est calculée. Sous trois faits, une médiane, une
--      moyenne ou une part n'est pas rendue (`value` nulle) : elle désignerait un dossier (réponse
--      par défaut de la question 1 du lot L). Le total non plus, quand une agence est sous le
--      seuil : le total moins les autres agences la rendrait. Les comptes sont toujours rendus.
--      Des mois entiers seulement (une fenêtre d'un jour daterait chaque fait).
--
-- Les deux fonctions sont `security definer` (elles lisent toutes les agences, et `auth.users` /
-- `auth.sessions` pour les comptes actifs), sans chemin de recherche (`search_path = ''`, chaque nom
-- qualifié), fermées à anon et au navigateur en toutes lettres (Postgres ouvre EXECUTE à `public`
-- d'office), ouvertes à la seule clé de service : la page les appelle après `requireOperator`.
--
-- Compatible avec le code de `main` : deux fonctions neuves ; aucune table, aucune colonne, aucune
-- ligne écrite.

set local lock_timeout = '5s';

create function public.pilotage_counted_agencies()
returns table (
  agency_id uuid,
  agency_name text,
  search_cap_cents integer,
  ai_cap_cents integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.name, s.monthly_cap_cents, i.monthly_cap_cents
    from public.agencies a
    left join public.agency_search_budgets s on s.agency_id = a.id
    left join public.agency_ai_budgets i on i.agency_id = a.id
   where not a.is_demo
     and a.name not like 'TEST AUTOMATIQUE%'
   order by a.name, a.id
$$;

comment on function public.pilotage_counted_agencies() is
  'Lot L — les agences que compte le pilotage (ni démonstration, ni tests), avec leurs plafonds d''aujourd''hui ; réservée à la clé de service.';

create function public.pilotage_counts(p_from date, p_to date)
returns table (
  section text,
  indicator text,
  agency_id uuid,
  month date,
  value numeric,
  sample integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  -- Le début et la fin de la période, à minuit, heure de Paris.
  v_from timestamptz;
  v_to timestamptz;
begin
  -- Des mois entiers seulement : une fenêtre d'un jour daterait chaque fait, et deux fenêtres qui
  -- se recouvrent rendraient la valeur d'un seul dossier sous le seuil (gardien-sql, 09/12).
  if p_from is null or p_to is null or p_to <= p_from or p_to > p_from + interval '5 years'
     or extract(day from p_from) <> 1 or extract(day from p_to) <> 1 then
    raise exception 'pilotage_counts : des mois entiers, du premier du mois au premier du mois, cinq ans au plus';
  end if;
  v_from := p_from::timestamp at time zone 'Europe/Paris';
  v_to := p_to::timestamp at time zone 'Europe/Paris';

  return query
  with counted as (
    select c.agency_id from public.pilotage_counted_agencies() c
  ),
  real_projects as (
    select p.id, p.agency_id, p.created_at, p.live_started_at
      from public.projects p
      join counted a on a.agency_id = p.agency_id
     where not p.is_example
       and p.status <> 'archived'
  ),
  -- Un rendez-vous mené = une conclusion qui a une issue (M111) ; un mandat se date à sa signature,
  -- sinon au rendez-vous (lot C).
  conclusions as (
    select c.agency_id, c.project_id, c.outcome, c.mandate_type, c.concluded_at,
           coalesce(c.signed_at, c.concluded_at) as signed_moment,
           c.frozen_seller_perceived_price, c.frozen_advisor_analysis, c.commercialization_price,
           c.compromise_signed_on, c.deed_signed_on, c.sale_price
      from public.project_meeting_conclusions c
      join real_projects p on p.id = c.project_id
     where c.outcome is not null
  ),
  signed as (
    select * from conclusions where outcome = 'signed'
  ),
  real_buyers as (
    select b.id, b.agency_id, b.created_at
      from public.buyers b
      join counted a on a.agency_id = b.agency_id
     where b.archived_at is null
       and not b.demo
  ),
  -- Une date (sans heure) se range à son jour, à midi à Paris : jamais dans le mois voisin.
  facts (section, indicator, kind, agency_id, at, v) as (
    -- 1 · Vendeur ----------------------------------------------------------------------------------
    select 'vendeur', 'dossiers', 'count', p.agency_id, p.created_at, 1::numeric
      from real_projects p
    union all
    select 'vendeur', 'live_lances', 'count', p.agency_id, p.live_started_at, 1
      from real_projects p
     where p.live_started_at is not null
    union all
    select 'vendeur', 'rdv_conclus', 'count', c.agency_id, c.concluded_at, 1
      from conclusions c
     where c.concluded_at is not null
    union all
    select 'vendeur', 'mandats_signes', 'count', s.agency_id, s.signed_moment, 1
      from signed s
     where s.signed_moment is not null
    union all
    -- Parmi les mandats dont le type est connu (M110).
    select 'vendeur', 'part_exclusifs', 'share', s.agency_id, s.signed_moment,
           case when s.mandate_type = 'exclusive' then 1 else 0 end
      from signed s
     where s.signed_moment is not null
       and s.mandate_type in ('exclusive', 'simple')
    union all
    -- La valeur perçue du début du Live, figée à la conclusion (M56), sur les rendez-vous du mois.
    select 'vendeur', 'prix_depart', 'median', c.agency_id, c.concluded_at,
           c.frozen_seller_perceived_price
      from conclusions c
     where c.concluded_at is not null
       and c.frozen_seller_perceived_price > 0
    union all
    -- Le prix reformulé après avoir vu le marché, figé dans le résumé du Live (M94).
    select 'vendeur', 'prix_apres_marche', 'median', c.agency_id, c.concluded_at,
           l.seller_revised_property_price
      from conclusions c
      join public.live_seller_summary l on l.project_id = c.project_id
     where c.concluded_at is not null
       and l.seller_revised_property_price > 0
    union all
    -- Le prix du mandat à la signature : le prix de commercialisation de la conclusion.
    select 'vendeur', 'prix_mandat', 'median', s.agency_id, s.signed_moment,
           s.commercialization_price
      from signed s
     where s.signed_moment is not null
       and s.commercialization_price > 0
    union all
    -- Le prix de vente, au jour de l'acte (lot C).
    select 'vendeur', 'prix_vente', 'median', s.agency_id,
           (s.deed_signed_on::timestamp + interval '12 hours') at time zone 'Europe/Paris',
           s.sale_price
      from signed s
     where s.deed_signed_on is not null
       and s.sale_price > 0
    union all
    -- Du départ au mandat : l'écart moyen du prix du vendeur au prix du mandat, dossier par dossier
    -- (le calcul du tableau du manager, `averageSignedPriceGap`, M130).
    select 'vendeur', 'depart_au_mandat', 'mean', s.agency_id, s.signed_moment,
           (s.commercialization_price - s.frozen_seller_perceived_price) * 100
             / s.frozen_seller_perceived_price
      from signed s
     where s.signed_moment is not null
       and s.commercialization_price is not null
       and s.frozen_seller_perceived_price > 0
    union all
    -- Le prix du mandat face à l'analyse de valeur du conseiller, figée à la conclusion (M116).
    select 'vendeur', 'ecart_conseiller', 'mean', s.agency_id, s.signed_moment,
           (s.commercialization_price - s.frozen_advisor_analysis) * 100 / s.frozen_advisor_analysis
      from signed s
     where s.signed_moment is not null
       and s.commercialization_price is not null
       and s.frozen_advisor_analysis > 0
    union all
    -- Du mandat au compromis, en jours, rangé au mois du compromis ; le compromis à midi UTC, comme
    -- le tableau du manager (lot C).
    select 'vendeur', 'delai_compromis', 'median', d.agency_id,
           (d.compromise_signed_on::timestamp + interval '12 hours') at time zone 'Europe/Paris',
           d.days
      from (
        select s.agency_id, s.compromise_signed_on,
               (extract(epoch from (
                  (s.compromise_signed_on::timestamp + interval '12 hours') at time zone 'UTC'
                  - s.signed_moment)) / 86400)::numeric as days
          from signed s
         where s.compromise_signed_on is not null
           and s.signed_moment is not null
      ) d
     where d.days >= 0
    union all
    -- 2 · Acquéreur --------------------------------------------------------------------------------
    select 'acquereur', 'fiches', 'count', b.agency_id, b.created_at, 1
      from real_buyers b
    union all
    -- Les biens envoyés, comme « Ce mois-ci » (M135) : les envois notés, et les biens des
    -- sélections partagées ou présentées, chacun une fois par fiche et par mois.
    select 'acquereur', 'biens_envoyes', 'count', e.agency_id, min(e.at), 1
      from (
        select b.agency_id, b.id as buyer_id, pr.source || ':' || pr.reference as item_key,
               pr.sent_at as at
          from public.buyer_proposals pr
          join real_buyers b on b.id = pr.buyer_id
        union all
        select b.agency_id, b.id, i.source || ':' || i.reference, ev.occurred_at
          from public.buyer_events ev
          join real_buyers b on b.id = ev.buyer_id
          join public.buyer_selection_items i on i.selection_id = ev.selection_id
         where ev.kind = 'link_shared'
           and i.removed_at is null
        union all
        select b.agency_id, b.id, i.source || ':' || i.reference, sel.presented_at
          from public.buyer_selections sel
          join real_buyers b on b.id = sel.buyer_id
          join public.buyer_selection_items i on i.selection_id = sel.id
         where sel.presented_at is not null
           and i.removed_at is null
      ) e
     group by e.agency_id, e.buyer_id, e.item_key,
              date_trunc('month', e.at at time zone 'Europe/Paris')
    union all
    -- Les réponses : un bien, une réponse, par mois (M135).
    select 'acquereur', 'reponses', 'count', b.agency_id, min(r.answered_at), 1
      from public.buyer_item_responses r
      join real_buyers b on b.id = r.buyer_id
     group by b.agency_id, r.buyer_id, r.selection_item_id,
              date_trunc('month', r.answered_at at time zone 'Europe/Paris')
    union all
    select 'acquereur', 'visites_demandees', 'count', b.agency_id, v.requested_at, 1
      from public.buyer_visit_requests v
      join real_buyers b on b.id = v.buyer_id
     where v.cancelled_at is null
    union all
    select 'acquereur', 'visites_faites', 'count', b.agency_id, v.visited_at, 1
      from public.buyer_visit_requests v
      join real_buyers b on b.id = v.buyer_id
     where v.cancelled_at is null
       and v.visited_at is not null
    union all
    -- Un bon de visite signé ; celui d'une fiche supprimée depuis reste compté (il reste en base,
    -- M137 A), celui d'une fiche archivée non.
    select 'acquereur', 'bons_de_visite', 'count', d.agency_id, d.signed_at, 1
      from public.buyer_documents d
      join counted a on a.agency_id = d.agency_id
     where d.kind = 'visit_voucher'
       and (d.buyer_id is null or d.buyer_id in (select rb.id from real_buyers rb))
    union all
    -- Les offres : signées dans ACM (M137 B), ou notées déjà faites (lot E).
    select 'acquereur', 'offres', 'count', d.agency_id, d.signed_at, 1
      from public.buyer_documents d
      join counted a on a.agency_id = d.agency_id
     where d.kind = 'purchase_offer'
       and (d.buyer_id is null or d.buyer_id in (select rb.id from real_buyers rb))
    union all
    select 'acquereur', 'offres', 'count', b.agency_id,
           (o.offered_on::timestamp + interval '12 hours') at time zone 'Europe/Paris', 1
      from public.buyer_outside_offers o
      join real_buyers b on b.id = o.buyer_id
    union all
    select 'acquereur', 'offres_acceptees', 'count', d.agency_id, x.decided_at, 1
      from public.buyer_document_acceptances x
      join public.buyer_documents d on d.id = x.document_id
      join counted a on a.agency_id = d.agency_id
     where x.decision = 'accepted'
       and d.kind = 'purchase_offer'
       and (d.buyer_id is null or d.buyer_id in (select rb.id from real_buyers rb))
    union all
    select 'acquereur', 'offres_acceptees', 'count', b.agency_id,
           (o.answered_on::timestamp + interval '12 hours') at time zone 'Europe/Paris', 1
      from public.buyer_outside_offers o
      join real_buyers b on b.id = o.buyer_id
     where o.answer = 'accepted'
       and o.answered_on is not null
    union all
    -- De la fiche à sa première visite faite, en jours, rangé au mois de cette visite.
    select 'acquereur', 'delai_premiere_visite', 'median', f.agency_id, f.first_visit,
           (extract(epoch from (f.first_visit - f.created_at)) / 86400)::numeric
      from (
        select b.agency_id, b.created_at, min(v.visited_at) as first_visit
          from public.buyer_visit_requests v
          join real_buyers b on b.id = v.buyer_id
         where v.cancelled_at is null
           and v.visited_at is not null
         group by b.id, b.agency_id, b.created_at
      ) f
     where f.first_visit >= f.created_at
    union all
    -- 3 · Raisons de refus : les « Pas pour moi » de l'acquéreur (présentation, lien, M122), une
    -- raison une fois par fiche, par bien et par mois, et, après une visite « Pas pour moi », ce
    -- qui l'a gêné (M139). Un bien écarté par le conseiller n'est pas un refus de l'acquéreur.
    select 'refus', reason, 'count', b.agency_id, min(r.answered_at), 1
      from public.buyer_item_responses r
      join real_buyers b on b.id = r.buyer_id
     cross join lateral unnest(r.reasons) as reason
     where r.answer = 'no'
     group by b.agency_id, r.buyer_id, r.selection_item_id, reason,
              date_trunc('month', r.answered_at at time zone 'Europe/Paris')
    union all
    select 'refus', reason, 'count', b.agency_id, v.visited_at, 1
      from public.buyer_visit_requests v
      join real_buyers b on b.id = v.buyer_id
     cross join lateral unnest(v.disliked) as reason
     where v.opinion = 'not_for_me'
       and v.visited_at is not null
       and v.cancelled_at is null
    union all
    -- 4 · Prospection : un bien compte une fois par fait et par mois, qu'il soit le concurrent d'un
    -- ou deux mandats ou un bien démarché pour un acquéreur (la même annonce publiée, M98, M120 A ;
    -- `detach_buyer_origins` recopie les faits sur le bien démarché sans les ôter du concurrent).
    select 'prospection', m.fact, 'count', m.agency_id, min(m.at), 1
      from (
        select c.agency_id, coalesce(c.listing_url, 'concurrent:' || c.id::text) as item_key,
               f.fact, f.at
          from public.comparables c
          join real_projects p on p.id = c.project_id
         cross join lateral (values
           ('demarches', c.prospecting_handed_at),
           ('rdv', c.prospecting_meeting_at),
           ('mandats_rentres', c.prospecting_mandate_at),
           ('collaborations_obtenues', c.prospecting_collaboration_at),
           ('collaborations_refusees', c.prospecting_collaboration_declined_at)
         ) as f (fact, at)
         where f.at is not null
        union all
        select bp.agency_id, bp.listing_url, f.fact, f.at
          from public.buyer_prospects bp
          join counted a on a.agency_id = bp.agency_id
         cross join lateral (values
           ('demarches', bp.prospecting_handed_at),
           ('rdv', bp.prospecting_meeting_at),
           ('mandats_rentres', bp.prospecting_mandate_at),
           ('collaborations_obtenues', bp.prospecting_collaboration_at),
           ('collaborations_refusees', bp.prospecting_collaboration_declined_at)
         ) as f (fact, at)
         where f.at is not null
      ) m
     group by m.agency_id, m.item_key, m.fact,
              date_trunc('month', m.at at time zone 'Europe/Paris')
    union all
    -- 5 · Plateforme ---------------------------------------------------------------------------------
    -- Les comptes et les comptes actifs : l'état d'aujourd'hui (la base ne garde pas l'historique
    -- des connexions), rangé au mois en cours. Actif : une connexion ou une session rafraîchie dans
    -- les 30 derniers jours (les colonnes de `npm run base:qui`).
    select 'plateforme', 'comptes', 'count', pr.agency_id, now(), 1
      from public.profiles pr
      join counted a on a.agency_id = pr.agency_id
     where pr.removed_at is null
    union all
    select 'plateforme', 'comptes_actifs', 'count', pr.agency_id, now(), 1
      from public.profiles pr
      join counted a on a.agency_id = pr.agency_id
      join auth.users u on u.id = pr.id
     where pr.removed_at is null
       and greatest(
             u.last_sign_in_at,
             (select max(greatest(s.refreshed_at at time zone 'UTC', s.updated_at))
                from auth.sessions s
               where s.user_id = u.id)
           ) >= now() - interval '30 days'
    union all
    -- Ce que la recherche a coûté (une annonce, un centime ; veille des acquéreurs comprise, M136)
    -- et ce que l'IA a coûté (en millièmes de centime, M151).
    select 'plateforme', 'cout_recherche_cents', 'count', us.agency_id, us.created_at,
           us.adverts::numeric
      from public.stream_estate_usage us
      join counted a on a.agency_id = us.agency_id
    union all
    select 'plateforme', 'cout_ia_millicents', 'count', ai.agency_id, ai.created_at,
           ai.cost_millicents::numeric
      from public.ai_usage ai
      join counted a on a.agency_id = ai.agency_id
  ),
  in_period as (
    select f.section, f.indicator, f.kind, f.agency_id,
           date_trunc('month', f.at at time zone 'Europe/Paris')::date as month, f.v
      from facts f
     where f.at >= v_from
       and f.at < v_to
  ),
  grouped as (
    select g.section, g.indicator, g.kind, g.agency_id, g.month,
           case g.kind
             when 'count' then sum(g.v)
             when 'median' then (percentile_cont(0.5) within group (order by g.v))::numeric
             when 'mean' then avg(g.v)
             when 'share' then avg(g.v) * 100
           end as value,
           count(g.v)::integer as sample,
           grouping(g.agency_id) = 1 as is_total
      from in_period g
     group by grouping sets (
       (g.section, g.indicator, g.kind, g.agency_id, g.month),
       (g.section, g.indicator, g.kind, g.month)
     )
  ),
  -- Une agence sous le seuil pour un indicateur et un mois masque aussi le total : sinon, le total
  -- moins les autres agences rendrait sa valeur (gardien-sql, 09/12).
  guarded as (
    select r.*,
           bool_or(not r.is_total and r.sample < 3)
             over (partition by r.section, r.indicator, r.month) as one_agency_below
      from grouped r
  )
  select r.section, r.indicator, r.agency_id, r.month,
         case
           when r.kind = 'count' then r.value
           when r.sample < 3 then null
           when r.is_total and r.one_agency_below then null
           else r.value
         end,
         r.sample
    from guarded r
   order by r.month, r.section, r.indicator, r.agency_id nulls first;
end;
$$;

comment on function public.pilotage_counts(date, date) is
  'Lot L — les compteurs du pilotage, par agence et au total, par mois civil de Paris ; des nombres seulement ; réservée à la clé de service.';

revoke all on function public.pilotage_counted_agencies() from public, anon, authenticated;
revoke all on function public.pilotage_counts(date, date) from public, anon, authenticated;
grant execute on function public.pilotage_counted_agencies() to service_role;
grant execute on function public.pilotage_counts(date, date) to service_role;
