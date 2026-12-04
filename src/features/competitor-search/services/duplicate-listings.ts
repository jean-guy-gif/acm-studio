import { listingIdentityKey } from '@/features/comparable-import/utils/extract-listing-key';
import { isSameStreamEstateProperty } from '@/features/competitor-search/services/stream-estate';
import {
  STREAM_ESTATE_SOURCE,
  type CandidateSource,
  type CompetitorCandidate,
} from '@/features/competitor-search/types';

// Lot H (Jean-Guy, 04/12) — « Chercher les concurrents » réunit Stream Estate et les portails lus
// par l'extension : un même bien n'apparaît qu'une fois. Deux sources différentes désignent le
// même bien :
//   1. par l'annonce : une annonce publiée (portail + numéro, M47) que les deux portent — Stream
//      Estate connaît les annonces de chacun de ses biens ;
//   2. à défaut, par la ressemblance de la mission 78 (même commune, même prix, mêmes pièces,
//      surface à 2 m² près) : la V2 de Stream Estate rend les annonces SeLoger sans lien, et un
//      même appartement est souvent publié sur SeLoger et sur Bien'ici. Exception à M61 (« jamais
//      sur une ressemblance »), étendue des doublons de Stream Estate (M78) aux sources mêlées,
//      comme pour les biens déjà vus d'un acquéreur (Lancement 3, 25/11), gardée par Jean-Guy le
//      04/12. Correction du 04/12 (Jean-Guy, essai en production) : deux annonces identiques d'un
//      MÊME portail ne font qu'une carte aussi (le même appartement publié sur Bien'ici par deux
//      agences), au m² près — Stream Estate entre ses biens l'était déjà (M78, appliqué avant).
// Le bien gardé est celui de la source la plus riche : Stream Estate (dates, baisses, DPE), puis
// les portails dans l'ordre de la recherche ; à source égale, le premier lu.

const PRIORITY: CandidateSource[] = [
  STREAM_ESTATE_SOURCE,
  'seloger',
  'bienici',
  'maisons_appartements',
  'green_acres',
];

type Entry = { candidate: CompetitorCandidate; portal: CandidateSource };

// Les annonces publiées d'un bien : toutes celles que Stream Estate connaît, sinon la sienne.
export function listingKeysOf(candidate: CompetitorCandidate): string[] {
  const keys = new Set<string>();
  for (const url of [candidate.url, ...(candidate.streamEstate?.listingUrls ?? [])]) {
    const key = listingIdentityKey(url);
    if (key) keys.add(key);
  }
  return [...keys];
}

function sameListing(a: Entry, b: Entry): boolean {
  const keys = new Set(listingKeysOf(a.candidate));
  return listingKeysOf(b.candidate).some((key) => keys.has(key));
}

// Sur un même portail, « identiques » (Jean-Guy, 04/12) : même prix, mêmes pièces, même surface au
// m² près, même commune. Mesuré sur les pages réelles du dépôt (Nice, 4 pièces) : la tolérance de
// 2 m² y fondait aussi des appartements différents au même prix rond (450 000 € pour 81,7, 82 et
// 83,1 m²) ; au m² près, seuls restent les vrais doublons.
const sameSquareMeters = (a: CompetitorCandidate, b: CompetitorCandidate): boolean =>
  a.surfaceArea != null &&
  b.surfaceArea != null &&
  Math.round(a.surfaceArea) === Math.round(b.surfaceArea);

// Un terrain connu des deux côtés et différent de plus de 10 % : deux maisons différentes, même au
// même prix et à la même surface habitable.
const differentLand = (a: CompetitorCandidate, b: CompetitorCandidate): boolean =>
  a.landArea != null &&
  b.landArea != null &&
  Math.abs(a.landArea - b.landArea) > 0.1 * Math.max(a.landArea, b.landArea);

function lookAlike(a: Entry, b: Entry): boolean {
  // Un programme neuf n'est jamais le même bien qu'une annonce de l'ancien.
  if (a.candidate.isNewBuild !== b.candidate.isNewBuild) return false;
  if (differentLand(a.candidate, b.candidate)) return false;
  if (a.portal === b.portal && !sameSquareMeters(a.candidate, b.candidate)) return false;
  return isSameStreamEstateProperty(a.candidate, b.candidate);
}

export function sameListingOrLookAlike(a: Entry, b: Entry): boolean {
  return (a.portal !== b.portal && sameListing(a, b)) || lookAlike(a, b);
}

// Garde chaque bien une fois ; dit combien de doublons ont été écartés. Par ressemblance, un bien
// gardé n'absorbe qu'UNE annonce de chaque source : trois lots identiques publiés sur Bien'ici
// restent deux biens, deux sur Bien'ici et un sur SeLoger aussi (relecteur, 04/12).
export function withoutDuplicateListings<T extends Entry>(
  entries: readonly T[],
): {
  kept: T[];
  duplicates: number;
  // Lot I — les sources que chaque bien gardé réunit : la sienne, et celles des annonces absorbées.
  sourcesOf: Map<CompetitorCandidate, Set<CandidateSource>>;
} {
  const rank = (portal: CandidateSource) => {
    const index = PRIORITY.indexOf(portal);
    return index === -1 ? PRIORITY.length : index;
  };
  const byPriority = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rank(a.entry.portal) - rank(b.entry.portal) || a.index - b.index);
  const keptIndexes = new Set<number>();
  const kept: { entry: Entry; absorbed: Set<CandidateSource>; sources: Set<CandidateSource> }[] =
    [];
  let duplicates = 0;
  for (const { entry, index } of byPriority) {
    const byListing = kept.find(
      (other) => other.entry.portal !== entry.portal && sameListing(other.entry, entry),
    );
    const twin =
      byListing ??
      kept.find((other) => !other.absorbed.has(entry.portal) && lookAlike(other.entry, entry));
    if (twin) {
      twin.absorbed.add(entry.portal);
      twin.sources.add(entry.portal);
      duplicates += 1;
      continue;
    }
    kept.push({ entry, absorbed: new Set(), sources: new Set([entry.portal]) });
    keptIndexes.add(index);
  }
  return {
    kept: entries.filter((_, index) => keptIndexes.has(index)),
    duplicates,
    sourcesOf: new Map(kept.map((item) => [item.entry.candidate, item.sources])),
  };
}

// Lot I (Jean-Guy, 04/12) — d'où viennent les biens proposés : Stream Estate seul, les portails
// seuls (un ou plusieurs), ou les deux. Ce qui dira si l'on peut réduire Stream Estate.
export type SourceSplit = { streamOnly: number; portalsOnly: number; both: number };

// Un bien absent de la carte des sources (il n'est pas passé par le dédoublonnage) ne compte que
// sa propre source : jamais deviner.
export function sourceSplit(
  entries: readonly Entry[],
  sourcesOf: ReadonlyMap<CompetitorCandidate, ReadonlySet<CandidateSource>>,
): SourceSplit {
  const split: SourceSplit = { streamOnly: 0, portalsOnly: 0, both: 0 };
  for (const entry of entries) {
    const sources = sourcesOf.get(entry.candidate) ?? new Set<CandidateSource>([entry.portal]);
    const stream = sources.has(STREAM_ESTATE_SOURCE);
    const portal = [...sources].some((source) => source !== STREAM_ESTATE_SOURCE);
    if (stream && portal) split.both += 1;
    else if (stream) split.streamOnly += 1;
    else split.portalsOnly += 1;
  }
  return split;
}
