import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase, type FakeCall } from '@/test-fixtures/fake-supabase';

// Lot I (Jean-Guy, 04/12) — la mesure des sources : l'écriture, son identifiant, son coût calculé
// au serveur, et une écriture en échec qui va au journal sans jamais retenir la recherche.
const state = vi.hoisted(() => ({
  rpcs: [] as unknown[][],
  fail: null as null | 'error' | 'throw',
  reported: [] as string[],
}));
vi.mock('@/lib/app-errors/report-server-error', () => ({
  reportServerError: async (where: string) => {
    state.reported.push(where);
  },
}));
vi.mock('@/lib/supabase/service-role', () => ({
  createServiceRoleClient: () => {
    if (state.fail === 'throw') throw new Error('base injoignable');
    return fakeSupabase((calls: FakeCall[]) => {
      const rpc = calls.find((call) => call.method === 'rpc');
      if (rpc) state.rpcs.push(rpc.args);
      return state.fail === 'error' ? { error: { message: 'refus' } } : {};
    }).client;
  },
}));

const { mixIdOf, recordSearchMix } = await import('@/features/search-mix/record-search-mix');
const { portalsReadOf } = await import('@/features/search-mix/portals-read');

const ID = '0b7e5a3c-1d2f-4a6b-9c8d-7e6f5a4b3c2d';

beforeEach(() => {
  state.rpcs = [];
  state.fail = null;
  state.reported = [];
});

describe('mixIdOf', () => {
  it('un uuid seulement, en minuscules', () => {
    expect(mixIdOf(ID.toUpperCase())).toBe(ID);
    expect(mixIdOf('pas-un-uuid')).toBeNull();
    expect(mixIdOf(`${ID}' or 1=1`)).toBeNull();
    expect(mixIdOf(42)).toBeNull();
    expect(mixIdOf(null)).toBeNull();
  });
});

describe('recordSearchMix', () => {
  it('le coût vient du serveur : les annonces facturées × un centime', async () => {
    await recordSearchMix({
      id: ID,
      agencyId: 'agency-a',
      kind: 'competitors',
      billed: 60,
      streamVersion: 'v1',
    });
    expect(state.rpcs).toHaveLength(1);
    const [name, args] = state.rpcs[0] as [string, Record<string, unknown>];
    expect(name).toBe('record_search_mix');
    expect(args).toMatchObject({
      p_id: ID,
      p_agency_id: 'agency-a',
      p_kind: 'competitors',
      p_billed: 60,
      p_cost_cents: 60,
      p_stream_version: 'v1',
    });
    expect(args.p_stream_only).toBeUndefined();
  });

  it('les comptes bornés, sans coût quand rien n’a été facturé dans cette étape', async () => {
    await recordSearchMix({
      id: ID,
      agencyId: 'agency-a',
      kind: 'ideal',
      split: { streamOnly: 2_000, portalsOnly: -3, both: 1.6 },
      portalsRead: 9,
    });
    const args = (state.rpcs[0] as [string, Record<string, unknown>])[1];
    expect(args).toMatchObject({
      p_stream_only: 1000,
      p_portals_only: 0,
      p_both: 2,
      p_portals_read: 4,
    });
    expect(args.p_billed).toBeUndefined();
    expect(args.p_cost_cents).toBeUndefined();
  });

  it('une écriture refusée ou une base injoignable : le journal, jamais une exception', async () => {
    state.fail = 'error';
    await expect(
      recordSearchMix({ id: ID, agencyId: 'agency-a', kind: 'newcomers', billed: 20 }),
    ).resolves.toBeUndefined();
    state.fail = 'throw';
    await expect(
      recordSearchMix({ id: ID, agencyId: 'agency-a', kind: 'newcomers', billed: 20 }),
    ).resolves.toBeUndefined();
    expect(state.reported).toEqual(['recordSearchMix', 'recordSearchMix']);
  });
});

describe('portalsReadOf', () => {
  it('les portails qui ont rendu une carte, sans Stream Estate, comptés par le serveur', () => {
    expect(
      portalsReadOf([
        { portal: 'stream_estate', candidates: [1, 2] },
        { portal: 'seloger', candidates: [1] },
        { portal: 'seloger', candidates: [2] },
        { portal: 'bienici', candidates: [] },
        { portal: 'green_acres', candidates: [1] },
      ]),
    ).toBe(2);
  });
});
