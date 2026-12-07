import { STREAM_ESTATE_SOURCE } from '@/features/competitor-search/types';

// Défaut vu en production le 07/12 (Jean-Guy) — « Relire les portails » sans rien lire laissait
// affichés les biens d'une lecture précédente et leur compte, comme s'ils étaient à jour. Rien de
// lu : les biens des portails sont retirés, ceux de Stream Estate restent. Null : il n'y a rien à
// retirer (aucun bien d'un portail affiché), le classement ne se refait pas.
export function withoutPortalReads<T extends { portal: string }>(
  portals: readonly T[],
): T[] | null {
  if (!portals.some((entry) => entry.portal !== STREAM_ESTATE_SOURCE)) return null;
  return portals.filter((entry) => entry.portal === STREAM_ESTATE_SOURCE);
}
