import { afterEach, describe, expect, it, vi } from 'vitest';

import nice from '@/features/competitor-search/__fixtures__/stream-estate-v2-nice-4p-proximite.json';
import slv from '@/features/competitor-search/__fixtures__/stream-estate-v2-saint-laurent-du-var.json';
import {
  billedAdverts,
  isStreamEstateNewBuild,
  priceChanges,
  parseStreamEstateResponse,
  type StreamEstateProperty,
} from '@/features/competitor-search/services/stream-estate';
import {
  parisDate,
  STREAM_ESTATE_V2_ENDPOINT,
  v1ShapeFromV2,
  v2FeatureLabels,
  v2RequestBody,
} from '@/features/competitor-search/services/stream-estate-v2';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/app-errors/report-server-error', () => ({
  reportServerError: async () => undefined,
}));

// Lot G (Jean-Guy, 03/12) — Stream Estate V2 derrière l'interrupteur : la requête d'ACM traduite, la
// réponse remise dans la forme qu'ACM lit. Les fixtures sont deux réponses réelles du 03/12
// (Saint-Laurent-du-Var et Nice « proximité », `missions/STREAM-V2-mesure.md`), sans les éditeurs
// ni leurs coordonnées, et sans le texte des annonces (il nommait des agents et des adresses).

const NOW = new Date('2026-12-03T19:00:00Z');

const acmParams = (entries: [string, string][]) => new URLSearchParams(entries);

describe('la requête d’ACM, en V2', () => {
  it('le dossier réel d’Antibes : chaque critère à sa place', () => {
    const translated = v2RequestBody(
      acmParams([
        ['transactionType', '0'],
        ['propertyTypes[]', '1'],
        ['expired', 'false'],
        ['fromUpdatedAt', '2026-11-03T19:00:00'],
        ['includedInseeCodes[]', '06004'],
        ['roomMin', '5'],
        ['roomMax', '5'],
        ['surfaceMin', '97'],
        ['surfaceMax', '118'],
        ['budgetMin', '500000'],
        ['budgetMax', '650000'],
        ['energyCategories[]', 'C'],
        ['energyCategories[]', 'D'],
        ['order[updatedAt]', 'desc'],
        ['itemsPerPage', '20'],
        ['page', '2'],
      ]),
    );
    expect(translated).toEqual({
      ok: true,
      body: {
        criteria: {
          property: {
            constructionStatus: { inOrMissing: ['OLD', 'NEW', 'UNDER_CONSTRUCTION'] },
            transaction: { type: 'SELL' },
            type: { in: ['HOUSE'] },
            locations: { countryCode: 'FR', in: { uniqueCodes: ['06004'] } },
            unit: {
              rooms: { gte: 5, lte: 5 },
              diagnostic: { scores: [{ type: 'ENERGY_CONSUMPTION', rating: ['C', 'D'] }] },
            },
            areas: { displayed: { gte: 97, lte: 118 } },
            pricing: { displayed: { gte: 500000, lte: 650000 } },
          },
          dates: { updatedAt: { from: '2026-11-03T18:00:00.000Z' } },
        },
        sort: { field: 'UPDATED_AT', direction: 'DESC' },
        size: 20,
        page: 2,
        paginationType: 'PAGE',
      },
    });
  });

  it('« le neuf en complément » (05/10) : la V2 cache le neuf par défaut, ACM le demande toujours', () => {
    for (const params of [
      acmParams([['propertyTypes[]', '0']]),
      acmParams([
        ['propertyTypes[]', '1'],
        ['includedInseeCodes[]', '06088'],
      ]),
    ]) {
      const translated = v2RequestBody(params);
      if (!translated.ok) throw new Error('non traduit');
      expect(translated.body.criteria.property.constructionStatus).toEqual({
        inOrMissing: ['OLD', 'NEW', 'UNDER_CONSTRUCTION'],
      });
    }
  });

  it('un cercle, ses communes voisines retirées ; la veille triée par création', () => {
    const translated = v2RequestBody(
      acmParams([
        ['lat', '43.7009'],
        ['lon', '7.2684'],
        ['radius', '2'],
        ['excludedInseeCodes[]', '06123'],
        ['excludedInseeCodes[]', '06027'],
        ['order[createdAt]', 'desc'],
      ]),
    );
    if (!translated.ok) throw new Error('non traduit');
    expect(translated.body.criteria.property.locations).toEqual({
      countryCode: 'FR',
      in: { centerPoint: { latitude: 43.7009, longitude: 7.2684, radiusKm: 2 } },
      nin: { uniqueCodes: ['06123', '06027'] },
    });
    expect(translated.body.sort).toEqual({ field: 'CREATED_AT', direction: 'DESC' });
  });

  it('un paramètre inconnu ne se devine pas : aucune requête', () => {
    expect(v2RequestBody(acmParams([['fromCreatedAt', '2026-11-01']]))).toEqual({
      ok: false,
      unknown: ['fromCreatedAt'],
    });
    expect(v2RequestBody(acmParams([['propertyTypes[]', '7']]))).toMatchObject({ ok: false });
    expect(v2RequestBody(acmParams([['lat', '43.7']]))).toMatchObject({ ok: false });
  });
});

