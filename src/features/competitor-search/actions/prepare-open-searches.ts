'use server';

import {
  buildFilteredSearchUrls,
  openableSearchLinks,
  placeCityKey,
  PLACE_PORTALS,
  type FilteredSearchLink,
  type KnownPlaceIds,
  type PlacePortal,
} from '@/features/competitor-search/services/build-filtered-search-urls';
import { loadSearchCriteria } from '@/features/competitor-search/queries/load-search-criteria';
import {
  hasPostalCode,
  POSTAL_CODE_MISSING,
} from '@/features/competitor-search/services/portal-notes';
import { createClient } from '@/lib/supabase/server';
import { reportServerError } from '@/lib/app-errors/report-server-error';

// Lot H — `skipped` : les portails que la recherche n'ouvre pas encore (commune inconnue chez
// eux, M150), pour que l'écran le dise en une ligne.
export type PrepareOpenSearchesResult =
  | { ok: true; city: string; links: FilteredSearchLink[]; skipped: FilteredSearchLink[] }
  | { ok: false; error: string };

// MISSION 69 — « Ouvrir mes recherches » : les adresses déjà filtrées, depuis le bien vendeur et
// les identifiants de commune déjà appris (portal_place_ids, lecture pour tout conseiller
// connecté). Rien n'est ouvert ici : c'est l'extension qui ouvre les onglets. Mission 150 —
// seulement les portails qui s'ouvrent vraiment filtrés, SeLoger une première fois sans filtre
// (`openableSearchLinks`) ; lot J, Green Acres aussi, sur sa page de commune.
export async function prepareOpenSearches(projectId: string): Promise<PrepareOpenSearchesResult> {
  const loaded = await loadSearchCriteria(projectId);
  if (!loaded.ok) {
    return {
      ok: false,
      error:
        loaded.reason === 'no_city'
          ? 'Renseignez d’abord la ville du bien vendeur\u00a0: les recherches se basent sur sa localisation.'
          : 'Les recherches n’ont pas pu être préparées. Réessayez.',
    };
  }
  const { criteria } = loaded;
  // Lot H — sans code postal, les portails ne trouvent pas la commune : rien n'est ouvert.
  if (!hasPostalCode(criteria.postalCode)) {
    return { ok: false, error: POSTAL_CODE_MISSING };
  }

  const placeIds: KnownPlaceIds = {};
  const cityKey = placeCityKey(criteria.city, criteria.postalCode);
  if (cityKey != null) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('portal_place_ids')
      .select('portal, place_id')
      .eq('city_key', cityKey);
    if (error) {
      await reportServerError('prepareOpenSearches', error);
    }
    for (const row of data ?? []) {
      if ((PLACE_PORTALS as readonly string[]).includes(row.portal)) {
        placeIds[row.portal as PlacePortal] = row.place_id;
      }
    }
  }

  const all = buildFilteredSearchUrls(criteria, placeIds);
  const links = openableSearchLinks(all);
  return {
    ok: true,
    city: criteria.city,
    links,
    skipped: all.filter((link) => !links.includes(link)),
  };
}
