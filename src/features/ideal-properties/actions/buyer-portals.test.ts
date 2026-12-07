import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildBuyerSearchUrls } from '@/features/competitor-search/services/build-filtered-search-urls';
import { inSearchScope } from '@/features/competitor-search/services/portal-notes';
import type { CompetitorCandidate } from '@/features/competitor-search/types';
import { fakeSupabase, type FakeCall } from '@/test-fixtures/fake-supabase';

// Lot H2 (Jean-Guy, 04/12) — « Trouver les biens idéaux » avec le même bouton que les concurrents :
// les recherches des portails pour les communes de l'acquéreur (minimums, budget plafond), les
// cartes lues rangées dans les catégories de la fiche, sans celles qui doublent Stream Estate.
const state = vi.hoisted(() => ({
  profile: null as null | { id: string; agency_id: string; removed_at: string | null },
  demo: false,
  buyer: null as Record<string, unknown> | null,
  placeRows: [] as { portal: string; city_key: string; place_id: string }[],
  upserts: [] as unknown[],
  // Lot J — le référentiel rend une seconde commune du même nom, dans un autre département.
  homonyms: false,
  rpcs: [] as unknown[][],
}));
vi.mock('@/lib/auth/get-profile', () => ({ getProfile: async () => state.profile }));
vi.mock('@/features/demo/services/is-demo-agency', () => ({
  isDemoAgency: async () => state.demo,
}));
vi.mock('@/lib/app-errors/report-server-error', () => ({ reportServerError: async () => {} }));
const POSTAL: Record<string, { code: string; postal: string }> = {
  Antibes: { code: '06004', postal: '06600' },
  'Saint-Laurent-du-Var': { code: '06123', postal: '06700' },
  Vence: { code: '06157', postal: '06140' },
  Nice: { code: '06088', postal: '06000' },
  Cagnes: { code: '06027', postal: '06800' },
};
vi.mock('@/features/competitor-search/services/geo-provider', () => ({
  geoProviderFor: async () => ({
    resolveCommune: async (city: string) => {
      if (city === 'Panne') return { ok: false, reason: 'unavailable' };
      const name = city === 'saint laurent du var' ? 'Saint-Laurent-du-Var' : city;
      const known = POSTAL[name];
      return known
        ? {
            ok: true,
            code: known.code,
            name,
            display: name,
            centre: null,
            departement: '06',
            arrondissement: null,
          }
        : { ok: false, reason: 'not_found' };
    },
    fetchCommunes: async ({ name }: { name: string }) =>
      POSTAL[name]
        ? [
            { nom: name, code: POSTAL[name].code, codesPostaux: [POSTAL[name].postal] },
            ...(state.homonyms ? [{ nom: name, code: '46127', codesPostaux: ['46300'] }] : []),
          ]
        : [],
  }),
}));
vi.mock('@/lib/supabase/service-role', () => ({
  createServiceRoleClient: () =>
    fakeSupabase((calls: FakeCall[]) => {
      const rpc = calls.find((call) => call.method === 'rpc');
      if (rpc) {
        state.rpcs.push(rpc.args);
        return {};
      }
      const table = [...calls].reverse().find((call) => call.method === 'from')?.args[0];
      if (table === 'portal_place_ids') {
        const upsert = calls.find((call) => call.method === 'upsert');
        if (upsert) state.upserts.push(upsert.args[0]);
        return { data: state.placeRows };
      }
      return { data: state.buyer };
    }).client,
}));

const { prepareBuyerPortalSearches, categorizeIdealPortals, rememberBuyerPortalPlaces } =
  await import('@/features/ideal-properties/actions/buyer-portals');

const BUYER = '11111111-1111-4111-8111-111111111111';
const rossi = {
  id: BUYER,
  agency_id: 'agency-a',
  advisor_id: 'advisor-1',
  created_at: 'x',
  updated_at: 'x',
  archived_at: null,
  name: 'M. et Mme Rossi',
  phone: null,
  email: null,
  purpose: null,
  timeline: null,
  notes: null,
  property_types: ['apartment'],
  cities: ['Antibes', 'saint laurent du var'],
  budget_ideal: null,
  budget_max: 400_000,
  rooms_min: 3,
  bedrooms_min: null,
  surface_min: 65,
  outdoor: null,
  parking: null,
  pool: null,
  floor_min: null,
  elevator: null,
  energy_rating_max: null,
  works_accepted: null,
  must_have: ['cities'],
  deal_breakers: null,
  status: 'searching',
  status_changed_at: 'x',
  demo: false,
};

beforeEach(() => {
  state.profile = { id: 'advisor-1', agency_id: 'agency-a', removed_at: null };
  state.demo = false;
  state.buyer = rossi;
  state.placeRows = [];
  state.upserts = [];
  state.homonyms = false;
  state.rpcs = [];
});

