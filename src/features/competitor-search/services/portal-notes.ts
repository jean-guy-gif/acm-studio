import { slugifyCity } from '@/features/competitor-search/services/build-portal-search-urls';
import { detectSearchPortal } from '@/features/competitor-search/services/extract-search-results';
import type { FilteredSearchLink } from '@/features/competitor-search/services/build-filtered-search-urls';
import type { SearchPagesRead } from '@/features/competitor-search/services/read-search-pages';
import {
  SEARCH_PORTAL_LABELS,
  STREAM_ESTATE_SOURCE,
  type RankedCandidate,
  type SearchPortal,
} from '@/features/competitor-search/types';

// Lot H (Jean-Guy, 04/12) — ce que « Chercher les concurrents » dit des portails : une ligne par
// portail qui ne s'ouvre pas ou ne se lit pas, sans retenir le reste, et le compte commun avec
// Stream Estate.

export const PORTAL_NAMES = 'SeLoger, Bien’ici, Green Acres, Maisons et Appartements';
const RELIRE = '« Relire les portails »';

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count > 1 ? many : one}`;

const portalOfUrl = (url: string): SearchPortal | null => {
  try {
    return detectSearchPortal(new URL(url).hostname);
  } catch {
    return null;
  }
};

// Le portail d'un onglet de recherche, pour le nommer (« Cliquez une fois sur l'onglet SeLoger »).
export function tabPortalLabel(tab: { url: string }): string {
  const portal = portalOfUrl(tab.url);
  return portal ? SEARCH_PORTAL_LABELS[portal] : 'Portail';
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

// Lot H (Jean-Guy, 04/12) — sans code postal, les portails ne trouvent pas la commune (SeLoger
// affichait une page d'erreur pour « Saint laurent du var » sans code postal) : ils ne sont pas
// ouverts, et l'écran le dit avant même la recherche.
export const POSTAL_CODE_MISSING =
  'Le bien vendeur n’a pas de code postal\u00a0: sans lui, les portails ne trouvent pas la commune. Ajoutez-le dans «\u00a0Bien vendeur\u00a0», puis relancez la recherche.';

export function hasPostalCode(postalCode: string | null | undefined): boolean {
  return /^\d{5}$/.test(postalCode?.trim() ?? '');
}

export const TABS_NOT_OPENED = 'Les onglets des portails n’ont pas pu s’ouvrir.';
export const NO_PORTAL_TAB = `Aucun onglet de ${PORTAL_NAMES} n’a pu être lu.`;
export const TABS_NOT_READ = `Les onglets des portails n’ont pas pu être lus — ${RELIRE} pour réessayer.`;

// Ce qui, dans l'adresse d'une recherche, désigne sa commune chez le portail : SeLoger
// `locations`, Maisons et Appartements `villes`, Green Acres `city_id-…`.
function placeTokens(url: string): string[] {
  try {
    const parsed = new URL(url);
    return [
      parsed.searchParams.get('locations'),
      parsed.searchParams.get('villes'),
      /city_id-([a-z0-9_]+)/i.exec(decodeURIComponent(parsed.search))?.[1] ?? null,
    ].filter((token): token is string => token != null && token !== '');
  } catch {
    return [];
  }
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export type SearchScope = {
  // La commune du dossier, ou les communes d'un acquéreur (lot H2).
  cities: readonly string[];
  links: readonly FilteredSearchLink[];
  skipped: readonly FilteredSearchLink[];
};

// Lot H — l'extension lit tous les onglets de portail ouverts, ceux d'un autre dossier compris ; une
// carte sans ville y serait prise pour la commune du dossier (M61, la provenance). Seuls sont lus
// les onglets de CETTE recherche : leur adresse porte l'identifiant de la commune chez le portail,
// ou son nom (Bien'ici, SeLoger et Green Acres la première fois). Un portail dont la commune n'est
// pas encore connue et qui ne s'ouvre pas (Maisons & Appartements) est lu en entier : la recherche
// que le conseiller y a faite à la main apprend son identifiant (M69). Lot J — Green Acres sans
// identifiant s'ouvre sur sa page de commune, et reste lu en entier comme avant : une recherche
// faite à la main (`city_id-…`, sans le nom de la commune) apprend encore son identifiant.
export function inSearchScope(url: string, scope: SearchScope): boolean {
  const portal = portalOfUrl(url);
  if (portal == null) return false;
  if (scope.skipped.some((link) => link.portal === portal)) return true;
  if (
    portal === 'green_acres' &&
    scope.links.some((link) => link.portal === portal && link.needsPlace)
  ) {
    return true;
  }
  const links = scope.links.filter((candidate) => candidate.portal === portal);
  if (links.length === 0) return false;
  let lower = url.toLowerCase();
  try {
    lower = decodeURIComponent(url).toLowerCase();
  } catch {
    // Une adresse mal encodée se compare telle quelle.
  }
  const tokens = links.flatMap((link) => placeTokens(link.url));
  if (tokens.some((token) => lower.includes(token.toLowerCase()))) return true;
  return scope.cities.some((city) => {
    const slug = slugifyCity(city);
    return slug !== '' && new RegExp(`(^|[/=_-])${escapeRegExp(slug)}([-/_?&]|$)`).test(lower);
  });
}

// À la lecture : un onglet resté sur l'écran d'attente du portail, un onglet illisible, un portail
// dont la page ne porte aucune annonce, un portail ouvert dont aucune page n'a été lue, des onglets
// d'une autre recherche laissés de côté. Un portail lu dans un autre onglet n'est pas dit vide.
export function readingNotes(
  pages: readonly { ok: boolean; url: string; reason?: string }[],
  read: Pick<SearchPagesRead, 'counts' | 'emptyUrls'>,
  options: {
    opened?: readonly FilteredSearchLink[];
    outOfScope?: number;
    // Les pages sans carte qui écrivent une erreur (`showsNotFoundPage`).
    errorUrls?: readonly string[];
    // Lot H2 — sur la page d'un acquéreur, ses communes viennent du référentiel, pas d'un bien.
    forBuyer?: boolean;
  } = {},
): string[] {
  const notes: string[] = [];
  const said = new Set(read.counts.map((count) => count.label));
  const sayOnce = (label: string, text: string) => {
    if (said.has(label)) return;
    said.add(label);
    notes.push(text);
  };
  const failed = pages.filter((page) => !page.ok);
  for (const page of failed.filter((item) => item.reason === 'waiting')) {
    const label = tabPortalLabel(page);
    sayOnce(
      label,
      `${label} : la page est restée sur l’écran d’attente — cliquez une fois sur son onglet, puis ${RELIRE}.`,
    );
  }
  for (const page of failed) {
    const label = tabPortalLabel(page);
    sayOnce(label, `${label} : l’onglet n’a pas pu être lu — ${RELIRE} pour réessayer.`);
  }
  for (const url of options.errorUrls ?? []) {
    const label = tabPortalLabel({ url });
    sayOnce(
      label,
      options.forBuyer
        ? `${label}\u00a0: le portail affiche une page d’erreur pour l’une de ses communes — vérifiez les communes de la fiche, puis relancez la recherche.`
        : `${label}\u00a0: le portail affiche une page d’erreur — vérifiez la ville et le code postal du bien vendeur, puis relancez la recherche.`,
    );
  }
  for (const url of read.emptyUrls) {
    const label = tabPortalLabel({ url });
    sayOnce(label, `${label} : aucune annonce lue sur la page.`);
  }
  for (const link of options.opened ?? []) {
    sayOnce(link.label, `${link.label} : aucune page lue — ${RELIRE} pour réessayer.`);
  }
  const outOfScope = options.outOfScope ?? 0;
  if (outOfScope > 0) {
    notes.push(
      `${plural(outOfScope, 'onglet d’une autre recherche laissé', 'onglets d’une autre recherche laissés')} de côté.`,
    );
  }
  return notes;
}

// Le compte commun : « 24 concurrents proposés : 9 de Stream Estate, 15 lus sur les portails ·
// 3 biens vus deux fois, gardés une fois ». Sans Stream Estate (forfait atteint, dossier
// d'exemple), sans décompte par source.
export function searchHeadline(
  ranked: readonly Pick<RankedCandidate, 'portal'>[],
  duplicates: number,
  withStream = true,
): string | null {
  if (ranked.length === 0) return null;
  const fromStream = ranked.filter((entry) => entry.portal === STREAM_ESTATE_SOURCE).length;
  const fromPortals = ranked.length - fromStream;
  const total = plural(ranked.length, 'concurrent proposé', 'concurrents proposés');
  const parts = [
    withStream
      ? `${total} : ${fromStream} de Stream Estate, ${fromPortals} lu${fromPortals > 1 ? 's' : ''} sur les portails`
      : `${total}, lu${ranked.length > 1 ? 's' : ''} sur les portails`,
  ];
  if (duplicates > 0) {
    parts.push(
      `${plural(duplicates, 'bien vu deux fois, gardé', 'biens vus deux fois, gardés')} une fois`,
    );
  }
  return parts.join(' · ');
}
