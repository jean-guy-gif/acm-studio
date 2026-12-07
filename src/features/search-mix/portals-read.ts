import { STREAM_ESTATE_SOURCE, type CandidateSource } from '@/features/competitor-search/types';

// Lot I — combien de portails ont rendu au moins une carte dans ce que le serveur range : compté
// par lui, jamais reçu du navigateur. Borné à 4, les portails que l'extension lit aujourd'hui.
export function portalsReadOf(
  portals: readonly { portal: CandidateSource | string; candidates: readonly unknown[] }[],
): number {
  return Math.min(
    4,
    new Set(
      portals
        .filter((portal) => portal.portal !== STREAM_ESTATE_SOURCE && portal.candidates.length > 0)
        .map((portal) => portal.portal),
    ).size,
  );
}