describe('les adresses des portails pour un acquéreur', () => {
  it('SeLoger connu : pièces et surface en minimum, budget plafond ; Bien’ici sans pièces', () => {
    const links = buildBuyerSearchUrls(
      { city: 'Saint-Laurent-du-Var', postalCode: '06700' },
      { kind: 'apartment', roomsMin: 3, surfaceMin: 65.5, priceMax: 420_000 },
      { seloger: 'AD08FR13158' },
    );
    const seloger = new URL(links.find((link) => link.portal === 'seloger')!.url);
    expect(seloger.searchParams.get('locations')).toBe('AD08FR13158');
    expect(seloger.searchParams.get('numberOfRoomsMin')).toBe('3');
    expect(seloger.searchParams.has('numberOfRoomsMax')).toBe(false);
    expect(seloger.searchParams.get('priceMax')).toBe('420000');
    expect(seloger.searchParams.has('priceMin')).toBe(false);
    expect(seloger.searchParams.get('spaceMin')).toBe('65');
    expect(seloger.searchParams.has('spaceMax')).toBe(false);
    expect(links.find((link) => link.portal === 'bienici')!.url).toBe(
      'https://www.bienici.com/recherche/achat/saint-laurent-du-var-06700/appartement?prix-max=420000&surface-min=65',
    );
    // Commune inconnue de Green Acres et de Maisons et Appartements : à apprendre.
    expect(
      links
        .filter((link) => link.needsPlace)
        .map((link) => link.portal)
        .sort(),
    ).toEqual(['green_acres', 'maisons_appartements']);
  });

  it('Green Acres et Maisons et Appartements connus : minimums, jamais des pièces exactes', () => {
    const links = buildBuyerSearchUrls(
      { city: 'Antibes', postalCode: '06600' },
      { kind: 'house', roomsMin: 5, surfaceMin: 150, priceMax: 1_200_000 },
      { green_acres: 'city_7123', maisons_appartements: '2196' },
    );
    const ga = links.find((link) => link.portal === 'green_acres')!.url;
    expect(ga).toContain('city_id-city_7123');
    expect(ga).toContain('hab_house-on');
    expect(ga).toContain('mn_rooms-5');
    expect(ga).not.toContain('mx_rooms');
    const ma = new URL(links.find((link) => link.portal === 'maisons_appartements')!.url);
    expect(ma.searchParams.get('villes')).toBe('2196');
    expect(ma.searchParams.get('bdgMax')).toBe('1200000');
    expect(ma.searchParams.has('nb_piece')).toBe(false);
  });

  it('les onglets de ses communes seulement, quelle que soit la commune de l’onglet', () => {
    const scope = {
      cities: ['Antibes', 'Saint-Laurent-du-Var'],
      links: [
        {
          portal: 'bienici' as const,
          label: 'Bien’ici',
          url: 'https://www.bienici.com/recherche/achat/antibes-06600/appartement',
          needsPlace: false,
        },
        {
          portal: 'bienici' as const,
          label: 'Bien’ici',
          url: 'https://www.bienici.com/recherche/achat/saint-laurent-du-var-06700/appartement',
          needsPlace: false,
        },
      ],
      skipped: [],
    };
    expect(
      inSearchScope(
        'https://www.bienici.com/recherche/achat/antibes-06600/appartement?page=1',
        scope,
      ),
    ).toBe(true);
    expect(
      inSearchScope(
        'https://www.bienici.com/recherche/achat/saint-laurent-du-var-06700/appartement',
        scope,
      ),
    ).toBe(true);
    expect(
      inSearchScope('https://www.bienici.com/recherche/achat/nice-06000/appartement', scope),
    ).toBe(false);
  });
});

