import 'server-only';

import {
  SOURCE_MIX_KINDS,
  SOURCE_MIX_WINDOW_DAYS,
  summarizeSourceMix,
  type SourceMixAgency,
  type SourceMixKind,
} from '@/features/operations/services/source-mix';
import { readPages } from '@/lib/supabase/read-pages';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Lot I — À APPELER APRÈS `requireOperator` : les lignes de `search_source_mix` des 30 derniers
// jours, toutes agences, lues avec la clé service (la table est fermée au navigateur). Une lecture
// en échec rend null : jamais « aucune recherche » (M98).
export async function getSourceMixReport(
  now: Date = new Date(),
): Promise<SourceMixAgency[] | null> {
  const admin = createServiceRoleClient();
  const since = new Date(now.getTime() - SOURCE_MIX_WINDOW_DAYS * 86_400_000).toISOString();
  const [rows, agencies] = await Promise.all([
    readPages((from, to) =>
      admin
        .from('search_source_mix')
        .select(
          'id, agency_id, kind, stream_called, cost_cents, stream_only, portals_only, both_sources, portals_read',
        )
        .gte('created_at', since)
        .order('id')
        .range(from, to),
    ),
    admin.from('agencies').select('id, name'),
  ]);
  if (rows.error || agencies.error) return null;
  const isKind = (kind: string): kind is SourceMixKind =>
    (SOURCE_MIX_KINDS as readonly string[]).includes(kind);
  return summarizeSourceMix(
    rows.data.flatMap((row) =>
      isKind(row.kind)
        ? [
            {
              agencyId: row.agency_id,
              kind: row.kind,
              streamCalled: row.stream_called,
              costCents: row.cost_cents,
              streamOnly: row.stream_only,
              portalsOnly: row.portals_only,
              both: row.both_sources,
              portalsRead: row.portals_read,
            },
          ]
        : [],
    ),
    new Map((agencies.data ?? []).map((agency) => [agency.id, agency.name])),
  );
}
