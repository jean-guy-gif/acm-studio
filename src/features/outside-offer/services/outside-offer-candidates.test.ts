import { describe, expect, it } from 'vitest';

import type { FollowUpEntry } from '@/features/buyers/services/buyer-follow-up';
import { outsideOfferCandidates } from '@/features/outside-offer/services/outside-offer-candidates';

// Lot E (Jean-Guy, 03/12) — chaque bien de la saisie dit d'où il vient, son prix et quand il lui est
// parvenu : trois « Appartement · 3 pièces · Antibes » ne se confondent plus.
const entry = (over: Partial<FollowUpEntry>): FollowUpEntry => ({
  key: 'k',
  label: 'Appartement · 3 pièces · 65 m² · Antibes',
  price: 395_000,
  source: 'project',
  itemId: 'i-1',
  sent: { at: '2026-11-20T10:00:00Z', how: null },
  answers: [],
  visitIds: [],
  visited: false,
  dismissed: null,
  group: 'waiting',
  again: false,
  lastAt: '2026-11-20T10:00:00Z',
  ...over,
});

describe('les biens d’une offre déjà faite', () => {
  it('le mandat visité, puis les annonces envoyées, chacun avec son origine, son prix et sa date', () => {
    const candidates = outsideOfferCandidates(
      [
        entry({
          key: 'b',
          itemId: 'i-2',
          source: 'listing',
          price: 372_000,
          label: 'Appartement · 3 pièces · 64 m² · Antibes',
          sent: { at: '2026-11-23T10:00:00Z', how: null },
        }),
        entry({ key: 'a', itemId: 'i-1', visited: true, visitIds: ['v-1'] }),
        entry({
          key: 'c',
          itemId: 'i-3',
          source: 'competitor',
          price: null,
          sent: { at: '2026-11-28T10:00:00Z', how: null },
        }),
      ],
      [
        { itemId: 'i-1', label: 'déjà là', source: 'project', price: 395_000 },
        {
          itemId: 'i-4',
          label: 'Appartement · 3 pièces · 70 m² · Juan-les-Pins',
          source: 'listing',
          price: 410_000,
        },
      ],
      {
        visits: [{ id: 'v-1', visitedAt: '2026-12-01T09:00:00Z' }],
        sellerOf: new Map([['i-1', 'M. et Mme Delmas']]),
      },
    );
    expect(candidates.map((candidate) => [candidate.itemId, candidate.hint])).toEqual([
      ['i-1', 'Mandat de M. et Mme Delmas · 395 000 € · visité le 01/12'],
      ['i-3', 'Concurrent à prospecter · envoyé le 28/11'],
      ['i-2', 'Annonce du marché · 372 000 € · envoyé le 23/11'],
      ['i-4', 'Annonce du marché · 410 000 € · dans sa sélection'],
    ]);
  });

  it('un mandat dont le vendeur n’a pas pu être lu : « Mandat de l’agence », jamais un vide', () => {
    const [candidate] = outsideOfferCandidates([entry({})], []);
    expect(candidate!.hint).toBe('Mandat de l’agence · 395 000 € · envoyé le 20/11');
  });
});
