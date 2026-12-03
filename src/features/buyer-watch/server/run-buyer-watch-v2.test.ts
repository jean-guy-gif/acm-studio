import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_PROGRESS } from '@/features/buyers/services/buyer-progress';
import { liveStreamEstatePage } from '@/features/competitor-search/services/stream-estate-fetch';

// Lot G (Jean-Guy, 03/12) — la veille de la nuit prouvée sur une réponse V2 ENREGISTRÉE, sans
// capture : la vraie lecture d'une page (`liveStreamEstatePage` en v2 : la requête traduite, le
// POST, la réponse JSON:API remise dans la forme qu'ACM lit), la vraie recherche des biens idéaux
// (les crans, le tri, les critères de la fiche), puis le tri de la veille (les seuls biens vus
// depuis le passage précédent). Seuls la base, le référentiel des communes et le réseau sont
// factices. La réponse : 20 appartements de 4 pièces à Saint-Laurent-du-Var, relevés le 02/12/2026,
// par une recherche sans budget : la fiche de test a donc un budget qui les couvre tous.
const fixture = JSON.parse(
  readFileSync(
    join(
      process.cwd(),
      'src/features/competitor-search/__fixtures__/stream-estate-v2-saint-laurent-du-var.json',
    ),
    'utf8',
  ),
) as { data: { id: string; attributes: { createdAt: string } }[] };

// Le jour du relevé : la veille regarde les 7 jours qui précèdent (premier passage).
const NOW = new Date('2026-12-02T12:00:00Z');
const before = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const state = vi.hoisted(() => ({
  updates: [] as unknown[],
  settled: [] as [string, number][],
  bodies: [] as unknown[],
}));

const buyerRow = () => ({
  id: '44444444-4444-4444-8444-444444444444',
  agency_id: 'agency-a',
  advisor_id: 'u1',
  created_at: before(40),
  updated_at: before(40),
  archived_at: null,
  name: 'M. et Mme Lambert',
  phone: null,
  email: null,
  purpose: null,
  timeline: null,
  notes: null,
  property_types: ['apartment'],
  cities: ['Saint-Laurent-du-Var'],
  budget_ideal: null,
  budget_max: 1_300_000,
  rooms_min: 4,
  bedrooms_min: null,
  surface_min: null,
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
  status_changed_at: before(40),
  demo: false,
  ignored_suggestions: [],
  financing: 'validated',
  financing_changed_at: before(5),
  contacted_at: before(5),
});

function admin() {
  return {
    from(table: string) {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'eq', 'is', 'in', 'gt', 'order', 'limit', 'range']) {
        chain[method] = () => chain;
      }
      chain.update = (values: unknown) => {
        state.updates.push(values);
        return chain;
      };
      chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
      chain.then = (resolve: (value: unknown) => unknown) =>
        resolve(
          table === 'buyers'
            ? { data: [buyerRow()], error: null }
            : table === 'buyer_watch_runs'
              ? { data: [], error: null }
              : { data: null, error: null },
        );
      return chain;
    },
    rpc() {
      return Promise.resolve({
        data: [{ run_id: 'run-1', reservation_id: 'res-1', adverts: 20 }],
        error: null,
      });
    },
  };
}

vi.mock('@/features/buyers/queries/get-buyers-progress', () => ({
  getBuyersProgress: async (_client: unknown, _agency: string, ids: string[]) =>
    new Map(ids.map((id) => [id, { ...NO_PROGRESS }])),
}));
vi.mock('@/features/buyer-watch/queries/known-keys', () => ({
  readBuyerKnownKeys: async () => ({ ok: true, keys: () => new Set<string>() }),
}));
vi.mock('@/features/search-budget/services/reserve-budget', () => ({
  settleSearchBudget: async (id: string, billed: number) => {
    state.settled.push([id, billed]);
  },
}));
vi.mock('@/lib/app-errors/report-server-error', () => ({ reportServerError: async () => {} }));
vi.mock('@/features/competitor-search/services/geo-provider', () => ({
  geoProvider: () => ({
    resolveCommune: async () => ({
      ok: true,
      code: '06123',
      name: 'Saint-Laurent-du-Var',
      display: 'Saint-Laurent-du-Var',
      centre: null,
      departement: '06',
    }),
  }),
}));

const { runAgencyWatch } = await import('@/features/buyer-watch/server/run-buyer-watch');

beforeEach(() => {
  state.updates = [];
  state.settled = [];
  state.bodies = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: { body: string }) => {
      state.bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify(fixture), {
        status: 200,
        headers: { 'content-type': 'application/vnd.api+json' },
      });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const runV2 = () =>
  runAgencyWatch(admin() as never, 'agency-a', NOW, Date.now() + 60_000, (onBilled) =>
    liveStreamEstatePage('cle-de-test', onBilled, 'buyerWatch', 'v2'),
  );

describe('la veille de la nuit, sur une réponse V2 enregistrée', () => {
  it('la requête part en V2 : la commune, l’appartement, les pièces, le budget, les plus récents d’abord', async () => {
    await runV2();
    expect(state.bodies).toHaveLength(1);
    const body = state.bodies[0] as {
      criteria: { property: Record<string, unknown> };
      sort: { field: string; direction: string };
      size: number;
    };
    expect(body.sort).toEqual({ field: 'CREATED_AT', direction: 'DESC' });
    expect(body.size).toBe(20);
    expect(JSON.stringify(body.criteria)).toContain('06123');
    expect(JSON.stringify(body.criteria)).toContain('FLAT');
  });

  it('le passage est terminé, réglé sur les 20 biens facturés, et ne garde que les biens vus depuis 7 jours', async () => {
    const report = await runV2();
    expect(report).toMatchObject({ watched: 1, found: 1, billed: 20, stopped: 'done', failed: 0 });
    expect(state.settled).toEqual([['res-1', 20]]);
    const update = state.updates[0] as {
      status: string;
      adverts: number;
      found_count: number;
      finds: { url: string; price: number; streamEstate?: { firstKnownAt?: string | null } }[];
    };
    expect(update).toMatchObject({ status: 'done', adverts: 20, found_count: 1 });
    // Quatre biens de la réponse sont arrivés depuis le 25/11 : la veille n'en garde qu'un, le seul
    // qui ait une annonce qu'ACM sait relire (Bien'ici). Les trois autres n'en ont pas : l'un n'est
    // que sur Leboncoin, deux programmes neufs n'ont que des annonces sans lien (la V2 sans SeLoger).
    const recent = fixture.data.filter(
      (item) => new Date(item.attributes.createdAt).getTime() > new Date(before(7)).getTime(),
    );
    expect(recent).toHaveLength(4);
    expect(update.finds).toEqual([
      expect.objectContaining({
        url: 'https://www.bienici.com/annonce/hektor-aurusimmo06000-447',
        price: 1_260_000,
      }),
    ]);
    expect(new Date(update.finds[0]!.streamEstate!.firstKnownAt!).getTime()).toBeGreaterThan(
      new Date(before(7)).getTime(),
    );
  });
});
