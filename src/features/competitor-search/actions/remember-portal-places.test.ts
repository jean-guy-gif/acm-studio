import { beforeEach, describe, expect, it, vi } from 'vitest';

// Lot J (Jean-Guy, 07/12) — l'identifiant de commune appris pour le bien vendeur : dans l'adresse
// de l'onglet (M69), ou, pour Green Acres, sur sa page de commune ; toujours si les cartes
// confirment la commune, lue au serveur sur le bien vendeur.
const state = {
  upserts: [] as unknown[],
  criteria: { city: 'Vence', postalCode: '06140' } as { city: string; postalCode: string | null },
  // Ce que le référentiel dit des communes qui portent ce nom ; null : il ne répond pas.
  communes: [{ nom: 'Vence', code: '06157' }] as { nom: string; code: string }[] | null,
  geoCalls: 0,
};

vi.mock('@/features/competitor-search/queries/load-search-criteria', () => ({
  loadSearchCriteria: async () => ({
    ok: true,
    criteria: state.criteria,
    profileId: 'profil-1',
    agencyId: 'agence-1',
  }),
}));
vi.mock('@/features/competitor-search/services/geo-provider', () => ({
  geoProviderFor: async () => ({
    fetchCommunes: async () => {
      state.geoCalls += 1;
      return state.communes;
    },
  }),
}));
vi.mock('@/lib/supabase/service-role', () => ({
  createServiceRoleClient: () => ({
    from: () => ({
      upsert: async (rows: unknown) => {
        state.upserts.push(rows);
        return { error: null };
      },
    }),
  }),
}));
vi.mock('@/lib/app-errors/report-server-error', () => ({ reportServerError: async () => {} }));

const { rememberPortalPlaces } =
  await import('@/features/competitor-search/actions/remember-portal-places');

const VENCE = 'https://www.green-acres.fr/immobilier/vence';

beforeEach(() => {
  state.upserts = [];
  state.criteria = { city: 'Vence', postalCode: '06140' };
  state.communes = [{ nom: 'Vence', code: '06157' }];
  state.geoCalls = 0;
});

describe('rememberPortalPlaces', () => {
  it('Green Acres appris sur sa page de commune, que ses cartes confirment', async () => {
    const result = await rememberPortalPlaces('dossier-1', [
      { url: VENCE, cardCities: ['Vence', 'Vence'], pagePlaceId: 'city_7098' },
    ]);
    expect(result).toEqual({ ok: true, learned: ['green_acres'] });
    expect(state.upserts).toEqual([
      [
        expect.objectContaining({
          portal: 'green_acres',
          city_key: 'vence|06',
          city_label: 'Vence',
          place_id: 'city_7098',
          source_url: VENCE,
          learned_by: 'profil-1',
        }),
      ],
    ]);
  });

  it('rien quand les cartes disent une autre commune, ou sans identifiant dans la page', async () => {
    expect(
      await rememberPortalPlaces('dossier-1', [
        { url: VENCE, cardCities: ['Nice', 'Nice'], pagePlaceId: 'city_7098' },
        { url: VENCE, cardCities: ['Vence'], pagePlaceId: null },
        { url: VENCE, cardCities: ['Vence'] },
      ]),
    ).toEqual({ ok: true, learned: [] });
    expect(state.upserts).toEqual([]);
  });

  it('sans code postal, rien n’est appris (homonymes)', async () => {
    state.criteria = { city: 'Vence', postalCode: null };
    expect(
      await rememberPortalPlaces('dossier-1', [
        { url: VENCE, cardCities: ['Vence'], pagePlaceId: 'city_7098' },
      ]),
    ).toEqual({ ok: true, learned: [] });
    expect(state.upserts).toEqual([]);
  });

  it('ce qui arrive du navigateur est revalidé : une forme inattendue est refusée', async () => {
    expect(
      await rememberPortalPlaces('dossier-1', [
        { url: VENCE, cardCities: ['Vence'], pagePlaceId: 'x'.repeat(200) },
      ]),
    ).toEqual({ ok: false });
    expect(state.upserts).toEqual([]);
  });

  // Le relecteur, 07/12 — la page de commune ne dit pas le département dans son adresse.
  it('une commune homonyme n’apprend rien par sa page de commune', async () => {
    state.criteria = { city: 'Gourdon', postalCode: '06620' };
    state.communes = [
      { nom: 'Gourdon', code: '06068' },
      { nom: 'Gourdon', code: '46127' },
    ];
    expect(
      await rememberPortalPlaces('dossier-1', [
        {
          url: 'https://www.green-acres.fr/immobilier/gourdon',
          cardCities: ['Gourdon', 'Gourdon'],
          pagePlaceId: 'city_9999',
        },
      ]),
    ).toEqual({ ok: true, learned: [] });
    expect(state.upserts).toEqual([]);
  });

  it('le référentiel muet n’est pas lu comme « aucun homonyme » : rien n’est appris', async () => {
    state.communes = null;
    expect(
      await rememberPortalPlaces('dossier-1', [
        { url: VENCE, cardCities: ['Vence'], pagePlaceId: 'city_7098' },
      ]),
    ).toEqual({ ok: true, learned: [] });
    expect(state.upserts).toEqual([]);
  });

  it('un identifiant lu dans l’adresse s’apprend comme avant, sans interroger le référentiel', async () => {
    state.criteria = { city: 'Gourdon', postalCode: '06620' };
    state.communes = [
      { nom: 'Gourdon', code: '06068' },
      { nom: 'Gourdon', code: '46127' },
    ];
    expect(
      await rememberPortalPlaces('dossier-1', [
        {
          url: 'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-city_9999',
          cardCities: ['Gourdon'],
          pagePlaceId: 'city_9999',
        },
      ]),
    ).toEqual({ ok: true, learned: ['green_acres'] });
    expect(state.geoCalls).toBe(0);
  });
});
