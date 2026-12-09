import 'server-only';

import { monthStart, nextMonth } from '@/features/pilotage/services/months';
import type { PilotageCount, PilotageRead } from '@/features/pilotage/types';
import { reportServerError } from '@/lib/app-errors/report-server-error';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Lot L — À APPELER APRÈS `requireOperator` : le seul fichier du pilotage qui parle à la base, par
// la clé de service, et seulement aux deux fonctions qui comptent (`pilotage_counted_agencies`,
// `pilotage_counts`) — jamais une table : « des compteurs seulement » (Jean-Guy, 09/12), garanti
// par un test de garde. Une lecture en échec va au journal (M100) et rend null : jamais « rien à
// compter » (M98).
export async function getPilotage(
  fromMonth: string,
  toMonth: string,
): Promise<PilotageRead | null> {
  const admin = createServiceRoleClient();
  const [agencies, counts] = await Promise.all([
    admin.rpc('pilotage_counted_agencies'),
    admin.rpc('pilotage_counts', {
      p_from: monthStart(fromMonth),
      p_to: monthStart(nextMonth(toMonth)),
    }),
  ]);
  if (agencies.error || counts.error || !agencies.data || !counts.data) {
    await reportServerError('pilotage', agencies.error ?? counts.error ?? 'lecture vide');
    return null;
  }
  // Les types générés disent toutes ces colonnes non nulles ; la base rend pourtant une agence
  // nulle (le total), une valeur nulle (sous le seuil) et des plafonds nuls (non posés).
  return {
    agencies: agencies.data.map((agency) => ({
      id: agency.agency_id,
      name: agency.agency_name,
      searchCapCents: agency.search_cap_cents,
      aiCapCents: agency.ai_cap_cents,
    })),
    counts: counts.data.map((row): PilotageCount => ({
      section: row.section,
      indicator: row.indicator,
      agencyId: row.agency_id,
      month: row.month.slice(0, 7),
      value: row.value == null ? null : Number(row.value),
      sample: row.sample,
    })),
  };
}
