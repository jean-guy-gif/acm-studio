import type {
  NeighbourhoodSale,
  NeighbourhoodSales,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';

// Lot « Quartier » (Jean-Guy, 10/12) — le conseiller coche les ventes réelles une par une, parmi
// toutes celles qu'Academia a rendues ; les six qu'ACM retenait seul pour l'Étude sont proposées,
// cochées d'avance. Le Live, l'Étude de marché et la synthèse montrent exactement les ventes
// cochées. Pur, sans dépendance : il sert aussi dans le navigateur.

export const PROPOSED_SALES = 6;

// Une vente, reconnue d'une lecture de la vue à l'autre : ses faits publiés, jamais une position
// dans la liste (Academia peut la ranger autrement). Deux ventes identiques en tout se cochent
// ensemble.
export function saleKey(sale: NeighbourhoodSale): string {
  return [
    sale.month,
    sale.price,
    sale.surface ?? '',
    sale.rooms ?? '',
    sale.distance ?? '',
    sale.street ?? '',
  ].join('|');
}

// Les ventes les plus proches du bien : le moins d'écart de pièces, puis de surface, puis la plus
// récente (la règle de l'Étude depuis la M163 A). Rend leurs positions dans la liste.
export function closestSales(
  list: NeighbourhoodSale[],
  subject: { rooms: number | null; surface: number | null },
  kept = PROPOSED_SALES,
): number[] {
  const gap = (value: number | null, own: number | null) =>
    value == null || own == null ? Infinity : Math.abs(value - own);
  return list
    .map((sale, index) => ({ sale, index }))
    .sort(
      (a, b) =>
        gap(a.sale.rooms, subject.rooms) - gap(b.sale.rooms, subject.rooms) ||
        gap(a.sale.surface, subject.surface) - gap(b.sale.surface, subject.surface) ||
        b.sale.month.localeCompare(a.sale.month) ||
        a.index - b.index,
    )
    .slice(0, kept)
    .map((entry) => entry.index);
}

// Toutes les ventes reçues, de la plus ressemblante au bien à la moins ressemblante : l'ordre du
// panneau du conseiller.
export function salesByLikeness(
  list: NeighbourhoodSale[],
  subject: { rooms: number | null; surface: number | null },
): number[] {
  return closestSales(list, subject, list.length);
}

// Les six proposées : leurs clés.
export function proposedSaleKeys(
  list: NeighbourhoodSale[],
  subject: { rooms: number | null; surface: number | null },
): string[] {
  return closestSales(list, subject).map((index) => saleKey(list[index]!));
}

// Les ventes cochées à l'ouverture du panneau : celles du choix enregistré qui sont encore dans la
// vue du jour ; sans choix vente par vente enregistré (aucun choix, ou un choix d'avant ce lot), ou
// si aucune n'y est plus, les six proposées.
export function initialSaleKeys(
  list: NeighbourhoodSale[],
  subject: { rooms: number | null; surface: number | null },
  saved: NeighbourhoodSales | null,
): string[] {
  if (saved?.chosen) {
    const inView = new Set(list.map(saleKey));
    const kept = saved.list.map(saleKey).filter((key) => inView.has(key));
    if (kept.length > 0) return [...new Set(kept)];
  }
  return proposedSaleKeys(list, subject);
}

// Ce que le choix enregistré garde du bloc des ventes : toute la liste reçue, chaque vente marquée
// cochée ou non, et la marque du choix vente par vente (`readStoredNeighbourhood` n'en relit que
// les cochées).
export function storedSalesBlock(
  block: NeighbourhoodSales,
  chosenKeys: ReadonlySet<string>,
): Record<string, unknown> {
  return {
    date: block.date,
    type: block.type,
    rooms: block.rooms,
    surfaceMin: block.surfaceMin,
    surfaceMax: block.surfaceMax,
    since: block.since,
    listRadius: block.listRadius,
    chosenSales: true,
    list: block.list.map((sale) => ({ ...sale, chosen: chosenKeys.has(saleKey(sale)) })),
  };
}

// À l'ouverture du panneau : les ventes cochées à l'écran, et celles que le choix enregistré montre
// déjà au vendeur (ce qui diffère est « à enregistrer »). Un choix d'avant ce lot (le bloc entier,
// sans choix vente par vente) montre toutes les ventes au Live : tant que le Live n'a pas commencé,
// les six proposées sont cochées mais rien n'est encore enregistré ainsi ; le Live commencé, l'écran
// dit ce que le vendeur a vu, toutes les ventes.
export function openingSales(input: {
  list: NeighbourhoodSale[];
  subject: { rooms: number | null; surface: number | null };
  saved: NeighbourhoodSales | null;
  locked: boolean;
}): { chosen: string[]; saved: string[]; legacy: boolean } {
  const { list, subject, saved, locked } = input;
  if (!saved) {
    const proposed = proposedSaleKeys(list, subject);
    return { chosen: proposed, saved: proposed, legacy: false };
  }
  if (!saved.chosen) {
    if (locked) {
      const all = [...new Set(list.map(saleKey))];
      return { chosen: all, saved: all, legacy: true };
    }
    return { chosen: proposedSaleKeys(list, subject), saved: [], legacy: true };
  }
  return {
    chosen: initialSaleKeys(list, subject, saved),
    saved: [...new Set(saved.list.map(saleKey))],
    legacy: false,
  };
}
