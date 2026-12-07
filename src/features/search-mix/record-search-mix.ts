import 'server-only';

import type { SourceSplit } from '@/features/competitor-search/services/duplicate-listings';
import { CENTS_PER_ADVERT } from '@/features/search-budget/services/budget';
import { reportServerError } from '@/lib/app-errors/report-server-error';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Lot I (Jean-Guy, 04/12) — d'où viennent les biens proposés, une ligne par recherche
// (`search_source_mix`, migration `mesure_des_sources`) : ce qui dira si l'on peut réduire Stream
// Estate. L'écran tire l'identifiant du clic et le passe aux actions de CE clic ; l'étape Stream
// Estate y ajoute ce qu'elle a facturé (le coût vient toujours du serveur), chaque classement y
// réécrit ses trois comptes, le dernier vaut. Rien de personnel n'y entre. Une écriture qui échoue
// ne retient jamais la recherche : elle va au journal.

export type SearchMixKind = 'competitors' | 'ideal' | 'newcomers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Un identifiant de clic venu du navigateur : un uuid, sinon rien n'est écrit.
export function mixIdOf(value: unknown): string | null {
  return typeof value === 'string' && UUID.test(value) ? value.toLowerCase() : null;
}

const count = (value: number, max: number) =>
  Math.min(max, Math.max(0, Math.round(Number.isFinite(value) ? value : 0)));

export async function recordSearchMix(input: {
  id: string;
  agencyId: string;
  kind: SearchMixKind;
  billed?: number;
  streamVersion?: 'v1' | 'v2';
  split?: SourceSplit;
  portalsRead?: number;
}): Promise<void> {
  const billed = input.billed == null ? null : count(input.billed, 100_000);
  try {
    const { error } = await createServiceRoleClient().rpc('record_search_mix', {
      p_id: input.id,
      p_agency_id: input.agencyId,
      p_kind: input.kind,
      p_billed: billed ?? undefined,
      p_cost_cents: billed == null ? undefined : billed * CENTS_PER_ADVERT,
      p_stream_version: input.streamVersion,
      p_stream_only: input.split ? count(input.split.streamOnly, 1000) : undefined,
      p_portals_only: input.split ? count(input.split.portalsOnly, 1000) : undefined,
      p_both: input.split ? count(input.split.both, 1000) : undefined,
      p_portals_read: input.portalsRead == null ? undefined : count(input.portalsRead, 4),
    });
    if (error) await reportServerError('recordSearchMix', error);
  } catch (error) {
    await reportServerError('recordSearchMix', error);
  }
}
