import { slugifyCity } from '@/features/competitor-search/services/build-portal-search-urls';
import type { PlacePortal } from '@/features/competitor-search/services/build-filtered-search-urls';
import { detectSearchPortal } from '@/features/competitor-search/services/extract-search-results';

// MISSION 69 — les identifiants de lieu sont APPRIS, jamais devinés. Quand le conseiller lit une
// recherche SeLoger, M&A ou Green Acres, on relève dans l'adresse de l'onglet l'identifiant de la
// commune — à deux conditions :
//   1. l'adresse en porte UN SEUL (une recherche sur deux communes n'apprend rien) ;
//   2. les CARTES lues confirment la commune : celle du bien est la commune la plus fréquente sur
//      la page. Green Acres ajoute des suggestions d'autres communes après ses vrais résultats
//      (mesuré le 05/10 : 13 cartes Nice sur 24) ; une recherche réglée sur une autre commune que
//      celle du bien ne montre pas la commune du bien en tête, et n'apprend rien.

// `fromPage` (lot J) : l'identifiant vient de la page de commune de Green Acres, pas de l'adresse ;
// il ne s'apprend alors que pour un nom de commune sans homonyme (`isUniqueCommuneName`).
export type PlaceIdInUrl = { portal: PlacePortal; placeId: string; fromPage?: true };

const SELOGER_LOCATION = /^[A-Z0-9]{4,20}$/;
// Mission 150 (mesuré le 10/11) — la page de commune de SeLoger redirige vers sa nouvelle adresse,
// l'identifiant dans le CHEMIN : `/recherche/achat/immobilier/<région>/vence-06140/ad08fr2109`.
// Écrit en majuscules, c'est celui que lit `?locations=` (AD08FR2109 : la recherche filtrée marche).
const SELOGER_PATH_LOCATION = /^\/recherche\/(?:[^/]+\/)+(ad\d{2}fr\d{1,10})\/?$/i;
const MAISONS_VILLE = /^\d{1,10}$/;
// city_id-gr_3668 (Nice), city_id-city_7123 (Antibes) : deux formes relevées, gardées telles quelles.
const GREEN_ACRES_CITY = /(?:^|-)city_id-([a-z]{1,10}_\d{1,10})(?=-|$)/g;

export function placeIdFromSearchUrl(rawUrl: string): PlaceIdInUrl | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const portal = detectSearchPortal(url.hostname);
  if (portal === 'seloger') {
    const locations = url.searchParams.getAll('locations');
    if (locations.length === 0) {
      const inPath = SELOGER_PATH_LOCATION.exec(url.pathname)?.[1]?.toUpperCase();
      return inPath && SELOGER_LOCATION.test(inPath) ? { portal, placeId: inPath } : null;
    }
    if (locations.length !== 1 || !SELOGER_LOCATION.test(locations[0])) return null;
    return { portal, placeId: locations[0] };
  }
  if (portal === 'maisons_appartements') {
    const villes = url.searchParams.getAll('villes');
    if (villes.length !== 1 || !MAISONS_VILLE.test(villes[0])) return null;
    return { portal, placeId: villes[0] };
  }
  if (portal === 'green_acres') {
    const query = url.searchParams.get('searchQuery') ?? '';
    const found = [...query.matchAll(GREEN_ACRES_CITY)].map((match) => match[1]);
    if (found.length !== 1) return null;
    return { portal, placeId: found[0] };
  }
  return null;
}

// « St Laurent Du Var » et « Saint-Laurent-du-Var » sont la même commune.
function cityToken(city: string): string {
  return slugifyCity(city).replace(/(^|-)st(e?)(?=-)/g, '$1saint$2');
}

// La commune du bien est-elle LA commune la plus fréquente des cartes (à égalité : non) ?
export function cardsConfirmCity(cardCities: (string | null)[], city: string): boolean {
  const target = cityToken(city);
  if (target === '') return false;
  const counts = new Map<string, number>();
  for (const value of cardCities) {
    if (value == null || value.trim() === '') continue;
    const token = cityToken(value);
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const mine = counts.get(target) ?? 0;
  if (mine === 0) return false;
  for (const [token, count] of counts) {
    if (token !== target && count >= mine) return false;
  }
  return true;
}

// Lot J (Jean-Guy, 07/12) — la page de commune de Green Acres (`/immobilier/vence`), qu'ACM ouvre la
// première fois, ne porte pas l'identifiant dans son adresse, mais dans un champ caché unique du
// formulaire de recherche, `<input id="city_id" value="city_7098">` (mesuré le 07/12 sur cinq pages,
// `missions/MESURE-communes-green-acres-ma.md`). Exception à M48 (« tout se lit dans le bloc de
// l'annonce ») : un champ unique et structuré, pas le bloc d'une annonce ; deux valeurs différentes
// ne décident rien.
const INPUT_TAG = /<input\b[^>]*>/gi;
const CITY_ID_ATTRIBUTE = /\bid\s*=\s*["']city_id["']/i;
const VALUE_ATTRIBUTE = /\bvalue\s*=\s*["']([^"']*)["']/i;
const GREEN_ACRES_PLACE = /^[a-z]{1,10}_\d{1,10}$/;

export function greenAcresPagePlaceId(html: string): string | null {
  const values = new Set<string>();
  for (const [tag] of html.matchAll(INPUT_TAG)) {
    if (!CITY_ID_ATTRIBUTE.test(tag)) continue;
    const value = VALUE_ATTRIBUTE.exec(tag)?.[1]?.trim();
    if (value) values.add(value);
  }
  if (values.size !== 1) return null;
  const [value] = values;
  return value != null && GREEN_ACRES_PLACE.test(value) ? value : null;
}

// L'identifiant lu dans la page vient du navigateur : il n'est pris que pour un onglet de Green
// Acres, et seulement s'il a la forme d'un identifiant de Green Acres.
function placeIdFromPage(
  rawUrl: string,
  pagePlaceId: string | null | undefined,
): PlaceIdInUrl | null {
  if (pagePlaceId == null || !GREEN_ACRES_PLACE.test(pagePlaceId)) return null;
  try {
    return detectSearchPortal(new URL(rawUrl).hostname) === 'green_acres'
      ? { portal: 'green_acres', placeId: pagePlaceId, fromPage: true }
      : null;
  } catch {
    return null;
  }
}

export function learnablePlaceId(
  rawUrl: string,
  cardCities: (string | null)[],
  city: string,
  // Lot J — l'identifiant écrit dans la page (Green Acres), quand l'adresse n'en porte pas.
  pagePlaceId?: string | null,
): PlaceIdInUrl | null {
  const found = placeIdFromSearchUrl(rawUrl) ?? placeIdFromPage(rawUrl, pagePlaceId);
  if (found == null) return null;
  return cardsConfirmCity(cardCities, city) ? found : null;
}
