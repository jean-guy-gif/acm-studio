import { describe, expect, it } from 'vitest';

import { normalizeListingData } from '@/features/comparable-import/services/normalize-listing-data';
import type { ExtractedParts } from '@/features/comparable-import/services/extract-listing-data';
import {
  implausibleSalePrice,
  isPlausibleSalePrice,
} from '@/features/comparable-import/services/sale-price-guard';
import {
  parseSearchSnapshot,
  snapshotToComparableInput,
} from '@/features/competitor-search/services/search-snapshot';
import { priceRefreshSummary } from '@/features/competitor-refresh/services/price-refresh';

// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — un prix de vente invraisemblable
// n'est jamais enregistré, quel que soit le portail.

describe('un prix de vente vraisemblable', () => {
  it('entre 10 000 € et 100 millions d’euros', () => {
    expect(isPlausibleSalePrice(30)).toBe(false);
    expect(isPlausibleSalePrice(9_999)).toBe(false);
    expect(isPlausibleSalePrice(10_000)).toBe(true);
    expect(isPlausibleSalePrice(1_660_000)).toBe(true);
    expect(isPlausibleSalePrice(100_000_000)).toBe(true);
    expect(isPlausibleSalePrice(100_000_001)).toBe(false);
    expect(isPlausibleSalePrice(null)).toBe(false);
    expect(isPlausibleSalePrice(Number.NaN)).toBe(false);
  });

  it('à la relecture, ni sous la moitié ni au-dessus du double du dernier prix valable', () => {
    expect(implausibleSalePrice(30, 450_000)).toBe('too_low');
    expect(implausibleSalePrice(224_999, 450_000)).toBe('jump');
    expect(implausibleSalePrice(225_000, 450_000)).toBeNull();
    expect(implausibleSalePrice(900_000, 450_000)).toBeNull();
    expect(implausibleSalePrice(900_001, 450_000)).toBe('jump');
    expect(implausibleSalePrice(420_000, 450_000)).toBeNull();
    expect(implausibleSalePrice(420_000)).toBeNull();
  });

  it('un prix faux déjà enregistré n’empêche jamais d’enregistrer le bon', () => {
    expect(implausibleSalePrice(450_000, 30)).toBeNull();
  });
});

const parts = (prices: Array<number | undefined>, extra: Partial<ExtractedParts> = {}) =>
  ({
    portal: { price: prices[0] },
    jsonLd: { price: prices[1] },
    openGraph: { price: prices[2] },
    html: { price: prices[3] },
    embeddedPhotoUrls: [],
    embeddedDescription: null,
    listingPublishedAt: null,
    visibleDescription: null,
    visibleFeatures: [],
    ...extra,
  }) as ExtractedParts;
const LISTING = 'https://www.seloger.com/annonces/achat/maison/biot-06/264420733.htm';

describe('la lecture d’une annonce ne retient jamais un prix invraisemblable', () => {
  it('seul prix de la page : aucun prix retenu, et l’appelant le sait', () => {
    const result = normalizeListingData(
      parts([undefined, undefined, undefined, 30]),
      LISTING,
      'SeLoger',
    );
    expect(result.data.price).toBeNull();
    expect(result.implausiblePrice).toBe(30);
  });

  it('à côté d’un prix vraisemblable : celui-là, quel que soit son rang', () => {
    const result = normalizeListingData(parts([30, 1_660_000]), LISTING, 'SeLoger');
    expect(result.data.price).toBe(1_660_000);
    expect(result.implausiblePrice).toBeNull();
  });

  it('une page sans prix : ni prix ni prix invraisemblable', () => {
    const result = normalizeListingData(parts([]), LISTING, 'SeLoger');
    expect(result.data.price).toBeNull();
    expect(result.implausiblePrice).toBeNull();
  });
});

describe('ce que la recherche a dit d’un bien ne crée jamais un concurrent à un prix invraisemblable', () => {
  const snapshot = (price: number) => parseSearchSnapshot({ source: 'portal', price })!;
  it('30 € : pas de concurrent, le bien reste en attente', () => {
    const url = new URL(LISTING);
    expect(snapshotToComparableInput(snapshot(30), url)).toBeNull();
    expect(snapshotToComparableInput(snapshot(1_660_000), url)?.price).toBe(1_660_000);
  });
});

describe('le résumé de la relecture', () => {
  it('dit le prix invraisemblable, gardé à vérifier', () => {
    expect(
      priceRefreshSummary([
        { status: 'unchanged', price: 450_000 },
        { status: 'implausible', price: 450_000 },
      ]),
    ).toBe('1 annonce relue · 1 prix invraisemblable : ancien prix gardé, à vérifier');
  });
});
