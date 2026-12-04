import { describe, expect, it } from 'vitest';

import {
  listingKeysOf,
  sourceSplit,
  withoutDuplicateListings,
} from '@/features/competitor-search/services/duplicate-listings';
import { learnFromDecisions } from '@/features/competitor-search/services/learn-from-decisions';
import { rankCandidates } from '@/features/competitor-search/services/rank-candidates';
import {
  STREAM_ESTATE_SOURCE,
  type CandidateSource,
  type CompetitorCandidate,
  type PortalSearchResult,
} from '@/features/competitor-search/types';

// Lot H (Jean-Guy, 04/12) — Stream Estate et les portails lus par l'extension, en une liste : un
// bien vu deux fois n'apparaît qu'une fois, Stream Estate gardé d'abord ; deux annonces
// identiques d'un même portail aussi (correction du 04/12).

const BIENICI =
  'https://www.bienici.com/annonce/vente/saint-laurent-du-var/appartement/4pieces/apimo-85508663';
const SELOGER =
  'https://www.seloger.com/annonces/achat/appartement/saint-laurent-du-var-06700/26ZEJMLWB13Y';

let n = 0;
function candidate(over: Partial<CompetitorCandidate>): CompetitorCandidate {
  n += 1;
  return {
    key: `k${n}`,
    url: `https://www.bienici.com/annonce/vente/nice/appartement/4pieces/apimo-${1000 + n}`,
    title: null,
    price: 520_000,
    surfaceArea: 81,
    roomsCount: 4,
    propertyType: 'apartment',
    pricePerSqm: null,
    landArea: null,
    city: 'Saint-Laurent-du-Var',
    photoUrls: [],
    isNewBuild: false,
    ...over,
  };
}
const streamEstate = (over: Partial<CompetitorCandidate>, listingUrls: string[] = []) =>
  candidate({
    ...over,
    streamEstate: {
      propertyId: `se-${n}`,
      originSite: 'Bien’ici',
      onlineSince: null,
      lastSeenAt: null,
      priceDrops: [],
      inseeCode: '06123',
      listingUrls,
    },
  });
const entry = (portal: CandidateSource, value: CompetitorCandidate) => ({
  portal,
  candidate: value,
});