describe('la réponse V2, lue comme une réponse V1', () => {
  const v1 = v1ShapeFromV2(slv)!;
  const members = v1['hydra:member'] as Record<string, unknown>[];

  it('un bien par résultat, le total, et la facturation : un crédit par bien renvoyé', () => {
    expect(members).toHaveLength(slv.data.length);
    expect(v1['hydra:totalItems']).toBe(slv.meta.totalItems);
    expect(billedAdverts(v1)).toBe(20);
  });

  it('les annonces sans adresse (SeLoger, Figaro… mesure du 03/12) ne sont pas des annonces', () => {
    const adverts = members.flatMap((member) => member.adverts as { url: string }[]);
    expect(adverts.length).toBeGreaterThan(0);
    expect(adverts.every((advert) => advert.url.startsWith('https://'))).toBe(true);
  });

  it('ACM en tire ses candidats : les seuls importables, le neuf marqué, la commune et le prix', () => {
    const parsed = parseStreamEstateResponse(v1, NOW)!;
    expect(parsed.billed).toBe(20);
    expect(parsed.candidates.length).toBeGreaterThan(0);
    // Un bien dont les annonces n'ont ni source ni lien n'est pas « illisible » : il se compte avec
    // ceux qui n'ont pas d'annonce sur un site que l'extension relit (relecteur, 03/12).
    const unlinkedOnly = slv.data.filter((resource) =>
      resource.relationships.listings.data.every(
        (ref) =>
          !(slv.included as { id: string; attributes: { url?: string } }[]).find(
            (item) => item.id === ref.id,
          )?.attributes.url,
      ),
    ).length;
    expect(unlinkedOnly).toBe(4);
    expect(parsed.outsideWhitelist).toBeGreaterThanOrEqual(unlinkedOnly);
    expect(parsed.unreadable).toBe(0);
    expect(
      parsed.candidates.length + parsed.outsideWhitelist + parsed.expiredOrigin + parsed.unreadable,
    ).toBe(20);
    for (const candidate of parsed.candidates) {
      expect(candidate.city).toBe('Saint-Laurent-du-Var');
      expect(candidate.price).toBeGreaterThan(0);
      expect(candidate.roomsCount).toBe(4);
    }
    // Le neuf que la V2 dit « NEW » est marqué neuf : il reste « en complément » (05/10).
    const newIds = new Set(
      slv.data.filter((x) => x.attributes.constructionStatus === 'NEW').map((x) => x.id),
    );
    expect(newIds.size).toBeGreaterThan(0);
    for (const member of members.filter((m) => newIds.has(m.uuid as string))) {
      expect(isStreamEstateNewBuild(member as unknown as StreamEstateProperty, NOW)).toBe(true);
    }
    // Un bien « OLD » ne devient pas neuf par la V2 (le titre et l'année décident comme en V1).
    const old = members.find(
      (m) => slv.data.find((x) => x.id === m.uuid)?.attributes.constructionStatus === 'OLD',
    )!;
    expect(old.constructionStatus).toBe('OLD');
  });

  it('une position seulement si elle est précise ; [lon, lat] remis dans l’ordre', () => {
    const byId = new Map(members.map((member) => [member.uuid as string, member]));
    for (const resource of slv.data) {
      const location = byId.get(resource.id)!.location as { lat: number; lon: number } | null;
      const accuracy = resource.attributes.location.accuracy;
      if (accuracy === 'PRECISE' || accuracy === 'STREET') {
        expect(location).toEqual({
          lat: resource.attributes.location.geometry.coordinates[1],
          lon: resource.attributes.location.geometry.coordinates[0],
        });
      } else {
        expect(location).toBeNull();
      }
    }
  });

  it('les baisses de prix : toutes celles du bien, même portées par une annonce sans adresse', () => {
    const v1nice = v1ShapeFromV2(nice)!;
    const events = (v1nice['hydra:member'] as { adverts: { events: unknown[] }[] }[]).flatMap(
      (member) => member.adverts.flatMap((advert) => advert.events),
    );
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(event).toMatchObject({ fieldName: 'price' });
      expect(event).toHaveProperty('fieldOldValue');
      expect(event).toHaveProperty('fieldNewValue');
    }
    // Le bien 01a01f50 (Saint-Laurent-du-Var) : quatre baisses, toutes sur une annonce sans adresse.
    const resource = slv.data.find((x) => x.id.startsWith('01a01f50'))!;
    const drops = (resource.attributes.changes as { attribute: string; numericNew: number }[])
      .filter((change) => change.attribute === 'DISPLAYED_PRICE')
      .map((change) => change.numericNew);
    expect(drops.length).toBeGreaterThanOrEqual(4);
    const member = members.find((m) => m.uuid === resource.id)!;
    const property = member as unknown as StreamEstateProperty;
    expect(property.adverts.length).toBeGreaterThan(0);
    expect(priceChanges(property.adverts).length).toBeGreaterThanOrEqual(4);
  });

  it('les dates à l’heure de Paris, comme la V1 : le jour lu par ACM est le jour de Paris', () => {
    expect(parisDate('2026-11-26T23:30:00+00:00')).toBe('2026-11-27T00:30:00+01:00');
    expect(parisDate('2026-07-03T22:15:00+00:00')).toBe('2026-07-04T00:15:00+02:00');
    expect(parisDate('pas une date')).toBeNull();
    // La requête : l'heure de Paris que construit ACM, avec le vrai décalage, été comme hiver.
    const winter = v2RequestBody(acmParams([['fromUpdatedAt', '2026-11-03T19:55:35']]));
    const summer = v2RequestBody(acmParams([['fromUpdatedAt', '2026-07-03T10:00:00']]));
    expect(winter.ok && winter.body.criteria.dates).toEqual({
      updatedAt: { from: '2026-11-03T18:55:35.000Z' },
    });
    expect(summer.ok && summer.body.criteria.dates).toEqual({
      updatedAt: { from: '2026-07-03T08:00:00.000Z' },
    });
  });

  it('un bien sans identifiant reste dans la page : facturé, compté illisible (M100)', () => {
    const broken = { ...slv, data: [...slv.data.slice(0, 19), { type: 'Property' }] };
    const v1broken = v1ShapeFromV2(broken)!;
    expect(billedAdverts(v1broken)).toBe(20);
    const parsed = parseStreamEstateResponse(v1broken, NOW)!;
    expect(parsed.billed).toBe(20);
    expect(parsed.unreadable).toBe(1);
  });

  it('les équipements du bien, en étiquettes de la V1 ; la classe énergie à chaque annonce', () => {
    expect(
      v2FeatureLabels({
        unit: {
          balcony: true,
          terrace: false,
          parking: { total: 2, spots: [{ type: 'GARAGE', box: true }] },
          condition: 'TO_RENOVATE',
          orientation: ['SOUTH'],
          quiet: true,
          crossing: true,
          fireplace: true,
          airConditioning: true,
          cellar: false,
        },
        amenities: { swimmingPool: true, elevator: true },
      }),
    ).toEqual([
      'Balcon',
      'Pas de terrasse',
      '2 parkings: Box',
      'Etat\u00a0: à rénover',
      'Exposition sud',
      'Calme',
      'Traversant',
      'Cheminée',
      'Climatisation',
      'Pas de cave',
      'Piscine',
      'Ascenseur',
    ]);
    // Deux orientations ne décident rien (comme en V1, M78).
    expect(v2FeatureLabels({ unit: { orientation: ['EAST', 'WEST'] } })).toEqual([]);
    const rated = slv.data.find(
      (x) =>
        (x.attributes.unit as { diagnostic?: { scores?: { ENERGY_CONSUMPTION?: unknown } } })
          .diagnostic?.scores?.ENERGY_CONSUMPTION,
    );
    expect(rated).toBeDefined();
    const member = members.find((m) => m.uuid === rated!.id)!;
    for (const advert of member.adverts as { energy: { category: string } | null }[]) {
      expect(advert.energy?.category).toMatch(/^[A-G]$/);
    }
  });

  it('une réponse illisible : null, jamais « aucun bien »', () => {
    expect(v1ShapeFromV2({ errors: [] })).toBeNull();
    expect(v1ShapeFromV2(null)).toBeNull();
  });
});

