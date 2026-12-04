import type { SourceSplit } from '@/features/competitor-search/services/duplicate-listings';

// Lot I (Jean-Guy, 04/12) — d'où viennent les biens proposés à un acquéreur : les biens de Stream
// Estate rangés dans ses catégories (leurs liens), ceux que les portails ont aussi montrés, et les
// cartes des portails rangées. Un lien « proposé » qui n'a pas été envoyé n'est pas compté : les
// comptes ne se fondent que sur ce que le serveur a lui-même rangé (M43).
export function idealSourceSplit(input: {
  sentStream: readonly string[];
  proposedStream: readonly string[];
  streamAlsoOnPortals: readonly string[];
  portalsProposed: number;
}): SourceSplit {
  const sent = new Set(input.sentStream);
  const alsoOnPortals = new Set(input.streamAlsoOnPortals);
  const proposed = new Set(input.proposedStream.filter((url) => sent.has(url)));
  const both = [...proposed].filter((url) => alsoOnPortals.has(url)).length;
  return {
    streamOnly: proposed.size - both,
    portalsOnly: Math.max(0, Math.round(input.portalsProposed)),
    both,
  };
}
