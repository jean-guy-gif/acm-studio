# Lot K — L'acquéreur propose un jour et une heure : les phrases pour `/confidentialite`

Validées par la juriste et **publiées** avec le code du lot K (Jean-Guy, 08/12). Préparées le 07/12, à valider par la juriste avant la mise en production du lot K : la page,
validée le 07/11, dit aujourd'hui « ses créneaux de visite parmi une liste ; aucun texte libre »,
deux fois. Avec le lot K, l'acquéreur peut aussi proposer jusqu'à trois jours et heures de visite.
Elles se publient avec le code du lot K, le jour de sa mise en production.

## Pourquoi la page change

Aujourd'hui, l'acquéreur ne donne ses disponibilités que parmi cinq créneaux larges (« Samedi
matin », « En semaine en soirée »…). Avec le lot K, il peut aussi proposer un jour et une heure
précis (« le jeudi 10 décembre à 18 h »), trois au plus, facultatifs, sur le lien du dossier ou
pendant la présentation. Ce n'est pas un texte libre (une date et une heure, choisies dans le
calendrier de l'appareil, l'heure dans une liste au quart d'heure, de 8 h à 20 h 45), mais c'est une
donnée que la page ne nomme pas.

## Où

Section « Ce que conserve ACM Studio », la liste : l'alinéa du dossier acquéreur (le lien) et
l'alinéa « Les réponses de l'acquéreur » (la présentation). Seuls ces deux passages changent ; le
reste de la page ne change pas.

## Les deux passages (avant → la proposition)

1. L'alinéa du dossier acquéreur :

   > … pour chaque bien, le visiter, peut-être ou pas pour lui, avec la raison parmi une liste, et
   > ses créneaux de visite parmi une liste ; ACM Studio n'enregistre que ces réponses, …

   devient

   > … pour chaque bien, le visiter, peut-être ou pas pour lui, avec la raison parmi une liste, ses
   > créneaux de visite parmi une liste et, s'il le souhaite, jusqu'à trois jours et heures de
   > visite qu'il propose ; ACM Studio n'enregistre que ces réponses, …

2. L'alinéa « Les réponses de l'acquéreur » :

   > … ainsi que ses créneaux de visite parmi une liste ; aucun texte libre.

   devient

   > … ainsi que ses créneaux de visite parmi une liste et, s'il le souhaite, jusqu'à trois jours et
   > heures de visite qu'il propose ; aucun texte libre.

## Ce que le code fera (pour vérifier la phrase)

- Les jours et heures proposés sont gardés avec la demande de visite du bien (et, pour le lien, avec
  la sélection, pour les relire à la seconde ouverture), comme les créneaux aujourd'hui : lus par
  les seuls membres de l'agence, écrits par le serveur seul, effacés avec la fiche de l'acquéreur.
- Ils servent au conseiller à confirmer la visite et à préparer un message au vendeur du bien, que
  l'outil n'envoie pas ; ce message dit les jours et heures proposés, jamais le nom de l'acquéreur,
  son budget ni ses notes.
