import type { SourceSplit } from '@/features/competitor-search/services/duplicate-listings';

// Lot I (Jean-Guy, 04/12) — d'où viennent les biens proposés à un acquéreur : les biens de Stream
// Estate que l'écran a rangés dans ses catégories (leurs liens), ceux que les portails ont aussi
// montrés (vu par le serveur, au dédoublonnage), et les cartes des portails que le serveur a
// rangées. Les liens « proposés » viennent du navigateur : ils ne comptent que parmi ceux envoyés,
// une fois chacun ; le serveur ne les reclasse pas.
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