describe('prepareBuyerPortalSearches', () => {
  it('une recherche par commune, la commune telle que le référentiel la nomme, avec son code postal', async () => {
    const result = await prepareBuyerPortalSearches(BUYER);
    if (!result.ok) throw new Error(result.error);
    expect(result.cities).toEqual(['Antibes', 'Saint-Laurent-du-Var']);
    expect(result.links.map((link) => link.portal)).toEqual([
      'seloger',
      'bienici',
      'green_acres',
      'seloger',
      'bienici',
      'green_acres',
    ]);
    expect(result.links[1]!.url).toContain('/antibes-06600/appartement');
    expect(result.links[0]!.url).toContain('immo-antibes-06');
    expect(result.notes).toContain(
      'SeLoger : première fois à Antibes, sans filtre — ACM retiendra la commune pour la prochaine fois.',
    );
    // Lot J — Green Acres s'ouvre aussi une fois sur sa page de commune, que la lecture apprend.
    expect(result.links[2]!.url).toBe('https://www.green-acres.fr/immobilier/antibes');
    expect(result.notes).toContain(
      'Green Acres : première fois à Antibes, sans filtre — ACM retiendra la commune pour la prochaine fois.',
    );
  });

  it('le service des communes en panne : dit comme une panne, jamais « commune non reconnue »', async () => {
    state.buyer = { ...rossi, cities: ['Panne'] };
    const result = await prepareBuyerPortalSearches(BUYER);
    if (!result.ok) throw new Error(result.error);
    expect(result.links).toEqual([]);
    expect(result.notes).toEqual([
      'Le service des communes ne répond pas\u00a0: les portails ne sont pas ouverts. Stream Estate cherche\u202f; réessayez dans un instant.',
    ]);
  });

  it('au-delà de quatre communes, une commune inconnue : dites, laissées à Stream Estate', async () => {
    state.buyer = {
      ...rossi,
      cities: ['Antibes', 'Nice', 'Vence', 'Atlantis', 'Cagnes'],
    };
    const result = await prepareBuyerPortalSearches(BUYER);
    if (!result.ok) throw new Error(result.error);
    expect(result.cities).toEqual(['Antibes', 'Nice', 'Vence']);
    expect(result.notes).toContain(
      'Atlantis : commune non reconnue, les portails n’y sont pas ouverts.',
    );
    expect(result.notes).toContain(
      '1 commune de plus : Stream Estate les cherche, les portails ne s’ouvrent que sur les 4 premières.',
    );
  });

  it('en démonstration, aucun portail ; sans profil ou fiche introuvable, refusé', async () => {
    state.demo = true;
    expect(await prepareBuyerPortalSearches(BUYER)).toEqual({
      ok: true,
      cities: [],
      links: [],
      skipped: [],
      notes: [],
    });
    state.demo = false;
    state.buyer = null;
    expect((await prepareBuyerPortalSearches(BUYER)).ok).toBe(false);
  });
});

const card = (over: Partial<CompetitorCandidate>): CompetitorCandidate => ({
  key: null,
  url: 'https://www.seloger.com/annonces/achat/appartement/antibes-06/26AAAAAAAAAA',
  title: null,
  price: 390_000,
  surfaceArea: 70,
  roomsCount: 3,
  propertyType: 'apartment',
  pricePerSqm: null,
  landArea: null,
  city: 'Antibes',
  photoUrls: [],
  isNewBuild: false,
  ...over,
});

