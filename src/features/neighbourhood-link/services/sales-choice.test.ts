import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import clientView from '@/test-fixtures/academia-vue-bien-client.json';
import {
  forLiveScreens,
  parseNeighbourhoodBlocks,
  readStoredNeighbourhood,
  type NeighbourhoodSale,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import {
  initialSaleKeys,
  openingSales,
  proposedSaleKeys,
  PROPOSED_SALES,
  saleKey,
  salesByLikeness,
  storedSalesBlock,
} from '@/features/neighbourhood-link/services/sales-choice';

// Lot « Quartier » (Jean-Guy, 10/12) — les ventes réelles cochées une par une : les six les plus
// ressemblantes proposées, le choix gardé vente par vente, et le Live, l'Étude et la synthèse qui
// ne relisent que les ventes cochées.
const block = parseNeighbourhoodBlocks(clientView)!.ventes!;
const subject = { rooms: 5, surface: 135 };
const sale = (over: Partial<NeighbourhoodSale>): NeighbourhoodSale => ({
  ...block.list[0]!,
  ...over,
});

describe('les ventes proposées', () => {
  it('les six plus ressemblantes : pièces, puis surface, puis la plus récente', () => {
    const list = [
      sale({ month: '2024-01', rooms: 3, surface: 135, price: 1 }),
      sale({ month: '2023-01', rooms: 5, surface: 150, price: 2 }),
      sale({ month: '2022-01', rooms: 5, surface: 136, price: 3 }),
      sale({ month: '2025-01', rooms: 5, surface: 136, price: 4 }),
    ];
    expect(salesByLikeness(list, subject)).toEqual([3, 2, 1, 0]);
    expect(proposedSaleKeys(list, subject)).toHaveLength(4);
    expect(proposedSaleKeys(block.list, subject)).toHaveLength(
      Math.min(PROPOSED_SALES, block.list.length),
    );
  });

  it('une vente se reconnaît à ses faits, jamais à sa place dans la liste', () => {
    const reversed = [...block.list].reverse();
    expect(new Set(proposedSaleKeys(reversed, subject))).toEqual(
      new Set(proposedSaleKeys(block.list, subject)),
    );
    expect(saleKey(sale({ street: null }))).not.toBe(saleKey(sale({ street: 'Rue A' })));
  });
});

describe('le choix enregistré', () => {
  const chosen = new Set([saleKey(block.list[1]!), saleKey(block.list[4]!)]);
  const stored = { ventes: storedSalesBlock(block, chosen) };

  it('garde toute la liste reçue, chaque vente marquée, et ne relit que les cochées', () => {
    expect(stored.ventes.chosenSales).toBe(true);
    expect((stored.ventes.list as unknown[]).length).toBe(block.list.length);
    const reread = readStoredNeighbourhood(stored)!.ventes!;
    expect(reread.chosen).toBe(true);
    expect(reread.list.map(saleKey)).toEqual([...chosen]);
    expect(reread.received).toBe(block.list.length);
    expect(reread.receivedPrices).toEqual({
      low: Math.min(...block.list.map((s) => s.price)),
      high: Math.max(...block.list.map((s) => s.price)),
    });
  });

  it('un choix d’avant ce lot (le bloc entier) se relit comme avant : toutes les ventes', () => {
    const before = readStoredNeighbourhood({ ventes: { ...block, chosen: undefined } })!.ventes!;
    expect(before.chosen).toBe(false);
    expect(before.list).toHaveLength(block.list.length);
  });

  it('à l’ouverture : les ventes du choix encore dans la vue, sinon les six proposées', () => {
    const saved = readStoredNeighbourhood(stored)!.ventes!;
    expect(initialSaleKeys(block.list, subject, saved)).toEqual([...chosen]);
    expect(initialSaleKeys(block.list, subject, null)).toEqual(
      proposedSaleKeys(block.list, subject),
    );
    const gone = { ...saved, list: [sale({ month: '1999-01', price: 7 })] };
    expect(initialSaleKeys(block.list, subject, gone)).toEqual(
      proposedSaleKeys(block.list, subject),
    );
  });
});

describe('à l’ouverture du panneau', () => {
  const proposed = proposedSaleKeys(block.list, subject);
  const legacy = readStoredNeighbourhood({ ventes: { ...block, chosen: undefined } })!.ventes!;

  it('sans choix : les proposées cochées, rien à enregistrer pour les ventes', () => {
    expect(openingSales({ list: block.list, subject, saved: null, locked: false })).toEqual({
      chosen: proposed,
      saved: proposed,
      legacy: false,
    });
  });

  it('un choix d’avant ce lot, Live pas commencé : les proposées cochées, à enregistrer', () => {
    // Le vendeur verrait toutes les ventes : l'écran ne dit pas « enregistré » pour six.
    expect(openingSales({ list: block.list, subject, saved: legacy, locked: false })).toEqual({
      chosen: proposed,
      saved: [],
      legacy: true,
    });
  });

  it('un choix d’avant ce lot, Live commencé : ce que le vendeur a vu, toutes les ventes', () => {
    const opening = openingSales({ list: block.list, subject, saved: legacy, locked: true });
    expect(opening.legacy).toBe(true);
    expect(opening.chosen).toHaveLength(new Set(block.list.map(saleKey)).size);
    expect(opening.saved).toEqual(opening.chosen);
  });

  it('un choix vente par vente : relu tel quel ; une vente sortie de la vue reste « montrée »', () => {
    const chosen = new Set([saleKey(block.list[2]!)]);
    const saved = readStoredNeighbourhood({ ventes: storedSalesBlock(block, chosen) })!.ventes!;
    expect(openingSales({ list: block.list, subject, saved, locked: false })).toEqual({
      chosen: [...chosen],
      saved: [...chosen],
      legacy: false,
    });
    const today = block.list.filter((_, i) => i !== 2);
    const opening = openingSales({ list: today, subject, saved, locked: false });
    expect(opening.chosen).toEqual(proposedSaleKeys(today, subject));
    expect(opening.saved).toEqual([...chosen]);
  });
});

describe('le Live ne reçoit que les ventes cochées', () => {
  it('jamais les prix extrêmes de toutes les ventes reçues dans le navigateur', () => {
    const chosen = new Set([saleKey(block.list[0]!)]);
    const stored = readStoredNeighbourhood({ ventes: storedSalesBlock(block, chosen) });
    expect(stored.ventes!.receivedPrices).not.toBeNull();
    const live = forLiveScreens(stored);
    expect(live.ventes!.receivedPrices).toBeNull();
    expect(live.ventes!.list).toHaveLength(1);
    const page = readFileSync(
      join(process.cwd(), 'src/app/(stage)/live/[projectId]/page.tsx'),
      'utf8',
    );
    expect(page).toMatch(/quartier=\{quartier\.snapshot \? forLiveScreens\(/);
  });
});
