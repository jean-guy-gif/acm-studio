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

// Le décalage de Paris (en minutes) à un instant donné : +60 l'hiver, +120 l'été.
function parisOffsetMinutes(at: Date): number {
  const name =
    new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', timeZoneName: 'longOffset' })
      .formatToParts(at)
      .find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

// « 2026-11-03T19:55:35 » (l'heure de Paris, sans fuseau, que construit ACM) → ISO 8601, avec le
// décalage de Paris de ce jour-là. Une date qui porte déjà son fuseau est gardée telle quelle.
function isoDate(value: string): string | null {
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const asUtc = new Date(`${value}Z`);
  if (Number.isNaN(asUtc.getTime())) return null;
  return new Date(asUtc.getTime() - parisOffsetMinutes(asUtc) * 60_000).toISOString();
}

// Une date de la V2 (en UTC, « +00:00 ») → l'heure de Paris avec son décalage, la forme de la V1
// (« 2026-11-24T03:14:25+01:00 ») : le jour lu par ACM (`slice(0, 10)`) reste le jour de Paris.
export function parisDate(value: unknown): string | null {
  if (typeof value !== 'string' || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const offset = parisOffsetMinutes(date);
  const local = new Date(date.getTime() + offset * 60_000).toISOString().slice(0, 19);
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${local}${sign}${hh}:${mm}`;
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
  if (unit.quiet === true) labels.push('Calme');
  if (unit.crossing === true) labels.push('Traversant');
  if (unit.fireplace === true) labels.push('Cheminée');
  if (unit.airConditioning === true) labels.push('Climatisation');
  if (unit.cellar === true) labels.push('Cave');
  if (unit.cellar === false) labels.push('Pas de cave');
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

// Les baisses et hausses du prix affiché du bien, quelle que soit l'annonce qui les porte (une
// annonce sans adresse compte aussi : M101, M94), dans la forme des événements V1. Elles sont
// posées sur chaque annonce gardée : ACM ne compte qu'une fois une même baisse vue sur deux annonces.
function priceEvents(attributes: Json) {
  return arr(attributes.changes)
    .map(obj)
    .filter((change): change is Json => change != null && change.attribute === 'DISPLAYED_PRICE')
    .map((change) => ({
      createdAt: parisDate(change.occurredAt),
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
// du 03/12) n'est pas une annonce pour ACM : elle ne se relit ni ne s'importe ; un bien qui n'a que
// celles-là se compte avec les biens « sans annonce sur un site que l'extension relit », jamais
// comme illisible. Un bien sans identifiant ou sans attributs reste dans la liste, vide : il est
// facturé, compte comme illisible, et la page garde sa longueur (M100).
function v1Property(resource: Json, included: Map<string, Json>): Json {
  const id = str(resource.id);
  const attributes = obj(resource.attributes);
  if (!id || !attributes) return {};
  const listings = arr(obj(obj(resource.relationships)?.listings)?.data)
    .map((ref) => obj(ref))
    .map((ref) => (ref ? included.get(`${ref.type}:${ref.id}`) : undefined))
    .filter((listing): listing is Json => listing != null);
  const withUrl = listings.filter((listing) => str(obj(listing.attributes)?.url) != null);
  const labels = v2FeatureLabels(attributes);
  const events = priceEvents(attributes);
  // Stream Estate a vu le bien dès sa première annonce, même sans adresse (M129).
  const firstSeen = [attributes.createdAt, ...listings.map((l) => obj(l.attributes)?.createdAt)]
    .map(parisDate)
    .filter((value): value is string => value != null)
    .reduce<string | null>(
      (earliest, value) =>
        earliest == null || Date.parse(value) < Date.parse(earliest) ? value : earliest,
      null,
    );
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
    createdAt: firstSeen,
    lastCrawledAt: parisDate(attributes.updatedAt),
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
    ...(withUrl.length === 0 && listings.length > 0 ? { onlyUnlinkedListings: true } : {}),
    adverts: withUrl.map((listing) => {
      const read = obj(listing.attributes) ?? {};
      return {
        url: str(read.url)!,
        description: str(read.description),
        createdAt: parisDate(read.createdAt) ?? parisDate(read.publishedAt),
        title: str(read.title),
        expired: read.expiredAt != null,
        lastCrawledAt: parisDate(read.lastSeenAt),
        floor: num(unit.floor),
        elevator: typeof amenities.elevator === 'boolean' ? amenities.elevator : null,
        constructionYear: num(building.constructionYear),
        features: labels,
        energy: rating ? { category: rating } : null,
        events,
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
  // Un élément par bien reçu, lisible ou non : la facture et la pagination comptent la réponse
  // brute (M100).
  const members = root.data.map((resource) => {
    const read = obj(resource);
    return read ? v1Property(read, included) : {};
  });
  const total = num(obj(root.meta)?.totalItems);
  return { ...(total != null ? { 'hydra:totalItems': total } : {}), 'hydra:member': members };
}
