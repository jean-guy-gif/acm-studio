import { detectSearchPortal } from '@/features/competitor-search/services/extract-search-results';
import type { FilteredSearchLink } from '@/features/competitor-search/services/build-filtered-search-urls';
import type { SearchPagesRead } from '@/features/competitor-search/services/read-search-pages';
import {
  SEARCH_PORTAL_LABELS,
  STREAM_ESTATE_SOURCE,
  type RankedCandidate,
} from '@/features/competitor-search/types';

// Lot H (Jean-Guy, 04/12) — ce que « Chercher les concurrents » dit des portails : une ligne par
// portail qui ne s'ouvre pas ou ne se lit pas, sans retenir le reste, et le compte commun avec
// Stream Estate.

export const PORTAL_NAMES = 'SeLoger, Bien’ici, Green Acres, Maisons et Appartements';
const RELIRE = '« Relire les portails »';

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count > 1 ? many : one}`;

// Le portail d'un onglet de recherche, pour le nommer (« Cliquez une fois sur l'onglet SeLoger »).
export function tabPortalLabel(tab: { url: string }): string {
  try {
    const portal = detectSearchPortal(new URL(tab.url).hostname);
    return portal ? SEARCH_PORTAL_LABELS[portal] : 'Portail';
  } catch {
    return 'Portail';
  }
}

// À l'ouverture : SeLoger la première fois dans une commune (sans filtre, M150), et les portails
// que la recherche n'ouvre pas encore, faute de connaître la commune chez eux.
export function openingNotes(
  city: string,
  links: readonly FilteredSearchLink[],
  skipped: readonly FilteredSearchLink[],
): string[] {
  return [
    ...links
      .filter((link) => link.needsPlace)
      .map(
        (link) =>
          `${link.label} : première fois à ${city}, sans filtre — ACM retiendra la commune pour la prochaine fois.`,
      ),
    ...skipped.map(
      (link) =>
        `${link.label} : pas encore ouvert à ${city} — faites-y une recherche une fois à la main, puis ${RELIRE} : ACM retiendra la commune.`,
    ),
  ];
}

export const TABS_NOT_OPENED = 'Les onglets des portails n’ont pas pu s’ouvrir.';
export const NO_PORTAL_TAB = `Aucun onglet de ${PORTAL_NAMES} n’est ouvert : relancez « Chercher les concurrents ».`;
export const TABS_NOT_READ = `Les onglets des portails n’ont pas pu être lus — ${RELIRE} pour réessayer.`;

// À la lecture : un onglet resté sur l'écran d'attente du portail, un portail dont la page ne porte
// aucune annonce. Un portail lu ailleurs dans un autre onglet n'est pas dit vide.
export function readingNotes(
  pages: readonly { ok: boolean; url: string; reason?: string }[],
  read: Pick<SearchPagesRead, 'counts' | 'emptyUrls'>,
): string[] {
  const notes: string[] = [];
  const waiting = new Set(
    pages
      .filter((page) => !page.ok && page.reason === 'waiting')
      .map((page) => tabPortalLabel(page)),
  );
  for (const label of waiting) {
    notes.push(
      `${label} : la page est restée sur l’écran d’attente — cliquez une fois sur son onglet, puis ${RELIRE}.`,
    );
  }
  const readLabels = new Set(read.counts.map((count) => count.label));
  for (const label of new Set(read.emptyUrls.map((url) => tabPortalLabel({ url })))) {
    if (!readLabels.has(label) && !waiting.has(label)) {
      notes.push(`${label} : aucune annonce lue sur la page.`);
    }
  }
  return notes;
}

// Le compte commun : « 24 concurrents proposés : 9 de Stream Estate, 15 lus sur les portails ·
// 3 biens vus deux fois, gardés une fois ».
export function searchHeadline(
  ranked: readonly Pick<RankedCandidate, 'portal'>[],
  duplicates: number,
): string | null {
  if (ranked.length === 0) return null;
  const fromStream = ranked.filter((entry) => entry.portal === STREAM_ESTATE_SOURCE).length;
  const fromPortals = ranked.length - fromStream;
  const parts = [
    `${plural(ranked.length, 'concurrent proposé', 'concurrents proposés')} : ${fromStream} de Stream Estate, ${fromPortals} lu${fromPortals > 1 ? 's' : ''} sur les portails`,
  ];
  if (duplicates > 0) {
    parts.push(
      `${plural(duplicates, 'bien vu deux fois, gardé', 'biens vus deux fois, gardés')} une fois`,
    );
  }
  return parts.join(' · ');
}
