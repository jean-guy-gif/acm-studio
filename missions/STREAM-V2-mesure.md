# Stream Estate V2 — la mesure (lot G, 03/12)

Première partie : ce que dit la documentation, lue le 03/12 (https://next.docs.stream.estate : migration,
authentification, filtrage, pagination, facturation, schéma OpenAPI `openapi.en.json`, page des tarifs
https://stream.estate/pricing ; la documentation V1 https://docs.stream.estate et son journal des
versions). Seconde partie, à faire : les recherches de référence rejouées en V2 (elles demandent la clé
V2 dans `.env.local`, voir « Ce qui manque »).

## La date d'arrêt de la V1

**Aucune date n'est écrite dans la documentation**, ni V1 (page d'accueil, journal des versions, dernière
entrée en juillet 2025, texte complet) ni V2 (page de migration, journal des versions). La page de
migration dit seulement qu'il faut récrire le client et que les clés V1 ne marchent pas en V2. Les
seules dates d'arrêt de la V2 concernent des fonctions de la V2 elle-même (`/favorite-properties`,
le critère `listings.url`). Les dates du 31/12/2026 et du 28/02/2027 ne viennent donc que de leur
e-mail : à faire confirmer par écrit à Stream Estate.

## Ce qui change dans l'appel

| | V1 (aujourd'hui) | V2 |
|---|---|---|
| Adresse | `GET https://api.stream.estate/documents/properties?…` | `POST https://api-v2.stream.estate/properties`, corps JSON |
| Clé | en-tête `X-API-KEY` (clé V1) | en-tête `X-API-KEY`, **une clé V2** (`STREAM_ESTATE_V2_API_KEY`) |
| Réponse | JSON-LD (`hydra:member`, `hydra:totalItems`) | JSON:API (`data[]`, `included[]`, `meta.totalItems`) |
| Un bien seul | `GET /documents/properties/{uuid}` | `GET /properties/{id}` (non utilisé par ACM) |

## Les paramètres qu'ACM envoie

Construits dans `stream-estate.ts` (`buildStreamEstateQuery`), `stream-estate-tiers.ts` (les
élargissements) et `search-filters.ts` (les critères réglés). Tout passe par une seule fonction,
`liveStreamEstatePage` (`stream-estate-fetch.ts`), pour les quatre usages : recherche de concurrents,
biens idéaux d'un acquéreur, veille des acquéreurs, nouveaux venus du Point marché.

| ACM envoie (V1) | En V2 (dans `criteria`, sauf mention) | Note |
|---|---|---|
| `transactionType=0` (vente) | `property.transaction.type: "SELL"` | |
| `propertyTypes[]=0` / `1` | `property.type.in: ["FLAT"]` / `["HOUSE"]` | |
| `expired=false` | rien : les annonces expirées sont cachées par défaut | les inclure demanderait `listings.expiredAt` |
| `fromUpdatedAt=<date>` (30 jours) | `dates.updatedAt: { from: "<ISO 8601>" }` | bornes incluses |
| `includedInseeCodes[]` | `property.locations: { countryCode: "FR", in: { uniqueCodes: [...] } }` | « uniqueCodes » = code INSEE en France |
| `lat`, `lon`, `radius` | `property.locations.in.centerPoint: { latitude, longitude, radiusKm }` | rayon de 0 à 500 km |
| `excludedInseeCodes[]` | `property.locations.nin.uniqueCodes` | |
| `roomMin` / `roomMax` | `property.unit.rooms: { gte, lte }` | |
| `surfaceMin` / `surfaceMax` | `property.areas.displayed: { gte, lte }` | |
| `budgetMin` / `budgetMax` | `property.pricing.displayed: { gte, lte }` | |
| `energyCategories[]` | `property.unit.diagnostic.scores: [{ type: "ENERGY_CONSUMPTION", rating: [...] }]` | |
| `order[updatedAt]=desc` | `sort: { field: "UPDATED_AT", direction: "DESC" }` (hors `criteria`) | c'est aussi le tri par défaut |
| `order[createdAt]=desc` (veille) | `sort: { field: "CREATED_AT", direction: "DESC" }` | |
| `itemsPerPage=20` | `size: 20` (hors `criteria`, 100 au plus) | |
| `page=N` | `page: N`, `paginationType: "PAGE"` | |
| *(rien : la V1 rend le neuf)* | **`property.constructionStatus: { inOrMissing: ["OLD", "NEW", "UNDER_CONSTRUCTION"] }`** | **la V2 cache le neuf par défaut** : sans ce filtre, « le neuf en complément » (05/10) disparaîtrait |

L'étage, l'extérieur, le terrain et la piscine ne partent pas vers l'API (ils trient les biens reçus,
M110) : rien à traduire. La V2 sait les filtrer (`unit.floor`, les booléens de `unit` — `balcony`, `terrace`, `garden` —, `areas.land`,
`amenities.features: ["SWIMMING_POOL"]`), une possibilité pour plus tard, pas pour ce lot.

