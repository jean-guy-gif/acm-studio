import { describe, expect, it } from 'vitest';

import {
  hasPostalCode,
  inSearchScope,
  openingNotes,
  readingNotes,
  searchHeadline,
} from '@/features/competitor-search/services/portal-notes';
import { describeReadCounts } from '@/features/competitor-search/services/read-search-pages';
import { showsNotFoundPage } from '@/features/competitor-search/services/withdrawn-proof';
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
  it('SeLoger et Green Acres la première fois sans filtre ; M&A pas encore ouvert dans la commune', () => {
    expect(
      openingNotes(
        'Saint-Laurent-du-Var',
        [link('seloger', true), link('green_acres', true)],
        [link('maisons_appartements', true)],
      ),
    ).toEqual([
      'SeLoger : première fois à Saint-Laurent-du-Var, sans filtre — ACM retiendra la commune pour la prochaine fois.',
      'Green Acres : première fois à Saint-Laurent-du-Var, sans filtre — ACM retiendra la commune pour la prochaine fois.',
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

  it('un onglet illisible, un portail ouvert sans page lue, des onglets d’une autre recherche', () => {
    const notes = readingNotes(
      [{ ok: false, url: 'https://www.seloger.com/classified-search?x=1', reason: 'error' }],
      { counts: [], emptyUrls: [] },
      {
        opened: [
          { ...link('seloger', false) },
          {
            portal: 'bienici',
            label: 'Bien’ici',
            url: 'https://www.bienici.com/recherche/achat/nice-06000',
            needsPlace: false,
          },
        ],
        outOfScope: 2,
      },
    );
    expect(notes).toEqual([
      'SeLoger\u00a0: l’onglet n’a pas pu être lu — «\u00a0Relire les portails\u00a0» pour réessayer.',
      'Bien’ici\u00a0: aucune page lue — «\u00a0Relire les portails\u00a0» pour réessayer.',
      '2 onglets d’une autre recherche laissés de côté.',
    ]);
  });

  it('sans Stream Estate, le compte sans décompte par source', () => {
    expect(searchHeadline([{ portal: 'seloger' }, { portal: 'bienici' }], 0, false)).toBe(
      '2 concurrents proposés, lus sur les portails',
    );
  });
});

describe('seuls les onglets de cette recherche sont lus (M61, la provenance)', () => {
  const scope = {
    cities: ['Saint-Laurent-du-Var'],
    links: [
      {
        portal: 'seloger' as const,
        label: 'SeLoger',
        url: 'https://www.seloger.com/classified-search?distributionTypes=Buy&locations=AD08FR2109',
        needsPlace: false,
      },
      {
        portal: 'bienici' as const,
        label: 'Bien’ici',
        url: 'https://www.bienici.com/recherche/achat/saint-laurent-du-var-06700/appartement/4-pieces',
        needsPlace: false,
      },
      // Lot J — Green Acres sans identifiant s'ouvre sur sa page de commune.
      {
        portal: 'green_acres' as const,
        label: 'Green Acres',
        url: 'https://www.green-acres.fr/immobilier/saint-laurent-du-var',
        needsPlace: true,
      },
    ],
    skipped: [link('maisons_appartements', true)],
  };

  it('l’identifiant de la commune, ou son nom dans le chemin', () => {
    expect(
      inSearchScope(
        'https://www.seloger.com/classified-search?locations=AD08FR2109&priceMax=600000',
        scope,
      ),
    ).toBe(true);
    expect(
      inSearchScope(
        'https://www.bienici.com/recherche/achat/saint-laurent-du-var-06700/appartement/4-pieces?page=1',
        scope,
      ),
    ).toBe(true);
    expect(
      inSearchScope(
        'https://www.seloger.com/recherche/achat/appartement/provence-alpes-cote-d-azur/saint-laurent-du-var-06700/ad08fr2109',
        scope,
      ),
    ).toBe(true);
  });

  it('l’onglet d’un autre dossier, d’une autre commune, n’est pas lu', () => {
    expect(
      inSearchScope('https://www.seloger.com/classified-search?locations=AD08FR2038', scope),
    ).toBe(false);
    expect(
      inSearchScope('https://www.bienici.com/recherche/achat/nice-06000/appartement', scope),
    ).toBe(false);
    // Un portail dont la commune est connue ne lit que les onglets de cette recherche.
    const known = {
      ...scope,
      links: scope.links.map((link) =>
        link.portal === 'green_acres'
          ? {
              ...link,
              url: 'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-city_id-city_7228',
              needsPlace: false,
            }
          : link,
      ),
    };
    expect(
      inSearchScope(
        'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-city_id-gr_9',
        known,
      ),
    ).toBe(false);
  });

  it('un portail dont la commune n’est pas connue est lu : c’est ainsi qu’il l’apprend', () => {
    // Maisons & Appartements, qui ne s'ouvre pas : la recherche faite à la main.
    expect(
      inSearchScope('https://www.maisonsetappartements.fr/views/Search.php?villes=2123', scope),
    ).toBe(true);
    // Lot J — Green Acres, ouvert sur sa page de commune, reste lu en entier : sa page, et une
    // recherche faite à la main qui ne porte que son identifiant.
    expect(inSearchScope('https://www.green-acres.fr/immobilier/saint-laurent-du-var', scope)).toBe(
      true,
    );
    expect(
      inSearchScope(
        'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-city_id-gr_9',
        scope,
      ),
    ).toBe(true);
  });
});

describe('le code postal et la page d’erreur (essai de Jean-Guy, 04/12)', () => {
  it('sans code postal à cinq chiffres, pas de portail', () => {
    expect(hasPostalCode('06700')).toBe(true);
    expect(hasPostalCode(' 06700 ')).toBe(true);
    expect(hasPostalCode(null)).toBe(false);
    expect(hasPostalCode('')).toBe(false);
    expect(hasPostalCode('6700')).toBe(false);
  });

  it('une page de résultats qui écrit une erreur : dite comme telle, jamais « aucune annonce »', () => {
    const errorPage =
      '<html><head><title>SeLoger</title></head><body><h1>Oups</h1><p>Cette page n’existe pas.</p></body></html>';
    expect(showsNotFoundPage(errorPage)).toBe(true);
    expect(showsNotFoundPage('<h1>Erreur 404</h1>')).toBe(true);
    expect(
      showsNotFoundPage('<title>Achat appartement — 404 annonces</title><p>404 000 €</p>'),
    ).toBe(false);
    const url = 'https://www.seloger.com/immobilier/achat/immo-saint-laurent-du-var/';
    expect(
      readingNotes([{ ok: true, url }], { counts: [], emptyUrls: [url] }, { errorUrls: [url] }),
    ).toEqual([
      'SeLoger\u00a0: le portail affiche une page d’erreur — vérifiez la ville et le code postal du bien vendeur, puis relancez la recherche.',
    ]);
  });
});

describe('côté acquéreur (lot H2)', () => {
  it('une page d’erreur parle de ses communes, et les cartes gardées sont « rangées »', () => {
    const url = 'https://www.bienici.com/recherche/achat/antibes-06600/appartement';
    expect(
      readingNotes(
        [{ ok: true, url }],
        { counts: [], emptyUrls: [url] },
        { errorUrls: [url], forBuyer: true },
      ),
    ).toEqual([
      'Bien’ici\u00a0: le portail affiche une page d’erreur pour l’une de ses communes — vérifiez les communes de la fiche, puis relancez la recherche.',
    ]);
    expect(
      describeReadCounts(
        [{ portal: 'seloger', label: 'SeLoger', cardsRead: 60 }],
        [{ portal: 'seloger' }, { portal: 'seloger' }],
        'rangée',
      ),
    ).toEqual(['SeLoger\u00a0: 60 annonces lues, 2 rangées']);
  });
});
