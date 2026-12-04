import { describe, expect, it } from 'vitest';

import {
  openingNotes,
  readingNotes,
  searchHeadline,
} from '@/features/competitor-search/services/portal-notes';
import { STREAM_ESTATE_SOURCE, type RankedCandidate } from '@/features/competitor-search/types';

// Lot H (Jean-Guy, 04/12) — « Chercher les concurrents » dit en une ligne chaque portail qui ne
// s'ouvre pas ou ne se lit pas, sans retenir le reste, et le compte commun avec Stream Estate.

const link = (portal: 'seloger' | 'green_acres' | 'maisons_appartements', needsPlace: boolean) => ({
  portal,
  label:
    portal === 'seloger'
      ? 'SeLoger'
      : portal === 'green_acres'
        ? 'Green Acres'
        : 'Maisons & Appartements',
  url: 'https://example.invalid/',
  needsPlace,
});

describe('les portails, une ligne chacun', () => {
  it('SeLoger la première fois sans filtre ; Green Acres pas encore ouvert dans la commune', () => {
    expect(
      openingNotes(
        'Saint-Laurent-du-Var',
        [link('seloger', true)],
        [link('green_acres', true), link('maisons_appartements', true)],
      ),
    ).toEqual([
      'SeLoger : première fois à Saint-Laurent-du-Var, sans filtre — ACM retiendra la commune pour la prochaine fois.',
      'Green Acres : pas encore ouvert à Saint-Laurent-du-Var — faites-y une recherche une fois à la main, puis « Relire les portails » : ACM retiendra la commune.',
      'Maisons & Appartements : pas encore ouvert à Saint-Laurent-du-Var — faites-y une recherche une fois à la main, puis « Relire les portails » : ACM retiendra la commune.',
    ]);
    expect(openingNotes('Nice', [link('seloger', false)], [])).toEqual([]);
  });

  it('un onglet resté sur l’écran d’attente, un portail sans annonce ; un portail lu se tait', () => {
    const notes = readingNotes(
      [
        { ok: false, url: 'https://www.bienici.com/recherche/achat/nice-06000', reason: 'waiting' },
        { ok: true, url: 'https://www.seloger.com/classified-search?x=1' },
        { ok: true, url: 'https://www.green-acres.fr/maison-a-vendre?searchQuery=x' },
      ],
      {
        counts: [{ portal: 'seloger', label: 'SeLoger', cardsRead: 28 }],
        emptyUrls: ['https://www.green-acres.fr/maison-a-vendre?searchQuery=x'],
      },
    );
    expect(notes).toEqual([
      'Bien’ici : la page est restée sur l’écran d’attente — cliquez une fois sur son onglet, puis « Relire les portails ».',
      'Green Acres : aucune annonce lue sur la page.',
    ]);
  });

  it('le compte commun, et les biens vus deux fois', () => {
    const ranked: Pick<RankedCandidate, 'portal'>[] = [
      { portal: STREAM_ESTATE_SOURCE },
      { portal: 'seloger' },
      { portal: 'bienici' },
    ];
    expect(searchHeadline(ranked, 2)).toBe(
      '3 concurrents proposés : 1 de Stream Estate, 2 lus sur les portails · 2 biens vus deux fois, gardés une fois',
    );
    expect(searchHeadline([{ portal: 'seloger' }], 0)).toBe(
      '1 concurrent proposé : 0 de Stream Estate, 1 lu sur les portails',
    );
    expect(searchHeadline([], 1)).toBeNull();
  });
});
