import { dpeClass, type DpeClass } from '@/features/dpe/services/dpe';
import { z } from 'zod';

import { detectSource } from '@/features/comparable-import/utils/detect-source';
import { EXTENSION_HOST_SUFFIXES } from '@/features/comparable-import/utils/extension-hosts';
import { communeKey } from '@/features/competitor-search/utils/commune-name';
import { DEMO_LISTING_HOST } from '@/features/demo/constants';
import { normalizePropertyType } from '@/features/competitor-search/utils/normalize-property-type';
import {
  isGeneratedNewBuildTitle,
  isNewBuildAddress,
} from '@/features/competitor-search/services/new-build';
import {
  readLocation,
  readStreamEstateFeatures,
  repeatedLocations,
} from '@/features/competitor-search/services/stream-estate-features';
import type {
  CompetitorCandidate,
  CompetitorSearchCriteria,
  GeoPoint,
  StreamEstatePriceChange,
} from '@/features/competitor-search/types';

// ESSAI STREAM ESTATE — la partie PURE (aucun réseau, aucune clé) : construire la requête depuis
// le bien vendeur, et ramener la réponse de l'API à des candidats ordinaires, qui passeront par
// rankCandidates comme ceux des portails. L'API ne décide de rien : elle propose, le classement
// filtre, le conseiller tranche.

export const STREAM_ESTATE_ENDPOINT = 'https://api.stream.estate/documents/properties';
export const STREAM_ESTATE_PAGE_SIZE = 20; // l'API facture à l'annonce renvoyée
const UPDATED_WITHIN_DAYS = 30; // mesure du 05/10 : à 30 jours, les totaux rejoignent SeLoger

// ANNONCE D'ORIGINE UTILISABLE (décision de Laurent, 05/10) : PAS marquée expirée ET revue par le
// robot il y a 7 jours au plus. Le filtre `expired=false` de la requête ne suffit pas : pour l'API,
// un bien n'est expiré que si TOUTES ses annonces le sont, et son `lastCrawledAt` est celui de sa
// plus récente annonce en ligne, TOUS sites confondus. Mesure sur la réponse enregistrée du 05/10
// (30 biens, 23 sur un site de la liste blanche) : 3 biens n'avaient plus d'annonce d'origine
// utilisable — 2 dont toutes les annonces SeLoger étaient expirées (le bien restait « en ligne »
// par une annonce ParuVendu), 1 dont la seule annonce en ligne d'un site relisible (Figaro) n'avait
// pas été revue depuis 10 jours alors que le bien avait été vu 6 jours plus tôt (via une autre
// annonce). Aucun filtre de l'API ne porte sur la fraîcheur des ANNONCES (doc du 05/10 : `fromUpdatedAt`
// porte sur le bien, `fromExpiredAt` sur la date d'expiration) : le tri se fait donc sur la réponse,
// et ces biens restent facturés — comptés à l'écran.
export const ORIGIN_SEEN_WITHIN_DAYS = 7;
// MISSION 78 (décision de Laurent, 08/10) — aux crans où les pièces sont libérées, une annonce
// d'origine revue depuis 21 jours au plus est gardée, et la carte dit « vue il y a N jours ».
// Mesure du 08/10 (maison 9 pièces à Cagnes-sur-Mer) : 12 des 20 biens reçus à 10 km étaient
// écartés par la règle des 7 jours, aucun n'étant marqué expiré (revus il y a 8 à 22 jours).
export const FREED_ORIGIN_SEEN_WITHIN_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;

// LISTE BLANCHE (décision de Laurent, 05/10) : on ne garde que les biens IMPORTABLES, c'est-à-dire
// ayant au moins une annonce sur un site que l'extension sait relire (copie de
// ALLOWED_HOST_SUFFIXES, extension/page-readiness.js — un test vérifie qu'elles restent égales).
// Un bien publié seulement ailleurs (leboncoin, paruvendu, logic-immo…) n'est pas proposé.
//
// La liste s'applique à la RÉPONSE, pas à la requête : l'API accepte un paramètre `includedSites[]`
// mais ne publie pas ses identifiants de site (ni dans la doc, ni dans les annonces), et ni le nom
// d'éditeur (« SL »), ni le domaine, ni le nom du portail ne sont reconnus (sondé le 05/10 : 0
// résultat en inclusion, aucun effet en exclusion). Conséquence : les biens hors liste sont encore
// renvoyés, donc facturés, puis écartés et comptés.
export const IMPORTABLE_HOST_SUFFIXES = EXTENSION_HOST_SUFFIXES;

