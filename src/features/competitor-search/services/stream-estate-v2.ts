// Lot G (Jean-Guy, 03/12) — Stream Estate V2, derrière l'interrupteur `STREAM_ESTATE_VERSION`. ACM
// construit toujours sa requête comme en V1 (les élargissements, les réglages, la veille) et lit
// toujours un bien comme en V1 : ce module traduit, aux deux bouts, et rien d'autre ne change. Ce
// qui est gardé en base est au format d'ACM (`CompetitorCandidate`), jamais celui du fournisseur.
// La correspondance vient de la documentation et des réponses réelles du 03/12
// (`missions/STREAM-V2-mesure.md`). Pur.

export const STREAM_ESTATE_V2_ENDPOINT = 'https://api-v2.stream.estate/properties';

// La V2 cache le neuf par défaut (« OLD » et inconnu seulement) : la règle « le neuf en complément »
// (05/10) demande de le recevoir, comme en V1, pour le ranger à part. Un test la garde.
export const V2_CONSTRUCTION_STATUSES = ['OLD', 'NEW', 'UNDER_CONSTRUCTION'] as const;

const PROPERTY_TYPES: Record<string, string> = { '0': 'FLAT', '1': 'HOUSE' };
const SORT_FIELDS: Record<string, string> = {
  'order[updatedAt]': 'UPDATED_AT',
  'order[createdAt]': 'CREATED_AT',
};

type Range = { gte?: number; lte?: number };
export type V2RequestBody = {
  criteria: { property: Record<string, unknown>; dates?: Record<string, unknown> };
  sort?: { field: string; direction: 'ASC' | 'DESC' };
  size: number;
  page: number;
  paginationType: 'PAGE';
};

