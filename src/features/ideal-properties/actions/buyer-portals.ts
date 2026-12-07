'use server';

import { z } from 'zod';

import { toBuyer } from '@/features/buyers/services/buyer-row';
import type { Buyer } from '@/features/buyers/types';
import {
  buildBuyerSearchUrls,
  openableSearchLinks,
  placeCityKey,
  PLACE_PORTALS,
  type FilteredSearchLink,
  type KnownPlaceIds,
  type PlacePortal,
} from '@/features/competitor-search/services/build-filtered-search-urls';
import { geoProviderFor } from '@/features/competitor-search/services/geo-provider';
import { learnablePlaceId } from '@/features/competitor-search/services/learn-place-id';
import { isUniqueCommuneName } from '@/features/competitor-search/services/unique-commune-name';
import { withoutDuplicateListings } from '@/features/competitor-search/services/duplicate-listings';
import { openingNotes } from '@/features/competitor-search/services/portal-notes';
import {
  STREAM_ESTATE_SOURCE,
  type CandidateSource,
  type CompetitorCandidate,
  type PortalSearchResult,
} from '@/features/competitor-search/types';
import { normalizePropertyType } from '@/features/competitor-search/utils/normalize-property-type';
import { isDemoAgency } from '@/features/demo/services/is-demo-agency';
import { mixIdOf, recordSearchMix } from '@/features/search-mix/record-search-mix';
import { idealSourceSplit } from '@/features/search-mix/ideal-source-split';
import { portalsReadOf } from '@/features/search-mix/portals-read';
import { IDEAL_CATEGORIES } from '@/features/ideal-properties/types';
import {
  categorizeIdeal,
  type IdealCategorization,
} from '@/features/ideal-properties/services/categorize-ideal';
import {
  IDEAL_CRITERIA_MESSAGES,
  idealSearchCriteria,
} from '@/features/ideal-properties/services/ideal-criteria';
import { reportServerError } from '@/lib/app-errors/report-server-error';
import { getProfile } from '@/lib/auth/get-profile';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Lot H2 (Jean-Guy, 04/12) — « Trouver les biens idéaux » avec le même bouton que les concurrents :
// Stream Estate et les portails lus par l'extension (SeLoger, Bien'ici ; Green Acres et Maisons et
// Appartements quand leur commune est connue), dans des onglets visibles (le robots.txt de SeLoger,
// M50, M69). Une recherche par commune de l'acquéreur, quatre au plus. Rien n'est écrit ici, sauf
// l'identifiant de commune appris, comme pour un dossier vendeur (M69).

const MAX_BUYER_PORTAL_COMMUNES = 4;

const GENERIC_ERROR = 'Les portails n’ont pas pu être préparés. Réessayez.';
// Une panne du service des communes n'est jamais lue comme une commune inconnue (M98, M103).
const GEO_DOWN =
  'Le service des communes ne répond pas\u00a0: les portails ne sont pas ouverts. Stream Estate cherche\u202f; réessayez dans un instant.';

async function activeBuyer(buyerId: string, agencyId: string): Promise<Buyer | null> {
  if (!/^[0-9a-f-]{36}$/i.test(buyerId)) return null;
  const { data } = await createServiceRoleClient()
    .from('buyers')
    .select('*')
    .eq('id', buyerId)
    .eq('agency_id', agencyId)
    .is('archived_at', null)
    .maybeSingle();
  return data ? toBuyer(data) : null;
}

// `nameUnique` (lot J) : aucune autre commune de France ne porte ce nom, d'après la réponse du
// référentiel déjà lue ici ; sinon, l'identifiant lu dans la page de commune de Green Acres ne
// s'apprend pas (`isUniqueCommuneName`).
type BuyerCommune = { city: string; postalCode: string; nameUnique: boolean };