const STREAM_PROPERTY_TYPES: Record<string, number> = { apartment: 0, house: 1 };

export type StreamEstateQuery =
  { ok: true; params: URLSearchParams } | { ok: false; reason: 'unsupported_type' };

// « 2026-09-05 15:16:18 », heure de Paris : le format de la doc pour fromUpdatedAt.
export function parisDateTime(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

// Mission 71 — le socle commun à toutes les requêtes des crans : le type du bien vendeur, la vente,
// les annonces en ligne, mises à jour depuis 30 jours. Les tranches (secteur, surface, pièces,
// prix) et la page sont ajoutées par stream-estate-tiers.ts. Seuls l'appartement et la maison sont
// cherchés.
export function baseStreamEstateQuery(
  criteria: Pick<CompetitorSearchCriteria, 'propertyType'>,
  now: Date,
): StreamEstateQuery {
  const type = normalizePropertyType(criteria.propertyType);
  const streamType = type != null ? STREAM_PROPERTY_TYPES[type] : undefined;
  if (streamType == null) {
    return { ok: false, reason: 'unsupported_type' };
  }
  const params = new URLSearchParams();
  params.append('transactionType', '0');
  params.append('propertyTypes[]', String(streamType));
  params.append('expired', 'false');
  const since = new Date(now.getTime() - UPDATED_WITHIN_DAYS * DAY_MS);
  params.append('fromUpdatedAt', parisDateTime(since));
  return { ok: true, params };
}

// La réponse de l'API, lue au plus juste : seuls les champs utilisés sont décrits, tout le
// reste (contacts…) est ignoré et ne quitte jamais le serveur. Mission 152 (partie B) — la
// description et les photos d'origine sont gardées pour la fiche complète, celle du conseiller seul
// (Jean-Guy, 11/11) : elles ne classent rien et ne décident de rien.
const nullableNumber = z.number().nullable().optional();
const nullableString = z.string().nullable().optional();

const advertSchema = z.object({
  url: z.string(),
  // Mission 152 (partie B) — le texte de l'annonce, pour la fiche complète du conseiller seul.
  description: nullableString.catch(null),
  // Mission 129 — la création de l'annonce chez Stream Estate : un nouveau venu se juge sur la plus
  // ancienne date connue du bien, pas sur la seule création du bien.
  createdAt: nullableString,
  // Titre de l'annonce sur son site : celui que SeLoger génère dit « Appartement neuf à vendre ».
  title: nullableString,
  expired: z.boolean().nullable().optional(),
  lastCrawledAt: nullableString,
  // Étape 2 — champs structurés de l'annonce (ordre, jamais filtre).
  floor: nullableNumber,
  elevator: z.boolean().nullable().optional(),
  constructionYear: nullableNumber,
  features: z.array(z.string()).nullable().optional(),
  // Mission 80 — la classe DPE est portée par l'ANNONCE, pas par le bien (mesure du 08/10 :
  // `{"category":"D","value":209}`, clé absente ou catégorie nulle quand le site ne la publie pas).
  // Une forme inattendue ne rend pas le bien illisible : la classe est alors inconnue.
  energy: z.object({ category: nullableString }).nullable().optional().catch(null),
  events: z
    .array(
      z.object({
        createdAt: nullableString,
        fieldName: nullableString,
        percentVariation: nullableNumber,
        // Mission 101 — l'ancien et le nouveau prix d'un changement (chaînes ou nombres selon
        // l'annonce) : une forme inattendue ne rend pas le bien illisible.
        fieldOldValue: z.union([z.string(), z.number()]).nullable().optional().catch(null),
        fieldNewValue: z.union([z.string(), z.number()]).nullable().optional().catch(null),
      }),
    )
    .nullable()
    .optional(),
});

const propertySchema = z.object({
  uuid: z.string(),
  title: nullableString,
  propertyType: nullableNumber,
  price: nullableNumber,
  surface: nullableNumber,
  landSurface: nullableNumber,
  room: nullableNumber,
  // Mission 101 — les chambres, gardées pour créer le concurrent quand la page reste illisible.
  bedroom: nullableNumber.catch(null),
  pricePerMeter: nullableNumber,
  createdAt: nullableString,
  lastCrawledAt: nullableString,
  pictures: z.array(z.string()).nullable().optional(),
  // Mission 152 (partie B) — les photos d'origine, chez le portail (jusqu'à 20), et le texte du
  // bien : pour la fiche complète du conseiller seul. Une forme inattendue ne rend rien illisible.
  picturesRemote: z.array(z.string()).nullable().optional().catch(null),
  description: nullableString.catch(null),
  city: z.object({ name: nullableString, insee: nullableString }).nullable().optional(),
  // Étape 2 — position, étage, ascenseur du bien (valeurs consolidées par Stream Estate).
  location: z.object({ lat: nullableNumber, lon: nullableNumber }).nullable().optional(),
  floor: nullableNumber,
  elevator: z.boolean().nullable().optional(),
  // Lot G — la V2 dit elle-même le neuf (`constructionStatus` : « NEW », « UNDER_CONSTRUCTION ») ;
  // absent en V1.
  constructionStatus: nullableString.catch(null),
  // Lot G — la V2 rend des biens dont les annonces n'ont ni source ni lien : ils se comptent avec
  // ceux qui n'ont pas d'annonce sur un site que l'extension relit. Absent en V1.
  onlyUnlinkedListings: z.boolean().optional().catch(undefined),
  adverts: z.array(advertSchema),
});

const responseSchema = z.object({
  'hydra:totalItems': z.number().optional(),
  'hydra:member': z.array(z.unknown()),
});

export type StreamEstateProperty = z.infer<typeof propertySchema>;
type StreamEstateAdvert = z.infer<typeof advertSchema>;

export type ParsedStreamEstateResponse = {
  candidates: CompetitorCandidate[];
  // Annonces renvoyées par l'API = annonces FACTURÉES (l'API facture à l'élément renvoyé).
  billed: number;
  // Total annoncé par l'API pour ces critères (toutes pages confondues).
  totalItems: number | null;
  // Biens renvoyés mais illisibles (sans annonce exploitable) : comptés, jamais devinés.
  unreadable: number;
  // Biens écartés par la liste blanche : aucune annonce sur un site que l'extension relit.
  outsideWhitelist: number;
  // Biens écartés car leurs annonces sur un site de la liste sont toutes expirées, ou pas revues
  // par le robot depuis plus de 7 jours : aucune annonce d'origine utilisable.
  expiredOrigin: number;
  // Parmi les candidats, les biens NEUFS : gardés et marqués, tenus en réserve par le classement.
  newBuild: number;
  // Mission 71 — la position brute de chaque bien lu (même écarté), pour repérer un point de
  // remplissage d'une page à l'autre.
  locations: { uuid: string; point: GeoPoint | null }[];
};

export function isImportableUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  // Mission 114 — l'hôte RÉSERVÉ des annonces de démonstration (`.invalid`, jamais résolu) est
  // importable aussi : une réponse de l'API réelle ne le porte jamais ; seule la recherche simulée
  // de l'agence de démo le renvoie, et ses annonces s'importent sans extension (actions de
  // démonstration). Il n'entre pas dans IMPORTABLE_HOST_SUFFIXES, qui reste la liste des sites
  // que l'extension sait relire.
  if (host === DEMO_LISTING_HOST) return true;
  return IMPORTABLE_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

// Les adresses de l'API portent parfois des marqueurs de suivi (utm_*) : on les retire, l'annonce
// reste la même.
function cleanAdvertUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    for (const key of [...url.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_')) url.searchParams.delete(key);
    }
    return url.href;
  } catch {
    return null;
  }
}

