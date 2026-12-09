// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — un prix de vente invraisemblable
// n'est jamais enregistré, ni sur un concurrent (`comparables`) ni dans un constat daté
// (`listing_observations`), quel que soit le portail : à la relecture, on garde le dernier prix
// valable et le prix passe « À vérifier » ; à l'import, la page compte comme lue sans prix. Pur.
//
// Invraisemblable :
//   • moins de 10 000 € ou plus de 100 millions d'euros — aucun bien que l'outil compare ne se vend
//     à ces prix ; c'est ce qui a laissé passer 30 € (l'abonnement d'une autre extension, lu les
//     23/11, 25/11 et 02/12 sur trois annonces SeLoger) ;
//   • à la relecture, un prix qui tombe sous la moitié du dernier prix valable, ou qui dépasse son
//     double : une annonce ne perd pas la moitié de son prix d'un coup, une page mal lue si.

export const MIN_SALE_PRICE = 10_000;
export const MAX_SALE_PRICE = 100_000_000;
export const MAX_PRICE_CHANGE_FACTOR = 2;

export type ImplausiblePriceReason = 'too_low' | 'too_high' | 'jump';

export function isPlausibleSalePrice(price: number | null | undefined): price is number {
  return (
    typeof price === 'number' &&
    Number.isFinite(price) &&
    price >= MIN_SALE_PRICE &&
    price <= MAX_SALE_PRICE
  );
}

// Pourquoi un prix lu est invraisemblable, ou null s'il peut s'enregistrer. Le dernier prix
// valable ne sert de repère que s'il est lui-même vraisemblable : un prix faux déjà enregistré
// n'empêche jamais d'enregistrer le bon.
export function implausibleSalePrice(
  price: number,
  lastValidPrice: number | null = null,
): ImplausiblePriceReason | null {
  if (!Number.isFinite(price) || price < MIN_SALE_PRICE) return 'too_low';
  if (price > MAX_SALE_PRICE) return 'too_high';
  if (isPlausibleSalePrice(lastValidPrice)) {
    if (price * MAX_PRICE_CHANGE_FACTOR < lastValidPrice) return 'jump';
    if (price > lastValidPrice * MAX_PRICE_CHANGE_FACTOR) return 'jump';
  }
  return null;
}
