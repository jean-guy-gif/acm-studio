import type { ProspectingStatus } from '@/features/prospecting/services/prospecting-status';

// Lot D (Jean-Guy, 03/12) — le démarchage d'un concurrent s'arrête quand TOUS les mandats qui l'ont
// retenu sont sous compromis, vendus ou terminés sans vente : sans courrier remis, sa carte quitte
// le tableau, les tâches et la tournée, et aucun nouveau courrier ne présente notre bien. Un
// courrier déjà remis (ou un confrère contacté), un rendez-vous, un mandat rentré, une
// collaboration restent tels quels. Un bien retenu aussi par un mandat qui vit continue. Pur.
const NOT_YET_HANDED: readonly ProspectingStatus[] = ['to_confirm', 'ready'];

export function prospectingStopped(card: {
  row: { status: ProspectingStatus };
  sellers: readonly { closed?: boolean }[];
}): boolean {
  return (
    NOT_YET_HANDED.includes(card.row.status) &&
    card.sellers.length > 0 &&
    card.sellers.every((seller) => seller.closed === true)
  );
}
