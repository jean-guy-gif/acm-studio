# Lot K — L'acquéreur propose un jour et une heure

Niveau Sensible : une migration (ce que l'acquéreur répond est gardé en base), ce que voit
l'acquéreur (le lien du dossier et la présentation), le message préparé pour le vendeur, et
`/confidentialite` (le paragraphe des réponses de l'acquéreur, validé par la juriste, dit « ses
créneaux de visite parmi une liste ; aucun texte libre »). Demande de Jean-Guy, 07/12 au soir.

## La demande (Jean-Guy, 07/12)

Sur le lien du dossier et dans la présentation, l'acquéreur ne peut donner que cinq créneaux larges
(« Samedi matin »…). Il doit pouvoir aussi proposer le jour et l'heure qu'il veut.

1. Sous les cinq créneaux, « Ou proposez un jour et une heure » : une date et une heure,
   facultatives, jusqu'à trois propositions.
2. Sur Visites et sur la fiche, Jean-Guy lit sa proposition telle quelle (« propose le jeudi 11/12
   à 18 h »).
3. Quand il confirme la visite, le jour et l'heure proposés sont déjà remplis ; il peut les changer.
4. Le message préparé pour le vendeur reprend sa proposition.

Au passage : sur le lien, à la largeur d'un ordinateur, la barre « Envoyer ma réponse » est collée à
gauche au lieu d'être centrée.

Maquette d'abord. Migration : sur la base d'essai d'abord (le chef), puis Jean-Guy l'applique à la
production après sauvegarde.

## Ce qui existe (relu le 07/12)

- Les cinq créneaux : `AVAILABILITY_SLOTS` (`src/features/buyer-deck/types.ts`) ; gardés sur chaque
  demande de visite (`buyer_visit_requests.availability`, migration `dossier_qui_fait_agir`), et,
  pour le lien, sur la sélection (`buyer_selections.dossier_availability`, `reponse_du_lien`) ;
  écrits par `finish_buyer_presentation` (`presentation_figee`) et `submit_buyer_dossier_answers`
  (`reponse_du_lien`), qui ajoutent les créneaux aux demandes vivantes, sans doublon.
- La saisie : `deck-presentation.tsx` (« Sa réponse ») et `dossier-phone-deck.tsx` (le lien).
- La lecture : `visit-request-row.ts`, `visit-row.tsx` (Visites), « Son suivi » sur la fiche.
- « Confirmer la visite » : `confirm-visit.ts` (`buyer_visit_requests.scheduled_at`).
- Le message au vendeur : « Proposer une visite au vendeur » (`visit-actions.tsx`).
- `/confidentialite`, lignes 385 à 405 : « ses créneaux de visite parmi une liste ; aucun texte
  libre », deux fois.
