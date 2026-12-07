import { slugifyCity } from '@/features/competitor-search/services/build-portal-search-urls';
import {
  SURFACE_FLOOR_SQM,
  WIDEST_SURFACE_TOLERANCE,
} from '@/features/competitor-search/services/rank-candidates';
import type { CompetitorSearchCriteria, SearchPortal } from '@/features/competitor-search/types';
import { SEARCH_PORTAL_LABELS } from '@/features/competitor-search/types';

// MISSION 69 — « Ouvrir mes recherches » : les adresses DÉJÀ FILTRÉES des quatre portails,
// construites depuis le bien vendeur, ouvertes dans des onglets VISIBLES du conseiller (c'est lui
// qui navigue, comme s'il avait réglé les filtres à la main ; ce n'est pas une lecture
// automatique, d'où des formes que le constructeur de la recherche automatique — mission 50,
// robots.txt — n'emploie pas). Formats relevés sur les pages du conseiller (01/10 et 05/10) et
// vérifiés à la main le 05/10.
//
// Valeurs envoyées : type, commune, pièces EXACTES, surface au dernier cran de la lecture (±10 %,
// jamais moins de ±3 m²), fourchette du conseiller STRICTE. La lecture garde ensuite ses crans
// (mission 61). Une donnée absente du bien n'est pas envoyée (aucune valeur inventée).
//
// Trois portails encodent la commune par un identifiant interne, APPRIS (portal_place_ids),
// jamais deviné. Inconnu → l'onglet s'ouvre sur la page de recherche de la commune, sans filtre,
// et l'écran demande de régler la commune une fois.

export type PlacePortal = Exclude<SearchPortal, 'bienici'>;
export const PLACE_PORTALS: readonly PlacePortal[] = [
  'seloger',
  'maisons_appartements',
  'green_acres',
];

export type KnownPlaceIds = Partial<Record<PlacePortal, string>>;

export type FilteredSearchLink = {
  portal: SearchPortal;
  label: string;
  url: string;
  // true : l'identifiant de commune de ce portail n'est pas encore connu — l'onglet n'est PAS
  // filtré, le conseiller règle la commune (et les filtres) une fois.
  needsPlace: boolean;
};

// L'ordre d'ouverture des onglets (et du récapitulatif).
const ORDER: SearchPortal[] = ['seloger', 'bienici', 'maisons_appartements', 'green_acres'];

// Clé de commune de portal_place_ids : « nice|06 ». Sans code postal à 5 chiffres, pas de clé —
// deux communes homonymes de départements différents ne doivent jamais se confondre.
export function placeCityKey(city: string, postalCode: string | null): string | null {
  const slug = slugifyCity(city);
  const postal = postalCode?.trim() ?? '';
  if (slug === '' || !/^\d{5}$/.test(postal)) {
    return null;
  }
  return `${slug}|${postal.slice(0, 2)}`;
}

// Bornes de surface envoyées : ±10 %, plancher ±3 m², arrondies VERS L'EXTÉRIEUR (le portail ne
// doit rien couper que la lecture garderait). 80 → 72–88 ; 20 → 17–23 ; 150 → 135–165.
export function searchSurfaceBounds(surface: number): { min: number; max: number } {
  const tolerance = Math.max(surface * WIDEST_SURFACE_TOLERANCE, SURFACE_FLOOR_SQM);
  // Arrondi au centième avant floor/ceil : 150 × 0,1 vaut 15,000000000000002 en flottant.
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    min: Math.max(0, Math.floor(round(surface - tolerance))),
    max: Math.ceil(round(surface + tolerance)),
  };
}

type Values = {
  kind: 'apartment' | 'house' | null;
  rooms: number | null;
  surface: { min: number; max: number } | null;
  priceMin: number | null;
  priceMax: number | null;
};