// Les communes de la fiche telles que le référentiel les nomme, avec leur code postal (le premier
// de la commune) : les portails ne trouvent pas une commune sans lui (lot H, 04/12). Une commune
// introuvable, ou sans code postal, est dite et laissée à Stream Estate.
async function buyerCommunes(
  buyer: Buyer,
  agencyId: string,
): Promise<{ communes: BuyerCommune[]; notes: string[] }> {
  const geo = await geoProviderFor(agencyId);
  const communes: BuyerCommune[] = [];
  const notes: string[] = [];
  for (const city of buyer.cities.slice(0, MAX_BUYER_PORTAL_COMMUNES)) {
    const resolved = await geo.resolveCommune(city, null);
    if (!resolved.ok) {
      if (resolved.reason === 'unavailable') {
        notes.push(GEO_DOWN);
        break;
      }
      notes.push(`${city}\u00a0: commune non reconnue, les portails n’y sont pas ouverts.`);
      continue;
    }
    const known = await geo.fetchCommunes({ name: resolved.name });
    if (known == null) {
      notes.push(GEO_DOWN);
      break;
    }
    const postalCode =
      known?.find((commune) => commune.code === resolved.code)?.codesPostaux?.[0] ?? null;
    if (postalCode == null || !/^\d{5}$/.test(postalCode)) {
      notes.push(`${resolved.display} : sans code postal, les portails n’y sont pas ouverts.`);
      continue;
    }
    if (!communes.some((commune) => commune.city === resolved.name)) {
      communes.push({
        city: resolved.name,
        postalCode,
        nameUnique: isUniqueCommuneName(known, resolved.name, postalCode),
      });
    }
  }
  const beyond = buyer.cities.length - MAX_BUYER_PORTAL_COMMUNES;
  if (beyond > 0) {
    notes.push(
      `${beyond} commune${beyond > 1 ? 's' : ''} de plus : Stream Estate les cherche, les portails ne s’ouvrent que sur les ${MAX_BUYER_PORTAL_COMMUNES} premières.`,
    );
  }
  return { communes, notes };
}

export type PrepareBuyerPortalSearchesResult =
  | {
      ok: true;
      cities: string[];
      links: FilteredSearchLink[];
      skipped: FilteredSearchLink[];
      notes: string[];
    }
  | { ok: false; error: string };

export async function prepareBuyerPortalSearches(
  buyerId: string,
): Promise<PrepareBuyerPortalSearchesResult> {
  const profile = await getProfile();
  if (!profile || profile.removed_at) return { ok: false, error: GENERIC_ERROR };
  const buyer = await activeBuyer(buyerId, profile.agency_id);
  if (!buyer) return { ok: false, error: 'Cette fiche acquéreur n’existe plus.' };
  const deduced = idealSearchCriteria(buyer);
  if (!deduced.ok) return { ok: false, error: IDEAL_CRITERIA_MESSAGES[deduced.reason] };
  // L'agence de démonstration ne lit aucun portail (M114).
  if (await isDemoAgency(profile.agency_id)) {
    return { ok: true, cities: [], links: [], skipped: [], notes: [] };
  }

  const { communes, notes } = await buyerCommunes(buyer, profile.agency_id);
  const keys = communes
    .map((commune) => placeCityKey(commune.city, commune.postalCode))
    .filter((key): key is string => key != null);
  const placeRows = new Map<string, KnownPlaceIds>();
  if (keys.length > 0) {
    const { data, error } = await createServiceRoleClient()
      .from('portal_place_ids')
      .select('portal, city_key, place_id')
      .in('city_key', keys);
    if (error) await reportServerError('prepareBuyerPortalSearches', error);
    for (const row of data ?? []) {
      if (!(PLACE_PORTALS as readonly string[]).includes(row.portal)) continue;
      const ids = placeRows.get(row.city_key) ?? {};
      ids[row.portal as PlacePortal] = row.place_id;
      placeRows.set(row.city_key, ids);
    }
  }

  const kind = normalizePropertyType(deduced.criteria.propertyType);
  const wants = {
    kind: kind === 'apartment' || kind === 'house' ? kind : null,
    roomsMin: buyer.roomsMin,
    surfaceMin: buyer.surfaceMin,
    priceMax: deduced.settings.price?.max ?? null,
  } as const;
  const links: FilteredSearchLink[] = [];
  const skipped: FilteredSearchLink[] = [];
  for (const commune of communes) {
    const key = placeCityKey(commune.city, commune.postalCode);
    const all = buildBuyerSearchUrls(commune, wants, (key && placeRows.get(key)) || {});
    const openable = openableSearchLinks(all);
    const notOpened = all.filter((link) => !openable.includes(link));
    notes.push(...openingNotes(commune.city, openable, notOpened));
    links.push(...openable);
    skipped.push(...notOpened);
  }
  return { ok: true, cities: communes.map((commune) => commune.city), links, skipped, notes };
}

