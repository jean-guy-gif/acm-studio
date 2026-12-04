import { describe, expect, it } from 'vitest';

import { idealSourceSplit } from '@/features/search-mix/ideal-source-split';

describe('idealSourceSplit (lot I)', () => {
  it('Stream Estate seul, les deux, les portails seuls', () => {
    expect(
      idealSourceSplit({
        sentStream: ['https://a', 'https://b', 'https://c', 'https://d'],
        proposedStream: ['https://a', 'https://b', 'https://c'],
        streamAlsoOnPortals: ['https://b', 'https://d'],
        portalsProposed: 4,
      }),
    ).toEqual({ streamOnly: 2, portalsOnly: 4, both: 1 });
  });

  it('un lien proposé qui n’a pas été envoyé, ou répété, ne compte pas', () => {
    expect(
      idealSourceSplit({
        sentStream: ['https://a'],
        proposedStream: ['https://a', 'https://a', 'https://forge'],
        streamAlsoOnPortals: ['https://forge'],
        portalsProposed: 0,
      }),
    ).toEqual({ streamOnly: 1, portalsOnly: 0, both: 0 });
  });
});