function isImportableAdvert(advert: StreamEstateAdvert): boolean {
  return cleanAdvertUrl(advert.url) != null && isImportableUrl(advert.url);
}

// Pas marquée expirée, et revue par le robot dans les 7 derniers jours (21 aux crans à pièces
// libres, mission 78). Sans date de passage, rien ne prouve qu'elle soit encore en ligne : pas
// utilisable.
export function isUsableOrigin(
  advert: StreamEstateAdvert,
  now: Date,
  withinDays: number = ORIGIN_SEEN_WITHIN_DAYS,
): boolean {
  if (advert.expired === true || !advert.lastCrawledAt) return false;
  const seenAt = Date.parse(advert.lastCrawledAt);
  return Number.isFinite(seenAt) && now.getTime() - seenAt <= withinDays * DAY_MS;
}

// Mission 78 — depuis combien de jours entiers l'annonce d'origine a été revue, seulement au-delà
// des 7 jours ordinaires : c'est ce que la carte dit (« Annonce vue il y a 12 jours »).
function staleOriginDays(lastCrawledAt: string | null | undefined, now: Date): number | null {
  const seenAt = lastCrawledAt ? Date.parse(lastCrawledAt) : NaN;
  if (!Number.isFinite(seenAt)) return null;
  const age = now.getTime() - seenAt;
  return age > ORIGIN_SEEN_WITHIN_DAYS * DAY_MS ? Math.floor(age / DAY_MS) : null;
}