// Ce qui arrive du navigateur : des cartes lues, revalidées dans leur forme (M43) ; elles ne
// servent qu'à ranger, rien n'est écrit.
const candidateSchema = z
  .object({
    key: z.string().max(200).nullable(),
    url: z.url().max(2000),
    title: z.string().max(400).nullable(),
    price: z.number().nonnegative().max(1e9).nullable(),
    surfaceArea: z.number().nonnegative().max(1e5).nullable(),
    roomsCount: z.number().nonnegative().max(100).nullable(),
    propertyType: z.string().max(60).nullable(),
    pricePerSqm: z.number().nonnegative().max(1e7).nullable(),
    landArea: z.number().nonnegative().max(1e7).nullable(),
    city: z.string().max(120).nullable(),
    // Tronqué, jamais refusé : une carte n'a besoin que de ses premières photos.
    photoUrls: z
      .array(z.string().max(2000))
      .max(500)
      .transform((urls) => urls.slice(0, 20)),
    isNewBuild: z.boolean(),
  })
  .loose();
const portalsSchema = z
  .array(
    z.object({
      portal: z.enum(['seloger', 'bienici', 'green_acres', 'maisons_appartements']),
      label: z.string().max(60),
      // SeLoger rend jusqu'à 60 cartes par commune, et l'extension réunit les onglets d'un même
      // portail : quatre communes font 240 cartes. Au-delà de 300, les premières seulement.
      candidates: z
        .array(candidateSchema)
        .max(2000)
        .transform((cards) => cards.slice(0, 300)),
    }),
  )
  .max(16);
const streamSchema = z
  .array(candidateSchema)
  .max(2000)
  .transform((cards) => cards.slice(0, 300));

// Lot I — la mesure des sources d'un clic « Trouver sur le marché » : son identifiant et les liens
// des biens de Stream Estate que l'écran a rangés dans les catégories. Ces liens viennent du
// navigateur : le serveur ne les compte que parmi ceux envoyés, sans doublon ; il ne les reclasse
// pas (ils lui arrivent sans leurs champs). Les portails lus, il les compte lui-même.
const mixSchema = z.object({
  id: z.string().max(64),
  proposedStream: z.array(z.string().max(2000)).max(2000),
});
export type IdealPortalsMix = z.infer<typeof mixSchema>;

export type CategorizeIdealPortalsResult =
  | {
      ok: true;
      categorized: IdealCategorization;
      duplicates: number;
      seenOn: string;
    }
  | { ok: false; error: string };

// Les cartes lues sur les portails, rangées dans les catégories de la fiche (M118), après avoir
// retiré celles qui doublent un bien de Stream Estate ou une autre carte (`duplicate-listings.ts`).
export async function categorizeIdealPortals(
  buyerId: string,
  streamCandidates: CompetitorCandidate[],
  portals: Pick<PortalSearchResult, 'portal' | 'label' | 'candidates'>[],
  mix?: IdealPortalsMix | null,
): Promise<CategorizeIdealPortalsResult> {
  const parsedPortals = portalsSchema.safeParse(portals);
  const parsedStream = streamSchema.safeParse(streamCandidates);
  if (!parsedPortals.success || !parsedStream.success) {
    return { ok: false, error: 'Les annonces lues n’ont pas pu être rangées. Réessayez.' };
  }
  const profile = await getProfile();
  if (!profile || profile.removed_at) return { ok: false, error: GENERIC_ERROR };
  const buyer = await activeBuyer(buyerId, profile.agency_id);
  if (!buyer) return { ok: false, error: 'Cette fiche acquéreur n’existe plus.' };
  const deduced = idealSearchCriteria(buyer);
  if (!deduced.ok) return { ok: false, error: IDEAL_CRITERIA_MESSAGES[deduced.reason] };

  const entries: { portal: CandidateSource; candidate: CompetitorCandidate }[] = [
    ...(parsedStream.data as CompetitorCandidate[]).map((candidate) => ({
      portal: STREAM_ESTATE_SOURCE as CandidateSource,
      candidate,
    })),
    ...parsedPortals.data.flatMap((portal) =>
      (portal.candidates as CompetitorCandidate[]).map((candidate) => ({
        portal: portal.portal as CandidateSource,
        candidate,
      })),
    ),
  ];
  const { kept, duplicates, sourcesOf } = withoutDuplicateListings(entries);
  const streamAlsoOnPortals = kept
    .filter(
      (entry) =>
        entry.portal === STREAM_ESTATE_SOURCE &&
        [...(sourcesOf.get(entry.candidate) ?? [])].some(
          (source) => source !== STREAM_ESTATE_SOURCE,
        ),
    )
    .map((entry) => entry.candidate.url);
  const fromPortals = kept
    .filter((entry) => entry.portal !== STREAM_ESTATE_SOURCE)
    .map((entry) => entry.candidate);
  const categorized = categorizeIdeal(buyer, fromPortals, deduced.criteria);
  // Lot I — d'où viennent les biens proposés (rangés dans les catégories) : jamais la démonstration.
  const parsedMix = mix == null ? null : mixSchema.safeParse(mix);
  const mixId = parsedMix?.success ? mixIdOf(parsedMix.data.id) : null;
  if (parsedMix?.success && mixId && !(await isDemoAgency(profile.agency_id))) {
    await recordSearchMix({
      id: mixId,
      agencyId: profile.agency_id,
      kind: 'ideal',
      split: idealSourceSplit({
        sentStream: (parsedStream.data as CompetitorCandidate[]).map((candidate) => candidate.url),
        proposedStream: parsedMix.data.proposedStream,
        streamAlsoOnPortals,
        portalsProposed: IDEAL_CATEGORIES.reduce(
          (sum, category) => sum + categorized.byCategory[category].length,
          0,
        ),
      }),
      portalsRead: portalsReadOf(parsedPortals.data),
    });
  }
  return {
    ok: true,
    categorized,
    duplicates,
    // Le jour de la lecture : « affiché le », jamais « disponible » (M118).
    seenOn: new Date().toISOString().slice(0, 10),
  };
}

