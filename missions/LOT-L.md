# Lot L — Pilotage, pour les opérateurs seuls

Niveau Sensible : une migration, des chiffres de toutes les agences lus par les opérateurs
(confidentialité), des coûts. Demande de Jean-Guy, 09/12.

## La demande (Jean-Guy, 09/12)

Une page, pour les comptes opérateur seuls, qui montre, par agence et au total, par mois, sans aucun
nom de client :

1. Vendeur : dossiers, Live lancés, RDV conclus, mandats signés, part d'exclusifs ; prix du vendeur
   au départ, prix après le marché, prix du mandat, prix de vente ; écart entre le prix du mandat et
   celui du conseiller ; délai mandat → compromis.
2. Acquéreur : fiches, biens envoyés, réponses, visites demandées, visites faites, bons de visite,
   offres, offres acceptées ; délai fiche → première visite ; raisons de refus.
3. Prospection : concurrents démarchés, RDV, mandats rentrés, collaborations obtenues et refusées.
4. Plateforme : comptes actifs sur 30 jours, coût par mandat signé, part du forfait consommée.

L'agence de démonstration, les dossiers d'exemple et l'agence des tests ne comptent jamais. Un
export en CSV.

Ne donner aux opérateurs aucun accès aux dossiers des agences : des compteurs seulement.

Maquette d'abord. Migration : sur la base d'essai d'abord (le chef), puis Jean-Guy l'applique à la
production après sauvegarde.

## Ce qui existe (relu le 09/12)

- Les opérateurs : `ACM_OPERATOR_EMAILS`, `requireOperator` (`src/features/operations`), la page
  `/erreurs` (404 pour tout autre compte), dont la mesure des sources du lot I, lue par la clé
  service.
- Le tableau du manager (Administration → Équipe) : `src/features/team` — prise de mandat (M110),
  recherches acquéreur (M120 B), vente (lot C) ; pour l'agence de l'appelant seulement.
- L'agence de démonstration : `agencies.is_demo` (M114) ; le dossier d'exemple :
  `projects.is_example` (M97) ; l'agence des tests : son nom commence par « TEST AUTOMATIQUE »
  (`npm run nettoyer:test`).

## Le plan (architecte, 09/12)

La base compte, la page ne lit que des nombres : quatre fonctions SQL `security definer`, une par
section (`pilotage_vendeur`, `pilotage_acquereur`, `pilotage_prospection`, `pilotage_plateforme`),
fermées au navigateur et ouvertes à la seule clé service, qui rendent (agence, mois, indicateur,
valeur, échantillon), le total compris (`grouping sets`). Aucune table, aucune colonne, aucune ligne
écrite. Un test interdit au code du pilotage toute lecture de table (`.from(`).

Découpage :

- **L0** — la maquette (`missions/maquettes/lot-l/L0-pilotage.png`).
- **L1** — la migration et son test SQL, le gardien-sql, la base d'essai ; Jean-Guy l'applique à la
  production. Purement additive : compatible avec `main`.
- **L2** — la page `/pilotage`, l'entrée du menu du compte, le CSV, les tests de garde, l'e2e.

## Les questions à Jean-Guy (09/12), chacune avec sa réponse par défaut

1. Un prix, un écart, une part ou un délai calculé sur moins de 3 dossiers n'est pas montré pour une
   agence (« < 3 »), total compris ; les comptes s'affichent toujours. Défaut : oui, seuil 3.
2. `/confidentialite` ne change pas : rien n'est gardé, des nombres par agence, comme au lot I.
   Défaut : pas de changement ; Jean-Guy dit s'il prévient la juriste.
3. Les comptes actifs : l'état du jour seulement (la base ne garde pas l'historique des connexions),
   donc sur le mois en cours seulement. Défaut : oui ; un historique demanderait une table et une
   tâche de nuit.
4. L'e2e de la vue opérateur : aucun compte de test n'est opérateur, et le compte des tests partagé
   ne doit pas le devenir (un opérateur ouvre la lecture des notes par l'IA, payante, et d'autres
   écrans : des specs de la nuit tomberaient ; relecteur, 09/12). Défaut : un compte à part, sur la
   base d'essai seulement, dans l'agence des tests, créé par le chef (son mot de passe dans
   `.env.e2e.local`, jamais ailleurs) ; Jean-Guy ajoute son adresse à `ACM_OPERATOR_EMAILS` pour la
   seule branche `essai` dans Vercel (avec la sienne) ; la production ne change pas. Sans cela, l'e2e
   ne prouve que la page introuvable, et Jean-Guy voit la vue opérateur en production.
5. Le total caché (gardien-sql, 09/12) : quand une agence a 1 ou 2 faits pour un prix, un écart, une
   part ou un délai, le total de ce chiffre est caché aussi — sinon le total moins les autres agences
   rendrait le chiffre de cette agence, donc d'un dossier. Écart à la maquette, qui montrait le total.
   Défaut : caché ; avec une petite agence, les prix du total disparaîtront souvent.

Tranché par le chef : « prix du conseiller » = l'analyse de valeur figée à la conclusion (M116) ;
« prix du mandat » = le prix à la signature ; l'agence des tests reconnue à son nom (« TEST
AUTOMATIQUE… », comme `nettoyer:test`) ; les dossiers et fiches archivés ne comptent pas (comme le
tableau du manager) ; la part du forfait se lit sur les plafonds d'aujourd'hui ; le CSV au format
large ; une ligne proposée, « Du départ au mandat ».