## Les champs qu'ACM lit

ACM lit le bien et ses annonces dans `stream-estate.ts` (schéma `propertySchema`, `advertSchema`) puis
range tout dans son propre format (`CompetitorCandidate`), le seul qui est gardé en base (résultats
payés, sélections, imports en attente, veille). La V2 se traduit donc **avant** cette lecture : rien
de ce qui est gardé ne change de forme.

| ACM lit (V1) | En V2 | Note |
|---|---|---|
| `property.uuid` | `data[].id` (UUID) | **à vérifier** : le même identifiant que la V1 ? Sinon un bien vu en V1 ne se reconnaît plus par son identifiant (« jamais reproposé », Lancement 3), mais encore par son annonce et sa ressemblance |
| `propertyType` (0 / 1) | `property.propertyType` (`"FLAT"`, `"HOUSE"`…) | |
| `price` | `property.pricing.displayed` | |
| `surface` | `property.area.displayed` | forme exacte (nombre ou objet) à vérifier |
| `landSurface` | `property.area.land.value` + `.unit` | **l'unité peut être l'hectare** : à convertir en m² |
| `room`, `bedroom` | `property.unit.rooms`, `property.unit.bedrooms` | |
| `pricePerMeter` | `property.pricing.pricePerArea` | présence dans la réponse à vérifier ; sinon ACM le calcule (« calculé par ACM », M48) |
| `createdAt`, `lastCrawledAt` | `property.createdAt`, `property.updatedAt` ; `listings[].lastSeenAt` | |
| `title`, `description` | `property.body.title`, `property.body.description` | |
| `pictures` | `property.pictures[].url` | photos chez Stream Estate, WebP 650 × 650 au plus |
| `picturesRemote` (les photos d'origine du portail, fiche complète) | **pas d'équivalent documenté** | proposition : les photos de `pictures`, plus petites ; la fiche complète en montre moins nettes |
| `city.name`, `city.insee` | `property.location.city.name`, `.uniqueCode` | |
| `location.lat`, `.lon` | `property.location.geometry.coordinates` (`[lon, lat]`) | l'ordre est inversé |
| `floor`, `elevator` | `property.unit.floor`, `property.amenities.elevator` | |
| `adverts[]` | `listings[]`, dans `included` (JSON:API), reliées au bien par `relationships.listings` | |
| `adverts[].url`, `title`, `description`, `createdAt` | `listings[].url`, `title`, `description`, `createdAt` | le site d'une annonce se lit dans son adresse, comme aujourd'hui (« importable ») |
| `adverts[].expired` | `listings[].expiredAt` non nul | |
| `adverts[].lastCrawledAt` | `listings[].lastSeenAt` | |
| `adverts[].energy.category` (le DPE est porté par l'annonce, M80) | **au niveau du bien** : `property.unit.diagnostic.scores.ENERGY_CONSUMPTION.rating` | proposition : la classe du bien pour toutes ses annonces |
| `adverts[].floor`, `elevator`, `constructionYear`, `features` | au niveau du bien : `unit.floor`, `amenities.elevator`, `building.constructionYear`, les booléens de `unit` (`balcony`, `terrace`, `garden`, `quiet`, `crossing`, `fireplace`, `cellar`…, pas de `unit.features` dans les vraies réponses) et `amenities` (`swimmingPool`, `parking`) | les étiquettes lues par `stream-estate-features.ts` (balcon, terrasse, jardin, garage, exposition, état) se recomposent depuis ces champs |
| `adverts[].events[]` (les baisses : `fieldName`, `fieldOldValue`, `fieldNewValue`, `percentVariation`, `createdAt`) | `property.changes[]` : `attribute: "DISPLAYED_PRICE"`, `numericOld`, `numericNew`, `variationPercent`, `occurredAt`, `listingId` | chaque changement retrouve son annonce par `listingId` |
| `hydra:totalItems` | `meta.totalItems` (plafonné à 10 000) | |

## La facturation

- V1 : l'API facture **à l'élément renvoyé** (le bien et ses annonces, M100) ; ACM compte
  `hydra:member.length` (`billedAdverts`).
- V2 : « la consommation suit le volume des résultats renvoyés », en crédits ; tarif « Pay as you go »
  **0,01 € l'élément**, sans minimum (forfaits Starter 99 €/mois pour 15 000 éléments, etc.). Le rapport
  crédits / élément n'est pas écrit. Aucun en-tête ne dit ce qu'un appel a coûté ; la consommation se lit
  sur `GET /account/api-usage` (crédits, appels, résultats).
- Ce que propose ACM : compter `data.length` comme aujourd'hui (un bien renvoyé = un élément), puis
  **vérifier sur `/account/api-usage` après les recherches de référence** que les crédits égalent le
  nombre de biens renvoyés. Le plafond de l'agence et la réservation (M100, M105) ne changent pas.
- Débit : 500 requêtes par minute et par clé ; au-delà, 429 avec `X-RateLimit-Retry-After`.

## Ce qui manque à la V2 pour ACM, et ce que je propose

1. **Les photos d'origine du portail** (`picturesRemote`) : la V2 ne rend que ses propres photos
   (650 px). Proposé : les montrer à leur place dans la fiche complète.
2. **Le DPE et les caractéristiques par annonce** : la V2 les porte au niveau du bien. Proposé : la
   valeur du bien pour chacune de ses annonces (en pratique la même).
3. **Le neuf** : caché par défaut en V2. Proposé : le filtre `constructionStatus` ci-dessus, pour garder
   la règle du 05/10.
4. **L'identifiant du bien** : à vérifier sur les recherches rejouées.

## Seconde partie : les recherches de référence rejouées (03/12, 19 h 55)

La même requête, le même jour, en V1 et en V2, première page de 20 biens, mis à jour depuis 30 jours,
tri par mise à jour. Les fixtures d'octobre ne se rejouent pas telles quelles (le marché a changé) : ce
sont leurs recherches qui sont rejouées. Script et réponses brutes hors du dépôt (`streamv2/`).

| Recherche | V1 : total · page · importables | V2 : total · page · importables | Biens communs (par annonce) | Même identifiant |
|---|---|---|---|---|
| Saint-Laurent-du-Var, appartement 4 pièces | 153 · 20 · **18** | 116 · 20 · **8** | 2 | 0 |
| Nice, appartement 4 pièces, 65 à 85 m² | 419 · 20 · **20** | 391 · 20 · **10** | 0 | 0 |
| Nice, 4 pièces, à moins de 1 km du centre | 270 · 20 · **13** | 101 · 20 · **11** | 1 | 0 |
| Dossier réel de Start Academy : maison 5 pièces, 97 à 118 m², Antibes, 500 000 à 650 000 € | 3 · 3 · **2** | 2 · 2 · **1** | 0 | 0 |

« Importable » : au moins une annonce sur un site que l'extension relit (SeLoger, Bien'ici, Green Acres,
Figaro Immobilier, Maisons & Appartements, M45, M50).

### Ce que la V2 ne rend pas : SeLoger, Figaro Immobilier, Green Acres

- **Aucune annonce SeLoger, Figaro Immobilier, Green Acres ni Logic-Immo** dans les quatre réponses V2,
  alors que SeLoger porte le plus d'annonces en V1 (91 à Saint-Laurent-du-Var, 41 à Nice, 13 à Nice
  « proximité »).
