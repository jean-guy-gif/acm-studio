import { describe, expect, it } from 'vitest';

import {
  costPerStreamOnlyCents,
  sourceShares,
  summarizeSourceMix,
  type SourceMixRow,
} from '@/features/operations/services/source-mix';

const row = (over: Partial<SourceMixRow>): SourceMixRow => ({
  agencyId: 'a',
  kind: 'competitors',
  streamCalled: true,
  costCents: 60,
  streamOnly: 4,
  portalsOnly: 10,
  both: 6,
  portalsRead: 2,
  ...over,
});

describe('summarizeSourceMix (lot I)', () => {
  it('par agence puis par sorte de recherche, les recherches à deux portails lus à part', () => {
    const report = summarizeSourceMix(
      [
        row({}),
        row({ costCents: 20, streamOnly: 8, portalsOnly: 0, both: 0, portalsRead: 0 }),
        row({ kind: 'ideal', streamCalled: false, costCents: 0, portalsRead: 1 }),
        row({ agencyId: 'b', kind: 'newcomers', portalsOnly: 0, both: 0, portalsRead: 0 }),
      ],
      new Map([
        ['a', 'Start Academy'],
        ['b', 'Agence Azur'],
      ]),
    );
    expect(report.map((agency) => agency.agencyName)).toEqual(['Agence Azur', 'Start Academy']);
    const [competitors, ideal] = report[1]!.lines;
    expect(competitors).toMatchObject({
      kind: 'competitors',
      searches: 2,
      streamSearches: 2,
      costCents: 80,
      streamOnly: 12,
      portalsOnly: 10,
      both: 6,
      withPortals: { searches: 1, costCents: 60, streamOnly: 4, portalsOnly: 10, both: 6 },
    });
    // Sans Stream Estate dans ce clic, ses biens affichés viennent d'une recherche précédente :
    // seuls comptent les portails, « les deux » compris.
    expect(ideal).toMatchObject({
      kind: 'ideal',
      searches: 1,
      streamSearches: 0,
      costCents: 0,
      streamOnly: 0,
      portalsOnly: 16,
      both: 0,
    });
    expect(ideal!.withPortals.searches).toBe(0);
  });

  it('une agence supprimée garde ses lignes sous un nom neutre', () => {
    expect(summarizeSourceMix([row({ agencyId: 'z' })], new Map())[0]!.agencyName).toBe(
      'Agence supprimée',
    );
  });

  it('les parts et le coût par bien de Stream Estate seul', () => {
    expect(sourceShares({ streamOnly: 1, portalsOnly: 2, both: 1 })).toEqual({
      streamOnly: 25,
      portalsOnly: 50,
      both: 25,
    });
    expect(sourceShares({ streamOnly: 0, portalsOnly: 0, both: 0 })).toBeNull();
    expect(costPerStreamOnlyCents({ costCents: 80, streamOnly: 12 })).toBe(7);
    expect(costPerStreamOnlyCents({ costCents: 80, streamOnly: 0 })).toBeNull();
  });
});
