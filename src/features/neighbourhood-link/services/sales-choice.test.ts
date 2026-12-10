import { describe, expect, it } from 'vitest';

import clientView from '@/test-fixtures/academia-vue-bien-client.json';
import {
  parseNeighbourhoodBlocks,
  readStoredNeighbourhood,
  type NeighbourhoodSale,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import {
  initialSaleKeys,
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