- À leur place, des annonces **sans source et sans adresse** : 51 sur 137 à Saint-Laurent-du-Var, 140
  sur 201 à Nice, 31 sur 99 à Nice « proximité », 1 sur 4 à Antibes. Elles portent le prix, la surface,
  le titre, la description, mais ni le site ni le lien.
- La liste des sources de la V2 (`GET /sources`, 6 850 sources) ne connaît ni « Seloger », ni
  « Figaro », ni « Logic-immo », ni « Green-acres » ; « Bienici », « Paruvendu », « Leboncoin »,
  « Vizzit », « Pap », « Maisonsetappartements » y sont.
- Conséquence pour ACM : un bien n'est proposé que s'il a une annonce que l'extension relit (un
  concurrent n'existe qu'en ligne, M46) ; une annonce sans adresse ne s'importe pas, ne se relit pas, ne
  se vérifie pas. En V2, **à peu près la moitié des biens importables disparaissent** (18 → 8, 20 → 10),
  et ce qui reste vient surtout de Bien'ici. Le reste du parcours ne change pas.
- Ce que je propose : **demander par écrit à Stream Estate** si les annonces SeLoger / Figaro / Green
  Acres sont rendues en V2 avec leur adresse (une option, un autre forfait, une date), avant d'arrêter
  la V1. D'ici leur réponse, la V2 se branche telle quelle, derrière l'interrupteur ; les recherches par
  l'extension (« Ouvrir mes recherches », M69) restent le chemin vers SeLoger.