// « 2026-11-03T19:55:35 » (l'heure de Paris, sans fuseau, que construit ACM) → ISO 8601. Une heure
// d'écart au plus sur une fenêtre de 30 jours : sans effet sur la recherche.
function isoDate(value: string): string | null {
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const toNumber = (value: string): number | null => {
  const number = Number(value);
  return value.trim() !== '' && Number.isFinite(number) ? number : null;
};

// La requête V1 d'ACM → le corps de `POST /properties`. Un paramètre qu'ACM n'envoyait pas en V1 ne
// se devine pas : la traduction échoue et le dit, aucun appel ne part (une recherche élargie en
// silence coûterait plus, et ne serait plus celle qu'ACM a décidée).
export function v2RequestBody(
  params: URLSearchParams,
): { ok: true; body: V2RequestBody } | { ok: false; unknown: string[] } {
  const property: Record<string, unknown> = {
    constructionStatus: { inOrMissing: [...V2_CONSTRUCTION_STATUSES] },
  };
  const unit: Record<string, Range> = {};
  const areas: Record<string, Range> = {};
  const pricing: Record<string, Range> = {};
  const locationIn: Record<string, unknown> = {};
  const locationOut: Record<string, unknown> = {};
  const centerPoint: Record<string, number> = {};
  const types: string[] = [];
  const included: string[] = [];
  const excluded: string[] = [];
  const energy: string[] = [];
  const unknown: string[] = [];
  let dates: Record<string, unknown> | undefined;
  let sort: V2RequestBody['sort'];
  let size = 20;
  let page = 1;
  const range = (target: Record<string, Range>, key: string, bound: 'gte' | 'lte', raw: string) => {
    const value = toNumber(raw);
    if (value == null) unknown.push(key);
    else target[key] = { ...target[key], [bound]: value };
  };
  for (const [key, value] of params) {
    switch (key) {
      case 'transactionType':
        if (value === '0') property.transaction = { type: 'SELL' };
        else unknown.push(`${key}=${value}`);
        break;
      case 'propertyTypes[]': {
        const type = PROPERTY_TYPES[value];
        if (type) types.push(type);
        else unknown.push(`${key}=${value}`);
        break;
      }
      case 'expired':
        // Les annonces expirées sont cachées par défaut en V2.
        if (value !== 'false') unknown.push(`${key}=${value}`);
        break;
      case 'fromUpdatedAt': {
        const from = isoDate(value);
        if (from) dates = { updatedAt: { from } };
        else unknown.push(key);
        break;
      }
      case 'includedInseeCodes[]':
        included.push(value);
        break;
      case 'excludedInseeCodes[]':
        excluded.push(value);
        break;
      case 'lat':
      case 'lon':
      case 'radius': {
        const number = toNumber(value);
        if (number == null) unknown.push(key);
        else centerPoint[{ lat: 'latitude', lon: 'longitude', radius: 'radiusKm' }[key]] = number;
        break;
      }
      case 'roomMin':
        range(unit, 'rooms', 'gte', value);
        break;
      case 'roomMax':
        range(unit, 'rooms', 'lte', value);
        break;
      case 'surfaceMin':
        range(areas, 'displayed', 'gte', value);
        break;
      case 'surfaceMax':
        range(areas, 'displayed', 'lte', value);
        break;
      case 'budgetMin':
        range(pricing, 'displayed', 'gte', value);
        break;
      case 'budgetMax':
        range(pricing, 'displayed', 'lte', value);
        break;
      case 'energyCategories[]':
        energy.push(value);
        break;
      case 'order[updatedAt]':
      case 'order[createdAt]':
        sort = { field: SORT_FIELDS[key]!, direction: value === 'asc' ? 'ASC' : 'DESC' };
        break;
      case 'itemsPerPage': {
        const number = toNumber(value);
        if (number == null || number < 0 || number > 100) unknown.push(key);
        else size = number;
        break;
      }
      case 'page': {
        const number = toNumber(value);
        if (number == null || number < 1) unknown.push(key);
        else page = number;
        break;
      }
      default:
        unknown.push(key);
    }
  }
  if (unknown.length > 0) return { ok: false, unknown };
  if (types.length > 0) property.type = { in: types };
  if (included.length > 0) locationIn.uniqueCodes = included;
  if (Object.keys(centerPoint).length > 0) {
    if (
      centerPoint.latitude == null ||
      centerPoint.longitude == null ||
      centerPoint.radiusKm == null
    ) {
      return { ok: false, unknown: ['lat/lon/radius'] };
    }
    locationIn.centerPoint = centerPoint;
  }
  if (excluded.length > 0) locationOut.uniqueCodes = excluded;
  if (Object.keys(locationIn).length > 0 || Object.keys(locationOut).length > 0) {
    property.locations = {
      countryCode: 'FR',
      ...(Object.keys(locationIn).length > 0 ? { in: locationIn } : {}),
      ...(Object.keys(locationOut).length > 0 ? { nin: locationOut } : {}),
    };
  }
  if (energy.length > 0) {
    (unit as Record<string, unknown>).diagnostic = {
      scores: [{ type: 'ENERGY_CONSUMPTION', rating: energy }],
    };
  }
  if (Object.keys(unit).length > 0) property.unit = unit;
  if (Object.keys(areas).length > 0) property.areas = areas;
  if (Object.keys(pricing).length > 0) property.pricing = pricing;
  return {
    ok: true,
    body: {
      criteria: { property, ...(dates ? { dates } : {}) },
      ...(sort ? { sort } : {}),
      size,
      page,
      paginationType: 'PAGE',
    },
  };
}

// --- La réponse -------------------------------------------------------------------------------

type Json = Record<string, unknown>;
const obj = (value: unknown): Json | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : null;
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null;

const PICTURES_MAX = 20;
// Seule une position précise est une position : un point « CITY » est le centre de la commune.
const PRECISE_ACCURACIES = new Set(['PRECISE', 'STREET']);

const CONDITIONS: Record<string, string> = {
  EXCELLENT: 'Etat\u00a0: très bon',
  GOOD: 'Etat\u00a0: bon',
  NEW: 'Etat\u00a0: neuf',
  TO_REFRESH: 'Etat\u00a0: à rafraîchir',
  TO_RENOVATE: 'Etat\u00a0: à rénover',
  MAJOR_RENOVATION: 'Etat\u00a0: gros travaux',
};
const ORIENTATIONS: Record<string, string> = {
  NORTH: 'nord',
  NORTH_EAST: 'nord-est',
  EAST: 'est',
  SOUTH_EAST: 'sud-est',
  SOUTH: 'sud',
  SOUTH_WEST: 'sud-ouest',
  WEST: 'ouest',
  NORTH_WEST: 'nord-ouest',
};

// Les équipements du bien, en étiquettes de la V1 (« Terrasse », « 1 parking: Garage », « Etat :
// bon », « Exposition sud », « Piscine ») : ACM les relit comme avant (`stream-estate-features`).
// La V2 les porte au niveau du bien ; ils valent pour chacune de ses annonces (Jean-Guy, 03/12).
export function v2FeatureLabels(attributes: Json): string[] {
  const unit = obj(attributes.unit) ?? {};
  const amenities = obj(attributes.amenities) ?? {};
  const labels: string[] = [];
  for (const [key, word] of [
    ['balcony', 'Balcon'],
    ['terrace', 'Terrasse'],
    ['garden', 'Jardin'],
  ] as const) {
    if (unit[key] === true) labels.push(word);
    if (unit[key] === false) labels.push(`Pas de ${word.toLowerCase()}`);
  }
  const parking = obj(unit.parking);
  const total = num(parking?.total);
  if (total != null && total > 0) {
    const items = arr(parking?.spots).map((spot) => {
      const read = obj(spot);
      if (read?.type === 'GARAGE') return read.box === true ? 'Box' : 'Garage';
      return 'Parking';
    });
    const list = items.length > 0 ? [...new Set(items)] : ['Parking'];
    labels.push(`${total} parking${total > 1 ? 's' : ''}: ${list.join(', ')}`);
  }
  const condition = str(unit.condition);
  if (condition && CONDITIONS[condition]) labels.push(CONDITIONS[condition]);
  const orientations = arr(unit.orientation).filter(
    (value): value is string => typeof value === 'string',
  );
  if (orientations.length === 1 && ORIENTATIONS[orientations[0]!]) {
    labels.push(`Exposition ${ORIENTATIONS[orientations[0]!]}`);
  }
  if (amenities.swimmingPool === true) labels.push('Piscine');
  if (amenities.swimmingPool === false) labels.push('Pas de piscine');
  if (amenities.elevator === true) labels.push('Ascenseur');
  return labels;
}

function energyRating(attributes: Json): string | null {
  const scores = obj(obj(obj(attributes.unit)?.diagnostic)?.scores);
  const rating = str(obj(scores?.ENERGY_CONSUMPTION)?.rating);
  return rating && /^[A-G]$/.test(rating) ? rating : null;
}

// Une baisse ou une hausse du prix affiché, rattachée à son annonce (la forme des événements V1).
function priceEvents(attributes: Json, listingId: string, onlyListing: boolean) {
  return arr(attributes.changes)
    .map(obj)
    .filter(
      (change): change is Json =>
        change != null &&
        change.attribute === 'DISPLAYED_PRICE' &&
        (change.listingId === listingId || (onlyListing && change.listingId == null)),
    )
    .map((change) => ({
      createdAt: str(change.occurredAt),
      fieldName: 'price',
      percentVariation: num(change.variationPercent),
      fieldOldValue: num(change.numericOld),
      fieldNewValue: num(change.numericNew),
    }));
}

function landSurface(attributes: Json): number | null {
  const land = obj(obj(attributes.area)?.land);
  const value = num(land?.value);
  if (value == null) return null;
  return land?.unit === 'HECTARE' ? Math.round(value * 10_000) : value;
}

// Un bien de la V2 (une ressource « Property » et ses annonces dans `included`) → la forme V1 que lit
// `parseStreamEstateResponse`. Une annonce sans adresse (la V2 en rend sans source ni lien, mesure
// du 03/12) n'est pas une annonce pour ACM : elle ne se relit ni ne s'importe.
function v1Property(resource: Json, included: Map<string, Json>): Json | null {
  const id = str(resource.id);
  const attributes = obj(resource.attributes);
  if (!id || !attributes) return null;
  const listings = arr(obj(obj(resource.relationships)?.listings)?.data)
    .map((ref) => obj(ref))
    .map((ref) => (ref ? included.get(`${ref.type}:${ref.id}`) : undefined))
    .filter((listing): listing is Json => listing != null);
  const withUrl = listings.filter((listing) => str(obj(listing.attributes)?.url) != null);
  const labels = v2FeatureLabels(attributes);
  const unit = obj(attributes.unit) ?? {};
  const amenities = obj(attributes.amenities) ?? {};
  const building = obj(attributes.building) ?? {};
  const rating = energyRating(attributes);
  const price = num(obj(attributes.pricing)?.displayed);
  const surface = num(obj(attributes.area)?.displayed);
  const location = obj(attributes.location) ?? {};
  const coordinates = arr(obj(location.geometry)?.coordinates);
  const precise = PRECISE_ACCURACIES.has(String(location.accuracy));
  const city = obj(location.city);
  const pictures = arr(attributes.pictures)
    .map((picture) => str(obj(picture)?.url))
    .filter((url): url is string => url != null)
    .slice(0, PICTURES_MAX);
  return {
    uuid: id,
    title: str(obj(attributes.body)?.title),
    propertyType:
      attributes.propertyType === 'FLAT' ? 0 : attributes.propertyType === 'HOUSE' ? 1 : null,
    price,
    surface,
    landSurface: landSurface(attributes),
    room: num(unit.rooms),
    bedroom: num(unit.bedrooms),
    // Absent de la V2 : ACM le calcule, comme pour un portail.
    pricePerMeter:
      price != null && surface != null && surface > 0 ? Math.round(price / surface) : null,
    createdAt: str(attributes.createdAt),
    lastCrawledAt: str(attributes.updatedAt),
    pictures,
    // Les photos de Stream Estate (650 px) dans la fiche complète (Jean-Guy, 03/12) : la V2 ne rend
    // pas celles du portail.
    picturesRemote: pictures,
    description: str(obj(attributes.body)?.description),
    city: city ? { name: str(city.name), insee: str(city.uniqueCode) } : null,
    location:
      precise && coordinates.length === 2
        ? { lat: num(coordinates[1]), lon: num(coordinates[0]) }
        : null,
    floor: num(unit.floor),
    elevator: typeof amenities.elevator === 'boolean' ? amenities.elevator : null,
    constructionStatus: str(attributes.constructionStatus),
    adverts: withUrl.map((listing) => {
      const read = obj(listing.attributes) ?? {};
      return {
        url: str(read.url)!,
        description: str(read.description),
        createdAt: str(read.createdAt) ?? str(read.publishedAt),
        title: str(read.title),
        expired: read.expiredAt != null,
        lastCrawledAt: str(read.lastSeenAt),
        floor: num(unit.floor),
        elevator: typeof amenities.elevator === 'boolean' ? amenities.elevator : null,
        constructionYear: num(building.constructionYear),
        features: labels,
        energy: rating ? { category: rating } : null,
        events: priceEvents(attributes, String(listing.id), listings.length === 1),
      };
    }),
  };
}

// La réponse JSON:API de `POST /properties` → `{ 'hydra:totalItems', 'hydra:member' }`. Illisible :
// null (la recherche échoue et le dit, M98).
export function v1ShapeFromV2(json: unknown): Json | null {
  const root = obj(json);
  if (!root || !Array.isArray(root.data)) return null;
  const included = new Map<string, Json>();
  for (const item of arr(root.included)) {
    const read = obj(item);
    if (read && typeof read.type === 'string' && typeof read.id === 'string') {
      included.set(`${read.type}:${read.id}`, read);
    }
  }
  const members = root.data
    .map((resource) => {
      const read = obj(resource);
      return read ? v1Property(read, included) : null;
    })
    .filter((member): member is Json => member != null);
  const total = num(obj(root.meta)?.totalItems);
  return { ...(total != null ? { 'hydra:totalItems': total } : {}), 'hydra:member': members };
}
