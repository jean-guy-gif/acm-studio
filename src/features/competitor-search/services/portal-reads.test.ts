import { describe, expect, it } from 'vitest';

import { withoutPortalReads } from '@/features/competitor-search/services/portal-reads';
import { STREAM_ESTATE_SOURCE } from '@/features/competitor-search/types';

// Défaut du 07/12 — rien n'a pu être relu sur les portails : leurs anciens biens ne restent pas
// affichés comme à jour ; ceux de Stream Estate restent.
describe('withoutPortalReads', () => {
  it('retire les biens des portails, garde ceux de Stream Estate', () => {
    const stream = { portal: STREAM_ESTATE_SOURCE, candidates: ['a'] };
    expect(
      withoutPortalReads([
        { portal: 'seloger', candidates: ['b'] },
        stream,
        { portal: 'bienici', candidates: ['c'] },
      ]),
    ).toEqual([stream]);
    expect(withoutPortalReads([{ portal: 'green_acres', candidates: [] }])).toEqual([]);
  });

  it('aucun bien d’un portail affiché : rien à retirer, le classement ne se refait pas', () => {
    expect(withoutPortalReads([{ portal: STREAM_ESTATE_SOURCE, candidates: ['a'] }])).toBeNull();
    expect(withoutPortalReads([])).toBeNull();
  });
});
