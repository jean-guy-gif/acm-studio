import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/supabase/database.types';

// Lot E (Jean-Guy, 03/12) — le vendeur du mandat de chaque bien proposé dans la saisie d'une offre
// déjà faite (« Mandat de M. et Mme Delmas ») : lu seulement quand la saisie est ouverte. Une
// lecture en échec rend une carte vide : le bien se dit « Mandat de l'agence », jamais un faux nom.
export async function getCandidateSellers(
  supabase: SupabaseClient<Database>,
  agencyId: string,
  itemIds: readonly string[],
): Promise<Map<string, string>> {
  const sellers = new Map<string, string>();
  if (itemIds.length === 0) return sellers;
  const { data: items, error } = await supabase
    .from('buyer_selection_items')
    .select('id, reference')
    .eq('agency_id', agencyId)
    .eq('source', 'project')
    .in('id', [...new Set(itemIds)]);
  if (error || !items || items.length === 0) return sellers;
  const { data: projects, error: projectError } = await supabase
    .from('projects')
    .select('id, seller_name')
    .eq('agency_id', agencyId)
    .in('id', [...new Set(items.map((item) => item.reference))]);
  if (projectError || !projects) return sellers;
  const nameOf = new Map(projects.map((project) => [project.id, project.seller_name]));
  for (const item of items) {
    const name = nameOf.get(item.reference);
    if (name) sellers.set(item.id, name);
  }
  return sellers;
}