### L'identifiant, la facturation, le neuf, les positions

- **Identifiant** : aucun bien de la V2 ne garde l'identifiant de la V1 (0 sur 62). Un bien vu en V1
  avec un acquéreur se reconnaît encore par son annonce et par sa ressemblance (Lancement 3), plus par
  son identifiant ; les résultats payés gardés sur un dossier (M105) restent lisibles, ils sont au format
  d'ACM.
- **Facturation** : `GET /account/api-usage` du jour : 4 appels, 62 résultats, **62 crédits** — un
  crédit par bien renvoyé, comme la V1. Le compte d'ACM (`data.length`) est juste ; le plafond et la
  réservation ne changent pas. Coût de la mesure : 62 crédits en V2 (0,62 €), 63 biens en V1 (0,63 €).
- **Le neuf** : avec le filtre `constructionStatus`, la V2 rend le neuf (10 biens « NEW » sur 62) : la
  règle « le neuf en complément » (05/10) tient. Sans lui, ils disparaîtraient.
- **Positions** : `location.accuracy` vaut « PRECISE » pour 38 biens sur 62, « CITY » pour 21. Un point
  « CITY » est le centre de la commune : ACM ne le prend pas pour la position du bien (il ne
  l'a pas en V1 non plus, « remplissage », M71) ; seuls « PRECISE » et « STREET » donnent une position.
- **Prix au m²** : absent des réponses V2 ; ACM le calcule (prix ÷ surface), comme pour un portail.
- **Baisses de prix** : `changes[]` avec `attribute: "DISPLAYED_PRICE"`, `numericOld`, `numericNew`,
  `variationPercent`, `occurredAt`, `listingId` (40 changements de prix dans les quatre réponses).
- **Étiquettes** : `unit.condition` (`GOOD`, `NEW`, `TO_RENOVATE`), `unit.orientation` (`SOUTH`…),
  `unit.parking` (`spots[].type: "GARAGE"`, `box`), `unit.balcony` / `terrace` / `garden`,
  `amenities.swimmingPool`, `building.constructionYear`, `area.land.value` (m², sans unité dans ces
  réponses) : ACM les relit comme les étiquettes de la V1.
