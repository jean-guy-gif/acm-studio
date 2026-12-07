# Mesure — Green Acres et Maisons & Appartements apprennent la commune seuls

Demandée par Jean-Guy le 04/12 (lot H), préparée le 07/12 pour qu'il y passe le moins de temps
possible. Rien n'est codé. Les pages lues ne sont pas gardées dans le dépôt.

## Green Acres — mesuré, rien à faire pour Jean-Guy

Le robots.txt (lu le 07/12, avec le nom du robot d'ACM) permet les pages de commune
(`/immobilier/<commune>`) et les recherches filtrées d'ACM (`searchQuery=cn-fr-…`), une page par
seconde (`Crawl-delay: 1`). Cinq pages lues, deux secondes d'écart :

| Page lue                                     | Identifiant (`<input id="city_id">`) | Contrôle                                       |
| -------------------------------------------- | ------------------------------------ | ---------------------------------------------- |
| `/immobilier/vence`                          | `city_7098`                          | le même que la mesure de la mission 150        |
| `/immobilier/nice`                           | `gr_3668`                            | le même que la recherche enregistrée (fixture) |
| `/immobilier/antibes`                        | `gr_7365`                            | Antibes avec Juan-les-Pins (124 annonces)      |
| `/immobilier/saint-laurent-du-var`           | `city_7228`                          | le titre dit Saint-Laurent-du-Var              |
| recherche filtrée `city_id-gr_7365`, 3 pièces | `gr_7365`                            | « Immobilier Antibes : 321 propriétés »        |

- La page de commune qu'ACM ouvre déjà porte l'identifiant dans un champ unique et structuré :
  aucun service de suggestion, aucune nouvelle version de l'extension, aucune migration.
- Antibes : la page de commune rend `gr_7365` (Antibes et Juan-les-Pins, la commune de l'INSEE), la
  recherche enregistrée en octobre `city_7123` (sans doute Antibes sans Juan-les-Pins) ; les deux
  sont des formes que `learn-place-id.ts` sait garder ; celle de la page de commune est la plus
  juste pour ACM.
- Le code (lot suivant, niveau Moyen, environ une heure) : sans identifiant connu, Green Acres
  s'ouvre une fois sur sa page de commune, comme SeLoger la première fois ; ACM lit `#city_id`
  (une exception à M48, écrite en commentaire : un champ unique, pas le bloc d'une annonce), garde
  la règle de M69 (les cartes confirment la commune), l'enregistre, et la fois suivante l'onglet
  s'ouvre filtré.

## Maisons & Appartements — cinq minutes dans le Chrome de Jean-Guy

Pas faite pour l'instant (Jean-Guy, 07/12) : rangée dans `missions/PLUS_TARD.md` ; l'apprentissage
à la main reste celui d'aujourd'hui.

Le site refuse le robot d'ACM, robots.txt compris (403, une page de blocage) : la mesure se fait à
la main, dans Chrome, pas par un robot. Les scripts publics de son hôte de médias ne contiennent pas
le service de suggestion. La recherche enregistrée de Nice porte `villes=2123` : Nice sert de
contrôle.

1. Ouvrir `https://www.maisonsetappartements.fr/robots.txt`, puis ⌘S, et l'enregistrer dans
   Téléchargements sous `ma-robots.txt`.
2. Ouvrir `https://www.maisonsetappartements.fr/`, puis ⌥⌘I (les outils de Chrome), onglet
   « Réseau » (« Network »), filtre « Fetch/XHR ».
3. Dans le champ « Localisation » du site, taper `Nice` et attendre la liste des suggestions. Une
   ligne nouvelle apparaît dans « Réseau » : clic droit dessus, « Ouvrir dans un nouvel onglet ».
   Dans ce nouvel onglet, ⌘S, `ma-suggestion-nice.txt`.
4. Même chose avec `Vence` : `ma-suggestion-vence.txt`.
5. Si aucune ligne n'apparaît, ou si le nouvel onglet est vide : une capture de l'onglet « Réseau »
   (⇧⌘4), c'est tout.

Ce que la mesure dira : l'adresse du service (sur `www.maisonsetappartements.fr`, que l'extension
publiée sait déjà ouvrir et lire, ou ailleurs), sa méthode (une page qui s'ouvre dans un onglet, ou
non), si le robots.txt la permet, et si la réponse donne `2123` pour Nice. Ouverte et permise :
même plan que Green Acres, sans nouvelle version de l'extension ; sinon, une fonction nouvelle de
l'extension, donc la validation de Google, à décider avec Jean-Guy.