// L'annonce d'ORIGINE : celle que l'import relira. SEULEMENT parmi les annonces sur un site de la
// liste blanche (un bien Leboncoin + SeLoger a SeLoger pour origine), et seulement si elle est
// utilisable ; la plus récemment vue par le robot. Aucune → null.
export function pickOriginAdvert(
  adverts: StreamEstateAdvert[],
  now: Date,
  withinDays: number = ORIGIN_SEEN_WITHIN_DAYS,
): StreamEstateAdvert | null {
  const usable = adverts.filter(
    (advert) => isImportableAdvert(advert) && isUsableOrigin(advert, now, withinDays),
  );
  if (usable.length === 0) return null;
  return [...usable].sort((a, b) => b.lastCrawledAt!.localeCompare(a.lastCrawledAt!))[0];
}

// Mission 101 — les BAISSES de prix datées, avec l'ancien et le nouveau montant quand l'API les
// donne : de la plus ancienne à la plus récente, une même baisse relevée sur deux annonces du bien
// n'étant comptée qu'une fois. Un montant illisible reste absent, jamais deviné.
export function priceChanges(adverts: StreamEstateAdvert[]): StreamEstatePriceChange[] {
  const amount = (value: string | number | null | undefined): number | null => {
    const parsed = typeof value === 'number' ? value : Number(String(value ?? '').trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  const seen = new Set<string>();
  const changes: StreamEstatePriceChange[] = [];
  for (const advert of adverts) {
    for (const event of advert.events ?? []) {
      const percent = event.percentVariation;
      if (event.fieldName !== 'price' || percent == null || percent >= 0) continue;
      const at = (event.createdAt ?? '').slice(0, 10);
      const id = `${at}|${percent}`;
      if (seen.has(id)) continue;
      seen.add(id);
      changes.push({
        at: at === '' ? null : at,
        from: amount(event.fieldOldValue),
        to: amount(event.fieldNewValue),
        percent,
      });
    }
  }
  return changes.sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
}

// Le bien a-t-il au moins une annonce lisible ? Sinon il est illisible (compté à part de la liste
// blanche : ce n'est pas le même motif).
function hasUsableAdvert(property: StreamEstateProperty): boolean {
  return property.adverts.some((advert) => cleanAdvertUrl(advert.url) != null);
}

// Les baisses de prix (events « price » à variation négative), dans l'ordre chronologique. Une
// même baisse relevée sur deux annonces du bien n'est comptée qu'une fois.
export function priceDrops(adverts: StreamEstateAdvert[]): number[] {
  const seen = new Set<string>();
  const drops: { at: string; value: number }[] = [];
  for (const advert of adverts) {
    for (const event of advert.events ?? []) {
      const value = event.percentVariation;
      if (event.fieldName !== 'price' || value == null || value >= 0) continue;
      const at = (event.createdAt ?? '').slice(0, 10);
      const id = `${at}|${value}`;
      if (seen.has(id)) continue;
      seen.add(id);
      drops.push({ at, value });
    }
  }
  return drops.sort((a, b) => a.at.localeCompare(b.at)).map((drop) => drop.value);
}

// LE NEUF chez Stream Estate : l'API ne le marque pas. Mesure du 05/10 sur les réponses
// enregistrées (136 biens distincts, 7 neufs vus) — repères STRUCTURELS seulement :
// - le titre généré par SeLoger « Appartement neuf à vendre », sur le bien ou sur l'une de ses
//   annonces (même expirée : c'est le bien qui est neuf) → 6 des 7, aucun faux positif (le titre
//   Leboncoin « …refait à neuf… » n'est pas un titre généré) ;
// - une année de construction POSTÉRIEURE à l'année en cours (2028 : livraison à venir) → 2 des 7,
//   dont le seul que le titre ne voit pas (« Appartement à vendre », année 2028). L'année en cours
//   ne suffit pas (une maison de 2026 à Levens n'est pas un programme) ;
// - une adresse /programme/ ou /neuf/ → 0 des 7 (SeLoger publie le neuf sous /annonce/achat/),
//   gardé pour les autres sites.
// L'éditeur ne distingue pas : « SL », type pro, contact « Agence professionnelle » pour 16 annonces
// neuves comme pour 64 de l'ancien. La description n'est JAMAIS lue.
export function isStreamEstateNewBuild(property: StreamEstateProperty, now: Date): boolean {
  // Lot G — la V2 le dit : le neuf reste « en complément » (05/10).
  if (
    property.constructionStatus === 'NEW' ||
    property.constructionStatus === 'UNDER_CONSTRUCTION'
  ) {
    return true;
  }
  if (isGeneratedNewBuildTitle(property.title)) return true;
  const year = now.getFullYear();
  return property.adverts.some(
    (advert) =>
      isGeneratedNewBuildTitle(advert.title) ||
      isNewBuildAddress(advert.url) ||
      (advert.constructionYear != null && advert.constructionYear > year),
  );
}

// MISSION 80 — la classe DPE d'un bien Stream Estate : celle de l'annonce d'ORIGINE (celle que
// l'import relira) ; à défaut, la lettre commune à toutes les annonces qui en portent une ; si
// elles se contredisent, inconnue (« non indiqué »).
export function streamEstateEnergyClass(
  adverts: StreamEstateAdvert[],
  origin: StreamEstateAdvert | null,
): DpeClass | null {
  const fromOrigin = dpeClass(origin?.energy?.category);
  if (fromOrigin != null) return fromOrigin;
  const letters = new Set(
    adverts
      .map((advert) => dpeClass(advert.energy?.category))
      .filter((letter): letter is DpeClass => letter != null),
  );
  return letters.size === 1 ? [...letters][0] : null;
}

const positive = (value: number | null | undefined): number | null =>
  value != null && value > 0 ? value : null;

const STREAM_TYPE_NAMES: Record<number, string> = { 0: 'apartment', 1: 'house' };

// `repeated` : les points portés par plusieurs biens de la même réponse (coordonnées de
// remplissage, écartées) — calculés sur toute la réponse par parseStreamEstateResponse.
export function toCandidate(
  property: StreamEstateProperty,
  now: Date,
  repeated: ReadonlySet<string> = new Set(),
  originWithinDays: number = ORIGIN_SEEN_WITHIN_DAYS,
): CompetitorCandidate | null {
  const origin = pickOriginAdvert(property.adverts, now, originWithinDays);
  const url = origin ? cleanAdvertUrl(origin.url) : null;
  if (origin == null || url == null) return null;
  const host = new URL(url).hostname;
  const stale = staleOriginDays(origin.lastCrawledAt, now);
  return {
    key: property.uuid,
    url,
    title: property.title?.trim() || null,
    price: positive(property.price),
    surfaceArea: positive(property.surface),
    roomsCount: positive(property.room),
    propertyType:
      property.propertyType != null ? (STREAM_TYPE_NAMES[property.propertyType] ?? null) : null,
    pricePerSqm: positive(property.pricePerMeter),
    landArea: positive(property.landSurface),
    city: property.city?.name?.trim() || null,
    photoUrls: (property.pictures ?? []).filter((picture) => picture.startsWith('https://')),
    isNewBuild: isStreamEstateNewBuild(property, now),
    energyClass: streamEstateEnergyClass(property.adverts, origin),
    streamEstate: {
      propertyId: property.uuid,
      originSite: detectSource(host),
      onlineSince: property.createdAt ?? null,
      firstKnownAt: firstKnownAt(property),
      lastSeenAt: origin.lastCrawledAt ?? property.lastCrawledAt ?? null,
      priceDrops: priceDrops(property.adverts),
      bedrooms: positive(property.bedroom),
      priceChanges: priceChanges(property.adverts),
      inseeCode: property.city?.insee?.trim() || null,
      // Lot H — ses annonces relisibles, pour le reconnaître sur un portail lu par l'extension.
      listingUrls: [
        ...new Set(
          property.adverts
            .filter(isImportableAdvert)
            .map((advert) => cleanAdvertUrl(advert.url))
            .filter((value): value is string => value != null),
        ),
      ].slice(0, 10),
      ...(stale != null ? { staleOriginDays: stale } : {}),
      ...sheetExtras(property, origin),
    },
    features: readStreamEstateFeatures(property, repeated),
  };
}

// Mission 152 (partie B) — ce que la fiche complète montre en plus, pour le conseiller seul : le
// texte (celui de l'annonce d'origine, sinon celui du bien), et les photos d'origine en https, 20
// au plus. Absents quand l'API ne les donne pas : rien n'est inventé.
export const SHEET_DESCRIPTION_MAX = 8_000;
export const SHEET_PHOTOS_MAX = 20;
function sheetExtras(
  property: StreamEstateProperty,
  origin: StreamEstateAdvert,
): { description?: string; originalPhotos?: string[]; tags?: string[] } {
  const text = (origin.description ?? property.description ?? '').trim();
  // Mission 151 (partie B) — les étiquettes de l'annonce d'origine (« Calme », « Terrasse »), lues
  // avec le texte pour ce qui compte pour l'acquéreur, jamais gardées ailleurs.
  const tags = [
    ...new Set(
      (origin.features ?? [])
        .filter((tag): tag is string => typeof tag === 'string')
        .map((tag) => tag.trim())
        .filter((tag) => tag !== '' && tag.length <= 60),
    ),
  ].slice(0, 40);
  const photos = [
    ...new Set(
      (property.picturesRemote ?? []).filter(
        (picture) => typeof picture === 'string' && picture.startsWith('https://'),
      ),
    ),
  ].slice(0, SHEET_PHOTOS_MAX);
  return {
    ...(text !== '' ? { description: text.slice(0, SHEET_DESCRIPTION_MAX) } : {}),
    ...(photos.length > 0 ? { originalPhotos: photos } : {}),
    ...(tags.length > 0 ? { tags } : {}),
  };
}

// Retire ce qui ne sert qu'à la fiche complète (préparation vendeur, nouveaux venus). Pur.
export function withoutSheetExtras(candidate: CompetitorCandidate): CompetitorCandidate {
  if (!candidate.streamEstate) return candidate;
  const facts = { ...candidate.streamEstate };
  delete facts.description;
  delete facts.originalPhotos;
  delete facts.tags;
  return { ...candidate, streamEstate: facts };
}

// Toute la réponse : chaque bien devient un candidat, dédupliqué par son identifiant Stream
// Estate. Une réponse qui n'a pas la forme attendue → null (l'action le dira, sans deviner).
// `now` : l'heure de la recherche, qui fixe la fenêtre des 7 jours.
// Mission 71 — `seenLocations` : les positions des biens DÉJÀ lus dans les pages précédentes de la
// même recherche (par identifiant), pour qu'un point de remplissage se repère d'une page à l'autre.
export function parseStreamEstateResponse(
  json: unknown,
  now: Date,
  seenLocations: ReadonlyMap<string, GeoPoint | null> = new Map(),
  // Mission 78 — fraîcheur exigée de l'annonce d'origine : 7 jours, 21 aux crans à pièces libres.
  originWithinDays: number = ORIGIN_SEEN_WITHIN_DAYS,
): ParsedStreamEstateResponse | null {
  const response = responseSchema.safeParse(json);
  if (!response.success) return null;
  const members = response.data['hydra:member'];
  const properties = members.map((member) => propertySchema.safeParse(member));
  // Un point répété se compte par BIEN distinct (un même bien renvoyé deux fois ne compte qu'une).
  const byUuid = new Map<string, GeoPoint | null>(seenLocations);
  for (const property of properties) {
    if (property.success) byUuid.set(property.data.uuid, readLocation(property.data.location));
  }
  const repeated = repeatedLocations([...byUuid.values()]);
  const locations = properties.flatMap((property) =>
    property.success
      ? [{ uuid: property.data.uuid, point: readLocation(property.data.location) }]
      : [],
  );
  const seen = new Set<string>();
  const candidates: CompetitorCandidate[] = [];
  let unreadable = 0;
  let outsideWhitelist = 0;
  let expiredOrigin = 0;
  for (const property of properties) {
    if (property.success && property.data.onlyUnlinkedListings === true) {
      outsideWhitelist += 1;
      continue;
    }
    if (property.success && hasUsableAdvert(property.data)) {
      if (!property.data.adverts.some(isImportableAdvert)) {
        outsideWhitelist += 1;
        continue;
      }
      if (pickOriginAdvert(property.data.adverts, now, originWithinDays) == null) {
        expiredOrigin += 1;
        continue;
      }
    }
    const candidate = property.success
      ? toCandidate(property.data, now, repeated, originWithinDays)
      : null;
    if (candidate == null) {
      unreadable += 1;
      continue;
    }
    if (seen.has(candidate.key!)) continue;
    seen.add(candidate.key!);
    candidates.push(candidate);
  }
  return {
    candidates,
    newBuild: candidates.filter((candidate) => candidate.isNewBuild).length,
    billed: members.length,
    totalItems: response.data['hydra:totalItems'] ?? null,
    unreadable,
    outsideWhitelist,
    expiredOrigin,
    locations,
  };
}

// MISSION 78 (décision de Laurent, 08/10) — LE MÊME BIEN SOUS DEUX IDENTIFIANTS. Stream Estate
// renvoie parfois une même maison deux fois (mesure du 08/10 à Cagnes-sur-Mer : 4 paires sur 28
// biens reçus, une annonce par site rangée sous deux biens). Même commune, même prix, mêmes
// pièces, surface à 2 m² près : c'est le même bien, il n'apparaît et ne compte qu'une fois.
// Exception à M61 (« jamais sur une ressemblance »), pour Stream Estate seulement : ici les
// deux fiches viennent de la même source, qui n'a pas su les rapprocher.
const SAME_PROPERTY_SURFACE_SQM = 2;

export function isSameStreamEstateProperty(
  a: CompetitorCandidate,
  b: CompetitorCandidate,
): boolean {
  if (a.price == null || a.price !== b.price) return false;
  if (a.roomsCount !== b.roomsCount) return false;
  if (a.surfaceArea == null || b.surfaceArea == null) return false;
  if (Math.abs(a.surfaceArea - b.surfaceArea) > SAME_PROPERTY_SURFACE_SQM + 1e-9) return false;
  const inseeA = a.streamEstate?.inseeCode ?? null;
  const inseeB = b.streamEstate?.inseeCode ?? null;
  if (inseeA != null && inseeB != null) return inseeA === inseeB;
  const cityA = communeKey(a.city);
  return cityA != null && cityA === communeKey(b.city);
}

// Mission 100 — ce qu'une réponse de l'API a facturé : chaque annonce renvoyée, lisible ou non.
// Compté sur la réponse brute, pour que la consommation soit enregistrée même quand la recherche
// échoue ensuite.
export function billedAdverts(json: unknown): number {
  if (typeof json !== 'object' || json === null) return 0;
  const members = (json as Record<string, unknown>)['hydra:member'];
  return Array.isArray(members) ? members.length : 0;
}

// Mission 129 — la plus ancienne date connue d'un bien : sa création, celle de ses annonces et de
// leurs événements de prix (cas de Biot : un bien publié le 17/06/2025, créé à nouveau chez Stream
// Estate après le rendez-vous, passait pour un nouveau venu). Les dates illisibles sont ignorées.
function firstKnownAt(property: z.infer<typeof propertySchema>): string | null {
  const dates = [
    property.createdAt,
    ...property.adverts.flatMap((advert) => [
      advert.createdAt,
      ...(advert.events ?? []).map((event) => event.createdAt),
    ]),
  ].filter(
    (value): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value)),
  );
  if (dates.length === 0) return null;
  return dates.reduce((earliest, value) =>
    Date.parse(value) < Date.parse(earliest) ? value : earliest,
  );
}
