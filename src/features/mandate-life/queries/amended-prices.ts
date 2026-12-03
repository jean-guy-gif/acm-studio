import type { SupabaseClient } from '@supabase/supabase-js';

import { getMandateAmendments } from '@/features/mandate-life/queries/get-mandate-amendments';
import { mandatePrice } from '@/features/mandate-life/services/mandate-price';
import type { Database } from '@/lib/supabase/database.types';

// Lot C (question 15) — le prix d'un mandat aujourd'hui : celui de son dernier avenant de baisse,
// sinon le prix à la signature. Il se lit partout où le prix du mandat se lit aujourd'hui (la
// boucle, « Proposer ce bien », le rapprochement, une sélection neuve, l'offre et le bon de visite
// pré-remplis, la fiche complète, le courrier de prospection, le prochain Point marché), jamais
// dans ce qui est figé (la synthèse, l'Étude, le Live, la conclusion, les Points marché écrits,
// les sélections et les offres signées). Une lecture des avenants en échec : null, jamais « aucun
// avenant » (M98).

export type AmendedPrices = ReadonlyMap<string, number>;

export async function getAmendedPrices(
  supabase: SupabaseClient<Database>,
  agencyId: string,
  projectIds: readonly string[],
): Promise<AmendedPrices | null> {
  const amendments = await getMandateAmendments(supabase, agencyId, [...new Set(projectIds)]);
  if (!amendments) return null;
  const prices = new Map<string, number>();
  for (const [projectId, list] of amendments) {
    const last = mandatePrice(null, list).lastAmendment;
    if (last) prices.set(projectId, last.price);
  }
  return prices;
}

// Le prix du mandat : le dernier avenant s'il y en a un, sinon le prix à la signature.
export function amendedPrice(
  signedPrice: number | null,
  projectId: string,
  prices: AmendedPrices,
): number | null {
  return prices.get(projectId) ?? signedPrice;
}