function valuesOf(criteria: CompetitorSearchCriteria): Values {
  const type = criteria.propertyType;
  const rooms =
    criteria.roomsCount != null && criteria.roomsCount >= 1
      ? Math.round(criteria.roomsCount)
      : null;
  return {
    kind: type === 'apartment' || type === 'house' ? type : null,
    rooms,
    surface:
      criteria.surfaceArea != null && criteria.surfaceArea > 0
        ? searchSurfaceBounds(criteria.surfaceArea)
        : null,
    priceMin: criteria.advisorPriceMin != null ? Math.round(criteria.advisorPriceMin) : null,
    priceMax: criteria.advisorPriceMax != null ? Math.round(criteria.advisorPriceMax) : null,
  };
}

function withParams(base: string, params: [string, string | number | null][]): string {
  const url = new URL(base);
  for (const [key, value] of params) {
    if (value != null) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

// Bien'ici : /recherche/achat/<commune>-<cp>/<type>/<n>-pieces?prix-min=…&surface-min=…
// Types : appartement, maisonvilla (relevé le 05/10). Pièces : « 1-piece », « 4-pieces ».
function bieniciUrl(criteria: CompetitorSearchCriteria, v: Values): string {
  const slug = slugifyCity(criteria.city);
  const postal = criteria.postalCode?.trim() ?? '';
  const place = /^\d{5}$/.test(postal) ? `${slug}-${postal}` : slug;
  const segments = [`https://www.bienici.com/recherche/achat/${place}`];
  if (v.kind != null) {
    segments.push(v.kind === 'house' ? 'maisonvilla' : 'appartement');
    if (v.rooms != null) {
      segments.push(v.rooms === 1 ? '1-piece' : `${v.rooms}-pieces`);
    }
  }
  return withParams(segments.join('/'), [
    ['prix-min', v.priceMin],
    ['prix-max', v.priceMax],
    ['surface-min', v.surface?.min ?? null],
    ['surface-max', v.surface?.max ?? null],
  ]);
}

function selogerUrl(placeId: string, v: Values): string {
  return withParams('https://www.seloger.com/classified-search', [
    ['distributionTypes', 'Buy'],
    ['estateTypes', v.kind === 'house' ? 'House' : v.kind === 'apartment' ? 'Apartment' : null],
    ['locations', placeId],
    ['numberOfRoomsMin', v.rooms],
    ['numberOfRoomsMax', v.rooms],
    ['priceMin', v.priceMin],
    ['priceMax', v.priceMax],
    ['spaceMin', v.surface?.min ?? null],
    ['spaceMax', v.surface?.max ?? null],
    ['projectTypes', 'Resale'],
  ]);
}

// M&A : nb_piece = 1 (Studio), 2, 3, 4 ou 999 (« 5 pièces et plus ») — le portail ne filtre pas
// exactement au-delà de 4 ; la lecture ramène au nombre exact.
function maisonsUrl(placeId: string, v: Values): string {
  return withParams('https://www.maisonsetappartements.fr/views/Search.php', [
    ['lang', 'fr'],
    ['TypeAnnonce', 'VEN'],
    ['TypeBien', v.kind === 'house' ? 'MAI' : v.kind === 'apartment' ? 'APP' : null],
    ['villes', placeId],
    ['bdgMin', v.priceMin],
    ['bdgMax', v.priceMax],
    ['surfMin', v.surface?.min ?? null],
    ['surfMax', v.surface?.max ?? null],
    ['nb_piece', v.rooms == null ? null : v.rooms >= 5 ? 999 : v.rooms],
  ]);
}

// Green Acres : tout tient dans searchQuery, segments « clé-valeur » enchaînés par des tirets.
// Le terrain minimal (mn_l_s) existe mais n'est PAS envoyé : le terrain départage, il ne filtre
// pas (décision du 01/10).
function greenAcresUrl(placeId: string, v: Values): string {
  const parts = ['cn-fr-lg-fr', `city_id-${placeId}`, 'type-properties-project_type-properties'];
  if (v.kind != null) parts.push(v.kind === 'house' ? 'hab_house-on' : 'hab_appartement-on');
  if (v.priceMin != null) parts.push(`mn_p-${v.priceMin}`);
  if (v.priceMax != null) parts.push(`mx_p-${v.priceMax}`);
  if (v.surface != null) parts.push(`mn_h_s-${v.surface.min}`, `mx_h_s-${v.surface.max}`);
  if (v.rooms != null) parts.push(`mn_rooms-${v.rooms}`, `mx_rooms-${v.rooms}`);
  return `https://www.green-acres.fr/maison-a-vendre?searchQuery=${parts.join('-')}`;
}

// Commune inconnue du portail : sa page de recherche de la commune, sans filtre (formes de la
// mission 50, déjà ouvertes par la recherche automatique).
function unfilteredEntry(portal: PlacePortal, criteria: CompetitorSearchCriteria): string {
  const slug = slugifyCity(criteria.city);
  const postal = criteria.postalCode?.trim() ?? '';
  const department = /^\d{5}$/.test(postal) ? postal.slice(0, 2) : null;
  switch (portal) {
    case 'seloger':
      return department
        ? `https://www.seloger.com/immobilier/achat/immo-${slug}-${department}/`
        : `https://www.seloger.com/immobilier/achat/immo-${slug}/`;
    case 'maisons_appartements':
      return department
        ? `https://www.maisonsetappartements.fr/fr/${department}/vente/${slug}/`
        : `https://www.maisonsetappartements.fr/fr/vente/${slug}/`;
    case 'green_acres':
      return `https://www.green-acres.fr/immobilier/${slug}`;
  }
}

// Mission 150 (mesures du 10/11) — « Ouvrir mes recherches » n'ouvre que les portails dont
// l'adresse est vraiment filtrée : Bien'ici toujours, les autres quand l'identifiant de leur
// commune est connu. Une exception, décidée par Jean-Guy (10/11) : SeLoger s'ouvre UNE fois sans
// filtre sur la page de sa commune (« première fois à Vence, sans filtre ») — elle redirige vers
// une adresse qui porte l'identifiant, que « Lire mes recherches » apprend ; la fois suivante, il
// s'ouvre filtré. Lot J (Jean-Guy, 07/12) : Green Acres aussi — sa page de commune ne porte pas
// l'identifiant dans son adresse mais dans la page (`greenAcresPagePlaceId`), que la lecture
// apprend. Maisons & Appartements (sa page de commune redirige vers l'accueil) ne s'ouvre pas tant
// que le sien n'est pas connu.
export function openableSearchLinks(links: FilteredSearchLink[]): FilteredSearchLink[] {
  return links.filter(
    (link) => !link.needsPlace || link.portal === 'seloger' || link.portal === 'green_acres',
  );
}

export function buildFilteredSearchUrls(
  criteria: CompetitorSearchCriteria,
  placeIds: KnownPlaceIds,
): FilteredSearchLink[] {
  const v = valuesOf(criteria);
  return ORDER.map((portal) => {
    const label = SEARCH_PORTAL_LABELS[portal];
    if (portal === 'bienici') {
      return { portal, label, url: bieniciUrl(criteria, v), needsPlace: false };
    }
    const placeId = placeIds[portal];
    if (placeId == null) {
      return { portal, label, url: unfilteredEntry(portal, criteria), needsPlace: true };
    }
    const url =
      portal === 'seloger'
        ? selogerUrl(placeId, v)
        : portal === 'maisons_appartements'
          ? maisonsUrl(placeId, v)
          : greenAcresUrl(placeId, v);
    return { portal, label, url, needsPlace: false };
  });
}

// Lot H2 (Jean-Guy, 04/12) — « Trouver les biens idéaux » ouvre aussi les portails : une recherche
// par commune de l'acquéreur, avec ce qu'il demande — le type, les pièces et la surface en MINIMUM,
// le budget plafond (+5 %, M118) en maximum. Bien'ici n'écrit pas « N pièces et plus » dans une
// forme d'adresse relevée : pas de pièces dans son adresse, ce sont les catégories (M118) qui les
// jugent ; Maisons et Appartements n'a que des pièces exactes : pas de pièces non plus.
export type BuyerSearchWants = {
  kind: 'apartment' | 'house' | null;
  roomsMin: number | null;
  surfaceMin: number | null;
  priceMax: number | null;
};

export function buildBuyerSearchUrls(
  commune: { city: string; postalCode: string | null },
  wants: BuyerSearchWants,
  placeIds: KnownPlaceIds,
): FilteredSearchLink[] {
  const roomsMin =
    wants.roomsMin != null && wants.roomsMin >= 1 ? Math.round(wants.roomsMin) : null;
  const surfaceMin =
    wants.surfaceMin != null && wants.surfaceMin > 0 ? Math.floor(wants.surfaceMin) : null;
  const priceMax = wants.priceMax != null && wants.priceMax > 0 ? Math.round(wants.priceMax) : null;
  const criteria = {
    city: commune.city,
    postalCode: commune.postalCode,
  } as CompetitorSearchCriteria;
  return ORDER.map((portal): FilteredSearchLink => {
    const label = SEARCH_PORTAL_LABELS[portal];
    if (portal === 'bienici') {
      const slug = slugifyCity(commune.city);
      const postal = commune.postalCode?.trim() ?? '';
      const place = /^\d{5}$/.test(postal) ? `${slug}-${postal}` : slug;
      const segments = [`https://www.bienici.com/recherche/achat/${place}`];
      if (wants.kind != null) segments.push(wants.kind === 'house' ? 'maisonvilla' : 'appartement');
      return {
        portal,
        label,
        url: withParams(segments.join('/'), [
          ['prix-max', priceMax],
          ['surface-min', surfaceMin],
        ]),
        needsPlace: false,
      };
    }
    const placeId = placeIds[portal];
    if (placeId == null) {
      return { portal, label, url: unfilteredEntry(portal, criteria), needsPlace: true };
    }
    const type = (house: string, apartment: string) =>
      wants.kind === 'house' ? house : wants.kind === 'apartment' ? apartment : null;
    if (portal === 'seloger') {
      return {
        portal,
        label,
        url: withParams('https://www.seloger.com/classified-search', [
          ['distributionTypes', 'Buy'],
          ['estateTypes', type('House', 'Apartment')],
          ['locations', placeId],
          ['numberOfRoomsMin', roomsMin],
          ['priceMax', priceMax],
          ['spaceMin', surfaceMin],
          ['projectTypes', 'Resale'],
        ]),
        needsPlace: false,
      };
    }
    if (portal === 'maisons_appartements') {
      return {
        portal,
        label,
        url: withParams('https://www.maisonsetappartements.fr/views/Search.php', [
          ['lang', 'fr'],
          ['TypeAnnonce', 'VEN'],
          ['TypeBien', type('MAI', 'APP')],
          ['villes', placeId],
          ['bdgMax', priceMax],
          ['surfMin', surfaceMin],
        ]),
        needsPlace: false,
      };
    }
    const parts = ['cn-fr-lg-fr', `city_id-${placeId}`, 'type-properties-project_type-properties'];
    const habitat = type('hab_house-on', 'hab_appartement-on');
    if (habitat) parts.push(habitat);
    if (priceMax != null) parts.push(`mx_p-${priceMax}`);
    if (surfaceMin != null) parts.push(`mn_h_s-${surfaceMin}`);
    if (roomsMin != null) parts.push(`mn_rooms-${roomsMin}`);
    return {
      portal,
      label,
      url: `https://www.green-acres.fr/maison-a-vendre?searchQuery=${parts.join('-')}`,
      needsPlace: false,
    };
  });
}