const readPageSchema = z.object({
  url: z.url().max(4000),
  cardCities: z.array(z.string().max(120).nullable()).max(200),
  // Lot J — l'identifiant écrit dans la page de commune de Green Acres ; sa forme est revalidée par
  // `learnablePlaceId`, qui ne le prend que pour un onglet de Green Acres.
  pagePlaceId: z.string().max(40).nullable().optional(),
});
const learnInputSchema = z.array(readPageSchema).max(20);

// M69 — l'identifiant de commune relevé dans l'adresse d'un onglet, gardé si les cartes
// confirment l'une des communes de l'acquéreur ; la commune vient de la fiche, au serveur.
export async function rememberBuyerPortalPlaces(
  buyerId: string,
  pages: z.infer<typeof learnInputSchema>,
): Promise<{ ok: boolean }> {
  const parsed = learnInputSchema.safeParse(pages);
  if (!parsed.success) return { ok: false };
  const profile = await getProfile();
  if (!profile || profile.removed_at) return { ok: false };
  const buyer = await activeBuyer(buyerId, profile.agency_id);
  if (!buyer) return { ok: false };
  const { communes } = await buyerCommunes(buyer, profile.agency_id);
  const candidates = parsed.data.flatMap((page) =>
    communes.flatMap((commune) => {
      const found = learnablePlaceId(page.url, page.cardCities, commune.city, page.pagePlaceId);
      const cityKey = placeCityKey(commune.city, commune.postalCode);
      return found == null || cityKey == null || (found.fromPage && !commune.nameUnique)
        ? []
        : [
            {
              portal: found.portal,
              city_key: cityKey,
              city_label: commune.city,
              place_id: found.placeId,
              source_url: page.url,
              learned_by: profile.id,
              updated_at: new Date().toISOString(),
            },
          ];
    }),
  );
  // Un identifiant par portail et par commune ; deux onglets en désaccord n'apprennent rien.
  const rows = candidates.filter(
    (row) =>
      !candidates.some(
        (other) =>
          other.portal === row.portal &&
          other.city_key === row.city_key &&
          other.place_id !== row.place_id,
      ) &&
      candidates.find((other) => other.portal === row.portal && other.city_key === row.city_key) ===
        row,
  );
  if (rows.length === 0) return { ok: true };
  const { error } = await createServiceRoleClient()
    .from('portal_place_ids')
    .upsert(rows, { onConflict: 'portal,city_key' });
  if (error) {
    await reportServerError('rememberBuyerPortalPlaces', error);
    return { ok: false };
  }
  return { ok: true };
}
