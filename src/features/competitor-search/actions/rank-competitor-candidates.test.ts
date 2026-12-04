import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CompetitorCandidate, PortalSearchResult } from '@/features/competitor-search/types';
import { fakeSupabase, type FakeCall } from '@/test-fixtures/fake-supabase';

// Lot I (Jean-Guy, 04/12) — le classement d'un clic « Chercher les concurrents » écrit d'où viennent
// les biens proposés : comptés au serveur, jamais renvoyés à l'écran ; ni le dossier d'exemple, ni
// la démonstration, ni un classement sans identifiant de clic n'écrivent rien.
const state = vi.hoisted(() => ({
  example: false,
  demo: false,
  rpcs: [] as unknown[][],
}));
vi.mock('@/lib/auth/get-profile', () => ({
  getProfile: async () => ({ id: 'advisor-1', agency_id: 'agency-a', removed_at: null }),
}));
vi.mock('@/features/demo/services/is-demo-agency', () => ({
  isDemoAgency: async () => state.demo,
}));
vi.mock('@/lib/app-errors/report-server-error', () => ({ reportServerError: async () => {} }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () =>
    fakeSupabase((calls: FakeCall[]) => {
      const table = [...calls].reverse().find((call) => call.method === 'from')?.args[0];
      return table === 'projects'
        ? { data: { id: 'project-1', search_settings: null, is_example: state.example } }
        : { data: [] };
    }).client,
}));
vi.mock('@/lib/supabase/service-role', () => ({
  createServiceRoleClient: () =>
    fakeSupabase((calls: FakeCall[]) => {
      const rpc = [...calls].reverse().find((call) => call.method === 'rpc');
      if (rpc) state.rpcs.push(rpc.args);
      return {};
    }).client,
}));
vi.mock('@/features/subject-property/queries/get-subject-property', () => ({
  getSubjectProperty: async () => ({
    city: 'Antibes',
    postal_code: '06600',
    property_type: 'Appartement',
    district: null,
    surface_area: 70,
    rooms_count: 3,
    advisor_price_min: null,
    advisor_price_max: null,
    energy_rating: null,
    land_area: null,
    address: null,
  }),
}));
vi.mock('@/features/competitor-search/services/geo-provider', () => ({
  geoProviderFor: async () => ({
    resolveCommune: async () => ({ ok: false, reason: 'not_found' }),
    geocodeSubject: async () => ({ ok: false }),
  }),
}));

const { rankCompetitorCandidates } =
  await import('@/features/competitor-search/actions/rank-competitor-candidates');

const MIX = '5f1c2b3a-4d5e-4f60-8a7b-9c0d1e2f3a4b';

const card = (url: string, price: number): CompetitorCandidate => ({
  key: null,
  url,
  title: null,
  price,
  surfaceArea: 70,
  roomsCount: 3,
  propertyType: 'apartment',
  pricePerSqm: null,
  landArea: null,
  city: 'Antibes',
  photoUrls: [],
  isNewBuild: false,
});
const portals: PortalSearchResult[] = [
  {
    portal: 'seloger',
    label: 'SeLoger',
    searchUrl: '',
    status: 'ok',
    message: null,
    candidates: [
      card('https://www.seloger.com/annonces/achat/appartement/antibes-06/1.htm', 400_000),
      card('https://www.seloger.com/annonces/achat/appartement/antibes-06/2.htm', 410_000),
    ],
  },
  {
    portal: 'bienici',
    label: 'Bien’ici',
    searchUrl: '',
    status: 'ok',
    message: null,
    candidates: [card('https://www.bienici.com/annonce/vente/antibes/3', 420_000)],
  },
];

beforeEach(() => {
  state.example = false;
  state.demo = false;
  state.rpcs = [];
});

describe('rankCompetitorCandidates — la mesure des sources (lot I)', () => {
  it('écrit les comptes du clic, les portails lus comptés par le serveur ; rien vers l’écran', async () => {
    const result = await rankCompetitorCandidates('project-1', portals, MIX);
    if (!result.ok) throw new Error(result.error);
    expect(result.ranked.length).toBeGreaterThan(0);
    expect('sourceSplit' in result).toBe(false);
    expect(state.rpcs).toHaveLength(1);
    const [name, args] = state.rpcs[0] as [string, Record<string, unknown>];
    expect(name).toBe('record_search_mix');
    expect(args).toMatchObject({
      p_id: MIX,
      p_agency_id: 'agency-a',
      p_kind: 'competitors',
      p_stream_only: 0,
      p_portals_only: result.ranked.length,
      p_both: 0,
      p_portals_read: 2,
    });
    expect(args.p_billed).toBeUndefined();
  });

  it('sans identifiant de clic, ou un identifiant qui n’est pas un uuid : rien n’est écrit', async () => {
    await rankCompetitorCandidates('project-1', portals);
    await rankCompetitorCandidates('project-1', portals, 'clic-1');
    expect(state.rpcs).toHaveLength(0);
  });

  it('ni le dossier d’exemple, ni la démonstration', async () => {
    state.example = true;
    await rankCompetitorCandidates('project-1', portals, MIX);
    state.example = false;
    state.demo = true;
    await rankCompetitorCandidates('project-1', portals, MIX);
    expect(state.rpcs).toHaveLength(0);
  });
});
