import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import {
  OUTSIDE_OFFER_ANSWERS,
  type OutsideOffer,
  type OutsideOfferAnswer,
  type OutsideOfferSource,
} from '@/features/outside-offer/types';
import type { Database } from '@/lib/supabase/database.types';

// Lot E — les offres déjà faites de l'agence (ou de quelques fiches), avec le bien de la sélection
// qu'elles portent ; null si la lecture échoue : jamais « aucune offre » (M98).
export async function getOutsideOffers(
  supabase: SupabaseClient<Database>,
  agencyId: string,
  buyerIds?: readonly string[],
): Promise<OutsideOffer[] | null> {
  if (buyerIds && buyerIds.length === 0) return [];
  let query = supabase
    .from('buyer_outside_offers')
    .select(
      'id, buyer_id, price, offered_on, answer, answered_on, created_at, buyers(name, status), buyer_selection_items(id, source, reference, label)',
    )
    .eq('agency_id', agencyId);
  if (buyerIds) query = query.in('buyer_id', [...buyerIds]);
  const { data, error } = await query;
  if (error) return null;
  return (data ?? []).flatMap((row): OutsideOffer[] => {
    const item = row.buyer_selection_items as unknown as {
      id: string;
      source: string;
      reference: string;
      label: string;
    } | null;
    const buyer = row.buyers as unknown as { name?: string; status?: string } | null;
    if (!item || !['project', 'competitor', 'listing'].includes(item.source)) return [];
    if (!(OUTSIDE_OFFER_ANSWERS as readonly string[]).includes(row.answer)) return [];
    return [
      {
        id: row.id,
        buyerId: row.buyer_id,
        buyerName: buyer?.name ?? null,
        buyerStatus: buyer?.status ?? null,
        itemId: item.id,
        itemLabel: item.label,
        itemSource: item.source as OutsideOfferSource,
        itemReference: item.reference,
        price: Number(row.price),
        offeredOn: row.offered_on,
        answer: row.answer as OutsideOfferAnswer,
        answeredOn: row.answered_on,
        createdAt: row.created_at,
      },
    ];
  });
}
