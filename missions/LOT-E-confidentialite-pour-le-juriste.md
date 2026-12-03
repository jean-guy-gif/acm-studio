# Lot E — Une offre déjà faite : la phrase pour `/confidentialite`

Validée par la juriste et **publiée** avec le code du lot E (Jean-Guy, 03/12). Préparée (réponse 5 du 03/12 : le lot E garde une donnée nouvelle, l'offre faite
avec le modèle de l'agence, en dehors de l'outil ; la page doit le dire ; la mise en production du
lot E attend l'accord de la juriste, comme les lots B et C). Elle se publie avec le code du lot E,
le jour de sa mise en production.

## Pourquoi la page change

Aujourd'hui, la page décrit l'offre d'achat signée dans l'outil (le texte signé, les signatures,
l'état civil des offrants…). Avec le lot E, le conseiller peut aussi noter une offre que
l'acquéreur a faite en dehors de l'outil, avec le modèle de l'agence (par exemple une offre avec
prêt) : son bien, son prix, sa date et la réponse du vendeur. Rien de cela n'est dit aujourd'hui.

## Où

Section « Ce que conserve ACM Studio », la liste, juste après l'alinéa « L'offre d'achat : … ».
Un alinéa s'ajoute ; aucun autre texte de la page ne change.

## L'alinéa ajouté (la proposition)

> Une offre déjà faite : quand un acquéreur a fait une offre avec le modèle de l'agence, en dehors
> de l'outil, le conseiller peut la noter sur sa fiche : le bien (choisi parmi ceux de sa
> sélection), le prix de l'offre et sa date, la réponse du vendeur (acceptée, en attente ou
> refusée) et sa date ; l'agence garde aussi le nom du conseiller qui l'a notée. Aucun document
> n'est produit ni signé dans l'outil. Ces renseignements servent au conseiller à suivre la vente ;
> ils sont visibles par les seuls membres de l'agence et ne sont jamais montrés au vendeur, à un
> autre acquéreur ni à une autre agence. Ils sont effacés avec la fiche de l'acquéreur.

## Ce que le code fera (pour vérifier la phrase)

- Une table à part (`buyer_outside_offers`, migration du lot E) : la fiche acquéreur, le bien de sa
  sélection, le prix, la date de l'offre, la réponse du vendeur (acceptée, en attente, refusée) et
  sa date, le conseiller qui l'a notée, l'heure de la base. Ni texte d'offre, ni signature, ni état
  civil, ni honoraires.
- Lue par les seuls membres de l'agence (jamais par une autre agence ni par un membre retiré),
  écrite par le serveur seul, après son contrôle ; partie avec la fiche de l'acquéreur
  (`PROCEDURE_EFFACEMENT.md`).
- Une offre acceptée fait passer la fiche « Sous offre » et, sur un mandat de l'agence, le dossier
  du vendeur « Offre acceptée » : ce sont des écrans du conseiller. Rien ne part vers un client :
  ni le vendeur (ni Live, ni document, ni lien), ni un acquéreur.
