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
M110) : rien à traduire. La V2 sait les filtrer (`unit.floor`, `unit.features`, `areas.land`,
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
| `adverts[].floor`, `elevator`, `constructionYear`, `features` | au niveau du bien : `unit.floor`, `amenities.elevator`, `building.constructionYear`, `unit.features` (`BALCONY`, `TERRACE`, `GARDEN`…) et `amenities` (`swimmingPool`, `parking`) | les étiquettes lues par `stream-estate-features.ts` (balcon, terrasse, jardin, garage, exposition, état) se recomposent depuis ces champs |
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

## Seconde partie, à faire : les recherches de référence rejouées

Elles demandent la clé V2 dans `.env.local` : elle est dans Vercel (production et prévisualisations,
donc l'essai l'aura), mais pas sur le poste, et ACM ne lit jamais une valeur de Vercel.

Méthode, une fois la clé posée : pour chaque recherche de référence (Saint-Laurent-du-Var, Nice
4 pièces, Nice 4 pièces « proximité », et un dossier réel de l'agence Start Academy), la même requête en
V1 et en V2, première page de 20 : le nombre de biens, les biens communs (par l'adresse de leurs
annonces, et par l'identifiant si la V2 garde celui de la V1), les biens importables (au moins une
annonce sur un site que l'extension relit), le coût (le compte d'ACM, puis `/account/api-usage`).
Coût prévu : 8 appels de 20 biens au plus, soit 1,60 € au plus (0,80 € en V1, 0,80 € en V2).
