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
//      comme pour les biens déjà vus d'un acquéreur (Lancement 3, 25/11). Deux annonces d'une MÊME
//      source ne se fondent jamais ainsi (M61), hors Stream Estate (M78, déjà appliqué).
// Le bien gardé est celui de la source la plus riche : Stream Estate (dates, baisses, DPE), puis
// les portails dans l'ordre de la recherche.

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

function lookAlike(a: Entry, b: Entry): boolean {
  // Un programme neuf n'est jamais le même bien qu'une annonce de l'ancien.
  if (a.candidate.isNewBuild !== b.candidate.isNewBuild) return false;
  return isSameStreamEstateProperty(a.candidate, b.candidate);
}

export function sameAcrossSources(a: Entry, b: Entry): boolean {
  return a.portal !== b.portal && (sameListing(a, b) || lookAlike(a, b));
}

// Garde chaque bien une fois ; dit combien de doublons ont été écartés. Par ressemblance, un bien
// gardé n'absorbe qu'UNE annonce de chaque autre source : deux lots identiques publiés sur Bien'ici
// et un seul sur SeLoger restent deux biens (relecteur, 04/12).
export function withoutCrossSourceDuplicates<T extends Entry>(
  entries: readonly T[],
): { kept: T[]; duplicates: number } {
  const rank = (portal: CandidateSource) => {
    const index = PRIORITY.indexOf(portal);
    return index === -1 ? PRIORITY.length : index;
  };
  const byPriority = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rank(a.entry.portal) - rank(b.entry.portal) || a.index - b.index);
  const keptIndexes = new Set<number>();
  const kept: { entry: Entry; absorbed: Set<CandidateSource> }[] = [];
  let duplicates = 0;
  for (const { entry, index } of byPriority) {
    const byListing = kept.find(
      (other) => other.entry.portal !== entry.portal && sameListing(other.entry, entry),
    );
    const twin =
      byListing ??
      kept.find(
        (other) =>
          other.entry.portal !== entry.portal &&
          !other.absorbed.has(entry.portal) &&
          lookAlike(other.entry, entry),
      );
    if (twin) {
      twin.absorbed.add(entry.portal);
      duplicates += 1;
      continue;
    }
    kept.push({ entry, absorbed: new Set() });
    keptIndexes.add(index);
  }
  return { kept: entries.filter((_, index) => keptIndexes.has(index)), duplicates };
}
