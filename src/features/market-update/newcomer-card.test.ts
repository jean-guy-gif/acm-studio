import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => undefined }) }));
vi.mock('@/features/market-update/actions/search-newcomers', () => ({ searchNewcomers: vi.fn() }));
vi.mock('@/features/market-update/actions/record-market-update', () => ({
  recordMarketUpdate: vi.fn(),
}));
vi.mock('@/features/competitor-search/actions/record-competitor-decision', () => ({
  recordCompetitorDecision: vi.fn(),
}));
vi.mock('@/features/competitor-search/actions/pending-imports', () => ({
  registerPendingImports: vi.fn(),
}));

import { DemoModeProvider } from '@/features/demo/components/demo-mode-provider';
import { NewcomersSearchPanel } from '@/features/market-update/components/newcomers-search-panel';
import {
  newcomerListingLink,
  newcomerPhotoUrls,
} from '@/features/market-update/services/newcomer-photos';
import {
  newcomersSearchSchema,
  type NewcomersSearch,
} from '@/features/market-update/services/market-update-summary';

// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — la carte d'un nouveau venu : toutes
// ses photos à faire défiler, et « Voir l'annonce » dans un nouvel onglet, avant de le retenir ou
// de l'écarter, comme sur la carte de la recherche de concurrents.

const LISTING = 'https://www.seloger.com/annonce/achat/maison/valbonne-06560/26ABCDEF1234';
const PHOTOS = [1, 2, 3, 4, 5, 6].map((n) => `https://photos.example.com/${n}.jpg`);

const stored = (): NewcomersSearch =>
  newcomersSearchSchema.parse({
    madeAt: '2026-12-09T10:00:00.000Z',
    found: 1,
    billed: 20,
    limitedToPrice: true,
    priceRange: { min: 1_431_000, max: 1_590_000 },
    proposed: [
      {
        url: LISTING,
        label: 'Maison · 6 pièces · 220 m² · Valbonne',
        price: 1_550_000,
        // Gardées sur le point : quatre au plus (son schéma).
        photoUrls: PHOTOS.slice(0, 4),
        seenSince: '2026-12-01',
        // Ce que la recherche a dit du bien : toutes ses photos.
        snapshot: { source: 'stream_estate', price: 1_550_000, photoUrls: PHOTOS },
      },
    ],
  });

const render = (demo: boolean) =>
  renderToStaticMarkup(
    createElement(
      DemoModeProvider,
      // `children` arrive en troisième argument (règle react/no-children-prop).
      { isDemo: demo } as ComponentProps<typeof DemoModeProvider>,
      createElement(NewcomersSearchPanel, {
        projectId: '33333333-3333-4333-8333-333333333333',
        meetingDate: '2026-11-02T10:00:00.000Z',
        searched: true,
        stored: stored(),
        priceCeiling: 1_590_000,
      }),
    ),
  );

describe('la carte d’un nouveau venu du Point marché', () => {
  it('fait défiler toutes ses photos, pas seulement la première', () => {
    const html = render(false);
    expect(html).toContain('data-testid="newcomer-card"');
    expect(html).toContain('aria-label="Photo suivante"');
    expect(html).toContain('1/6');
    expect(html).toContain(`src="${PHOTOS[0]}"`);
  });

  it('ouvre l’annonce dans un nouvel onglet, sans référent', () => {
    const html = render(false);
    expect(html).toMatch(
      new RegExp(
        `<a href="${LISTING}" target="_blank" rel="noreferrer noopener"[^>]*data-testid="newcomer-listing"[^>]*>Voir l’annonce</a>`,
      ),
    );
  });

  it('jamais pour une annonce de démonstration, qui ne mène à aucun portail (son hôte, M152 B)', () => {
    expect(
      newcomerListingLink('https://annonces.demonstration.invalid/valbonne/val-03'),
    ).toBeNull();
    expect(newcomerListingLink('javascript:alert(1)')).toBeNull();
    expect(newcomerListingLink(LISTING)).toBe(LISTING);
    // L'écran ne décide pas d'après le drapeau de la démo (M114) : une vraie annonce garde son lien.
    expect(render(true)).toContain('Voir l’annonce');
  });

  it('les photos : celles de la recherche, en https seulement, sinon les quatre gardées', () => {
    expect(
      newcomerPhotoUrls({
        photoUrls: PHOTOS.slice(0, 1),
        snapshot: { photoUrls: [...PHOTOS.slice(0, 2), 'http://insecure.example.com/x.jpg', 3] },
      }),
    ).toEqual(PHOTOS.slice(0, 2));
    expect(newcomerPhotoUrls({ photoUrls: PHOTOS.slice(0, 4), snapshot: null })).toEqual(
      PHOTOS.slice(0, 4),
    );
    expect(newcomerPhotoUrls({ photoUrls: PHOTOS.slice(0, 4), snapshot: {} })).toEqual(
      PHOTOS.slice(0, 4),
    );
  });
});