describe('l’appel, derrière l’interrupteur', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('v2 : POST au bon endpoint, la clé en en-tête, le corps traduit, les biens comptés', async () => {
    const { liveStreamEstatePage } =
      await import('@/features/competitor-search/services/stream-estate-fetch');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(slv), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const billed: number[] = [];
    const page = liveStreamEstatePage('cle-de-test', (n) => billed.push(n), 'test', 'v2');
    const result = await page(
      acmParams([
        ['propertyTypes[]', '0'],
        ['itemsPerPage', '20'],
      ]),
    );
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(STREAM_ESTATE_V2_ENDPOINT);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['X-API-KEY']).toBe('cle-de-test');
    expect(JSON.parse(String(init.body)).criteria.property.constructionStatus).toBeDefined();
    expect(billed).toEqual([20]);
  });

  it('v2 : un paramètre sans équivalent, aucun appel ; v1 : l’appel d’aujourd’hui', async () => {
    const { liveStreamEstatePage } =
      await import('@/features/competitor-search/services/stream-estate-fetch');
    const fetchMock = vi.fn(
      async (...args: unknown[]) =>
        new Response(JSON.stringify({ 'hydra:member': [], args: args.length }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const refused = await liveStreamEstatePage(
      'k',
      () => {},
      'test',
      'v2',
    )(acmParams([['fromCreatedAt', 'x']]));
    expect(refused).toEqual({ ok: false, refused: false });
    expect(fetchMock).not.toHaveBeenCalled();
    await liveStreamEstatePage('k', () => {}, 'test', 'v1')(acmParams([['page', '2']]));
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://api.stream.estate/documents/properties?page=2',
    );
  });

  it('v2 : un refus (401) se dit refus ; un plafond (429) est un échec dit, jamais « aucun bien »', async () => {
    const { liveStreamEstatePage } =
      await import('@/features/competitor-search/services/stream-estate-fetch');
    const params = acmParams([['propertyTypes[]', '0']]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"errors":[{"status":"401"}]}', { status: 401 })),
    );
    expect(await liveStreamEstatePage('k', () => {}, 'test', 'v2')(params)).toEqual({
      ok: false,
      refused: true,
    });
    const billed: number[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"errors":[{"code":"TOO_MANY"}]}', { status: 429 })),
    );
    expect(await liveStreamEstatePage('k', (n) => billed.push(n), 'test', 'v2')(params)).toEqual({
      ok: false,
      refused: false,
    });
    expect(billed).toEqual([]);
  });
});