describe('categorizeIdealPortals', () => {
  it('une carte qui double un bien de Stream Estate est écartée ; les autres sont rangées', async () => {
    const twin = card({});
    const other = card({
      url: 'https://www.bienici.com/annonce/vente/antibes/appartement/3pieces/apimo-1',
      price: 375_000,
      surfaceArea: 68,
    });
    const stream = card({
      url: 'https://www.bienici.com/annonce/vente/antibes/appartement/3pieces/apimo-9',
      streamEstate: {
        propertyId: 'se-1',
        originSite: 'Bien’ici',
        onlineSince: null,
        lastSeenAt: null,
        priceDrops: [],
        inseeCode: '06004',
      },
    });
    const result = await categorizeIdealPortals(
      BUYER,
      [stream],
      [
        { portal: 'seloger', label: 'SeLoger', candidates: [twin] },
        { portal: 'bienici', label: 'Bien’ici', candidates: [other] },
      ],
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.duplicates).toBe(1);
    const urls = Object.values(result.categorized.byCategory).flatMap((entries) =>
      entries.map((entry) => entry.candidate.url),
    );
    expect(urls).toEqual([other.url]);
  });

  it('quatre communes de SeLoger (240 cartes) : rangées, jamais refusées en bloc', async () => {
    const many = Array.from({ length: 240 }, (_, index) =>
      card({
        url: `https://www.seloger.com/annonces/achat/appartement/antibes-06/26B${String(index).padStart(9, '0')}`,
        price: 300_000 + index * 100,
        photoUrls: Array.from(
          { length: 60 },
          (__, photo) => `https://img.example/${index}/${photo}.jpg`,
        ),
      }),
    );
    const result = await categorizeIdealPortals(
      BUYER,
      [],
      [{ portal: 'seloger', label: 'SeLoger', candidates: many }],
    );
    expect(result.ok).toBe(true);
  });

  // Lot I — la mesure des sources du clic : les liens « proposés » ne comptent que parmi ceux
  // envoyés, les portails lus comptés par le serveur ; jamais la démonstration.
  it('la mesure des sources : comptée au serveur, rien de plus vers l’écran', async () => {
    const MIX = '7a6b5c4d-3e2f-4a1b-8c9d-0e1f2a3b4c5d';
    const twin = card({});
    const other = card({
      url: 'https://www.bienici.com/annonce/vente/antibes/appartement/3pieces/apimo-1',
      price: 375_000,
      surfaceArea: 68,
    });
    const se = (url: string, propertyId: string, over: Partial<CompetitorCandidate> = {}) =>
      card({
        url,
        ...over,
        streamEstate: {
          propertyId,
          originSite: 'Bien’ici',
          onlineSince: null,
          lastSeenAt: null,
          priceDrops: [],
          inseeCode: '06004',
        },
      });
    const onPortals = se(
      'https://www.bienici.com/annonce/vente/antibes/appartement/3pieces/apimo-9',
      'se-1',
    );
    const alone = se(
      'https://www.bienici.com/annonce/vente/antibes/appartement/3pieces/apimo-8',
      'se-2',
      {
        price: 352_000,
        surfaceArea: 90,
      },
    );
    const portals = [
      { portal: 'seloger' as const, label: 'SeLoger', candidates: [twin] },
      { portal: 'bienici' as const, label: 'Bien’ici', candidates: [other] },
    ];
    const result = await categorizeIdealPortals(BUYER, [onPortals, alone], portals, {
      id: MIX,
      proposedStream: [onPortals.url, alone.url, alone.url, 'https://www.bienici.com/forge'],
    });
    if (!result.ok) throw new Error(result.error);
    expect(Object.keys(result).sort()).toEqual(['categorized', 'duplicates', 'ok', 'seenOn']);
    expect(state.rpcs).toHaveLength(1);
    const [name, args] = state.rpcs[0] as [string, Record<string, unknown>];
    expect(name).toBe('record_search_mix');
    expect(args).toMatchObject({
      p_id: MIX,
      p_agency_id: 'agency-a',
      p_kind: 'ideal',
      p_stream_only: 1,
      p_portals_only: 1,
      p_both: 1,
      p_portals_read: 2,
    });

    state.demo = true;
    await categorizeIdealPortals(BUYER, [onPortals], portals, { id: MIX, proposedStream: [] });
    state.demo = false;
    await categorizeIdealPortals(BUYER, [onPortals], portals, { id: 'x', proposedStream: [] });
    await categorizeIdealPortals(BUYER, [onPortals], portals);
    expect(state.rpcs).toHaveLength(1);
  });

  it('ce qui arrive du navigateur est revalidé : une forme inattendue est refusée', async () => {
    const result = await categorizeIdealPortals(
      BUYER,
      [],
      [{ portal: 'leboncoin' as never, label: 'x', candidates: [] }],
    );
    expect(result.ok).toBe(false);
  });
});

describe('rememberBuyerPortalPlaces', () => {
  it('l’identifiant de SeLoger appris pour la commune que ses cartes confirment', async () => {
    await rememberBuyerPortalPlaces(BUYER, [
      {
        url: 'https://www.seloger.com/recherche/achat/appartement/provence-alpes-cote-d-azur/saint-laurent-du-var-06700/ad08fr13158',
        cardCities: ['Saint-Laurent-du-Var', 'Saint-Laurent-du-Var', 'Nice'],
      },
    ]);
    expect(state.upserts).toEqual([
      [
        expect.objectContaining({
          portal: 'seloger',
          city_key: 'saint-laurent-du-var|06',
          place_id: 'AD08FR13158',
        }),
      ],
    ]);
  });

  it('Green Acres appris sur sa page de commune, que ses cartes confirment (lot J)', async () => {
    await rememberBuyerPortalPlaces(BUYER, [
      {
        url: 'https://www.green-acres.fr/immobilier/antibes',
        cardCities: ['Antibes', 'Antibes', 'Juan-les-Pins'],
        pagePlaceId: 'gr_7365',
      },
    ]);
    expect(state.upserts).toEqual([
      [
        expect.objectContaining({
          portal: 'green_acres',
          city_key: 'antibes|06',
          place_id: 'gr_7365',
        }),
      ],
    ]);
  });

  it('un identifiant de page à la forme inattendue est refusé, rien n’est appris', async () => {
    const result = await rememberBuyerPortalPlaces(BUYER, [
      {
        url: 'https://www.green-acres.fr/immobilier/antibes',
        cardCities: ['Antibes'],
        pagePlaceId: 'x'.repeat(200),
      },
    ]);
    expect(result.ok).toBe(false);
    expect(state.upserts).toEqual([]);
  });

  it('une commune homonyme n’apprend rien par sa page de commune (relecteur, 07/12)', async () => {
    state.homonyms = true;
    await rememberBuyerPortalPlaces(BUYER, [
      {
        url: 'https://www.green-acres.fr/immobilier/antibes',
        cardCities: ['Antibes', 'Antibes'],
        pagePlaceId: 'gr_7365',
      },
    ]);
    expect(state.upserts).toEqual([]);
  });
});
