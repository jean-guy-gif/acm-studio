import { beforeEach, describe, expect, it, vi } from 'vitest';

// Lot J (Jean-Guy, 07/12) — l'identifiant de commune appris pour le bien vendeur : dans l'adresse
// de l'onglet (M69), ou, pour Green Acres, sur sa page de commune ; toujours si les cartes
// confirment la commune, lue au serveur sur le bien vendeur.
const state = {
  upserts: [] as unknown[],
  criteria: { city: 'Vence', postalCode: '06140' } as { city: string; postalCode: string | null },
};

vi.mock('@/features/competitor-search/queries/load-search-criteria', () => ({
  loadSearchCriteria: async () => ({ ok: true, criteria: state.criteria, profileId: 'profil-1' }),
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
});