describe('un bien vu par deux sources n’apparaît qu’une fois', () => {
  it('la même annonce : le bien de Stream Estate est gardé, la carte du portail écartée', () => {
    const se = streamEstate({ url: BIENICI, price: 495_000 }, [BIENICI, SELOGER]);
    const card = candidate({ url: SELOGER, price: 499_000, surfaceArea: 70 });
    const { kept, duplicates } = withoutDuplicateListings([
      entry('seloger', card),
      entry(STREAM_ESTATE_SOURCE, se),
    ]);
    expect(kept.map((item) => item.candidate)).toEqual([se]);
    expect(duplicates).toBe(1);
    expect(listingKeysOf(se)).toEqual(['bienici:apimo-85508663', 'seloger:26ZEJMLWB13Y']);
  });

  it('sans annonce commune (la V2 sans SeLoger) : la ressemblance de la mission 78', () => {
    const se = streamEstate({ url: BIENICI });
    const twin = candidate({ url: SELOGER, surfaceArea: 82.5 });
    const { kept, duplicates } = withoutDuplicateListings([
      entry('seloger', twin),
      entry(STREAM_ESTATE_SOURCE, se),
    ]);
    expect(kept.map((item) => item.portal)).toEqual([STREAM_ESTATE_SOURCE]);
    expect(duplicates).toBe(1);
  });

  it('le même appartement sur SeLoger et sur Bien’ici : SeLoger d’abord', () => {
    const onBienici = candidate({});
    const onSeloger = candidate({ url: SELOGER });
    const { kept } = withoutDuplicateListings([
      entry('bienici', onBienici),
      entry('seloger', onSeloger),
    ]);
    expect(kept.map((item) => item.portal)).toEqual(['seloger']);
  });

  it('deux lots identiques sur Bien’ici, un seul sur SeLoger : deux biens restent', () => {
    const { kept, duplicates } = withoutDuplicateListings([
      entry('bienici', candidate({})),
      entry('bienici', candidate({})),
      entry('seloger', candidate({ url: SELOGER })),
    ]);
    expect(kept.map((item) => item.portal).sort()).toEqual(['bienici', 'seloger']);
    expect(duplicates).toBe(1);
  });

  it('deux annonces identiques d’un même portail : une seule carte (Jean-Guy, 04/12)', () => {
    const first = candidate({});
    const { kept, duplicates } = withoutDuplicateListings([
      entry('bienici', first),
      entry('bienici', candidate({})),
    ]);
    expect(kept.map((item) => item.candidate)).toEqual([first]);
    expect(duplicates).toBe(1);
  });

  it('trois lots identiques sur un même portail : deux biens (une annonce absorbée par bien)', () => {
    const { kept } = withoutDuplicateListings([
      entry('bienici', candidate({})),
      entry('bienici', candidate({})),
      entry('bienici', candidate({})),
    ]);
    expect(kept).toHaveLength(2);
  });

  it('deux maisons au même prix et à la même surface, mais des terrains différents : deux biens', () => {
    const house = (landArea: number) =>
      candidate({ propertyType: 'house', price: 800_000, surfaceArea: 145, landArea });
    expect(
      withoutDuplicateListings([entry('seloger', house(5300)), entry('seloger', house(800))]).kept,
    ).toHaveLength(2);
    expect(
      withoutDuplicateListings([entry('seloger', house(800)), entry('bienici', house(820))]).kept,
    ).toHaveLength(1);
  });

  it('sur un même portail, à 1 m² près ce ne sont pas des annonces identiques', () => {
    expect(
      withoutDuplicateListings([
        entry('bienici', candidate({ surfaceArea: 81 })),
        entry('bienici', candidate({ surfaceArea: 82 })),
      ]).kept,
    ).toHaveLength(2);
  });

  it('un autre prix, une autre surface, une autre commune ou sans ville : deux biens', () => {
    const se = streamEstate({});
    for (const other of [
      candidate({ price: 521_000 }),
      candidate({ surfaceArea: 84 }),
      candidate({ city: 'Nice' }),
      candidate({ city: null }),
    ]) {
      expect(
        withoutDuplicateListings([entry(STREAM_ESTATE_SOURCE, se), entry('bienici', other)]).kept,
      ).toHaveLength(2);
    }
  });

  it('le classement le compte et ne propose le bien qu’une fois', () => {
    const se = streamEstate({ url: BIENICI }, [BIENICI]);
    const bieniciCard = candidate({ url: BIENICI, key: 'apimo-85508663' });
    const selogerCard = candidate({ url: SELOGER, key: '26ZEJMLWB13Y' });
    const portals: PortalSearchResult[] = [
      {
        portal: 'seloger',
        label: 'SeLoger',
        searchUrl: 'https://www.seloger.com/x',
        status: 'ok',
        message: null,
        candidates: [selogerCard],
      },
      {
        portal: 'bienici',
        label: 'Bien’ici',
        searchUrl: 'https://www.bienici.com/x',
        status: 'ok',
        message: null,
        candidates: [bieniciCard],
      },
      {
        portal: STREAM_ESTATE_SOURCE,
        label: 'Stream Estate',
        searchUrl: 'https://api.stream.estate',
        status: 'ok',
        message: null,
        candidates: [se],
      },
    ];
    const search = rankCandidates(
      {
        city: 'Saint-Laurent-du-Var',
        postalCode: '06700',
        propertyType: 'apartment',
        district: null,
        surfaceArea: 80,
        roomsCount: 4,
        advisorPriceMin: null,
        advisorPriceMax: null,
      },
      portals,
      learnFromDecisions([]),
      { subjectInseeCode: '06123' },
    );
    expect(search.duplicatesMerged).toBe(2);
    expect(search.ranked.map((entry) => entry.portal)).toEqual([STREAM_ESTATE_SOURCE]);
  });

  it('les portails s’élargissent comme lus seuls : leurs doublons de Stream Estate comptent pour la cible', () => {
    const urls = Array.from(
      { length: 6 },
      (_, index) =>
        `https://www.bienici.com/annonce/vente/saint-laurent-du-var/appartement/4pieces/apimo-${9000 + index}`,
    );
    const cards = urls.map((url, index) =>
      candidate({
        url,
        key: `apimo-${9000 + index}`,
        price: 500_000 + index * 1_000,
        surfaceArea: 80,
      }),
    );
    const streamTwins = urls
      .slice(0, 5)
      .map((url, index) =>
        streamEstate({ url, price: 500_000 + index * 1_000, surfaceArea: 80 }, [url]),
      );
    const search = rankCandidates(
      {
        city: 'Saint-Laurent-du-Var',
        postalCode: '06700',
        propertyType: 'apartment',
        district: null,
        surfaceArea: 80,
        roomsCount: 4,
        advisorPriceMin: null,
        advisorPriceMax: null,
      },
      [
        {
          portal: 'bienici',
          label: 'Bien’ici',
          searchUrl: 'https://www.bienici.com/x',
          status: 'ok',
          message: null,
          candidates: cards,
        },
        {
          portal: STREAM_ESTATE_SOURCE,
          label: 'Stream Estate',
          searchUrl: 'https://api.stream.estate',
          status: 'ok',
          message: null,
          candidates: streamTwins,
        },
      ],
      learnFromDecisions([]),
      { subjectInseeCode: '06123' },
    );
    expect(search.duplicatesMerged).toBe(5);
    expect(search.loosening.surfaceLoosened).toBe(false);
    expect(search.loosening.roomsLoosened).toBe(false);
    expect(search.ranked).toHaveLength(6);
  });

  it('d’où viennent les biens gardés : Stream Estate seul, portails seuls, les deux (lot I)', () => {
    const seOnly = streamEstate({ price: 501_000 });
    const seTwin = streamEstate({ url: BIENICI, price: 495_000 }, [BIENICI]);
    const bieniciTwin = candidate({ url: BIENICI, price: 495_000 });
    const seloger = candidate({ url: SELOGER, price: 470_000 });
    const selogerTwinOnBienici = candidate({ price: 470_000 });
    const { kept, sourcesOf } = withoutDuplicateListings([
      entry(STREAM_ESTATE_SOURCE, seOnly),
      entry(STREAM_ESTATE_SOURCE, seTwin),
      entry('bienici', bieniciTwin),
      entry('seloger', seloger),
      entry('bienici', selogerTwinOnBienici),
    ]);
    expect(kept).toHaveLength(3);
    expect(sourceSplit(kept, sourcesOf)).toEqual({ streamOnly: 1, portalsOnly: 1, both: 1 });
    // Un bien qui n'est pas passé par le dédoublonnage compte sa propre source, rien d'autre.
    expect(sourceSplit([entry('seloger', candidate({ price: 1 }))], new Map())).toEqual({
      streamOnly: 0,
      portalsOnly: 1,
      both: 0,
    });
    expect(
      sourceSplit([entry(STREAM_ESTATE_SOURCE, streamEstate({ price: 1 }))], new Map()),
    ).toEqual({ streamOnly: 1, portalsOnly: 0, both: 0 });
  });
});
