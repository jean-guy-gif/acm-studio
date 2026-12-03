import type { SupabaseClient } from '@supabase/supabase-js';

import { MANDATE_STAGE_LABELS } from '@/features/mandate-life/types';
import type { Database } from '@/lib/supabase/database.types';

// Lot C — les mandats signés de l'agence qui ne se proposent plus à un acquéreur : sous compromis,
// vendus ou terminés sans vente (comme ceux qu'une offre acceptée tient, M145 A). Le compromis
// tombé, le mandat se propose de nouveau. Une lecture en échec : null, et aucun mandat n'est
// proposé (M98).
export async function getMandatesBeyondSigned(
  supabase: SupabaseClient<Database>,
  agencyId: string,
): Promise<Set<string> | null> {
  const { data, error } = await supabase
    .from('project_meeting_conclusions')
    .select('project_id, compromise_signed_on, deed_signed_on, mandate_ended_on')
    .eq('agency_id', agencyId)
    .eq('outcome', 'signed');
  if (error || !data) return null;
  return new Set(
    data
      .filter((row) => row.compromise_signed_on || row.deed_signed_on || row.mandate_ended_on)
      .map((row) => row.project_id),
  );
}

// Les mandats qui ne se proposent pas : tenus par une offre acceptée, ou au-delà.
export function heldMandates(underOffer: ReadonlySet<string>, beyond: ReadonlySet<string>) {
  return new Set([...underOffer, ...beyond]);
}

// Lot F (Jean-Guy, 03/12) — l'étape de chaque mandat clos, en mots (« Sous compromis », « Vendu par
// l'agence », « Mandat terminé »), et l'acquéreur de son compromis : une visite déjà confirmée d'un
// autre acquéreur porte la mention, dans « Aujourd'hui » et sur Visites, pour que le conseiller
// pense à le prévenir. La règle de `mandateStage` : la vente, puis la fin, puis le compromis. Une
// lecture en échec : null, et aucune mention n'est inventée (M98).
export type ClosedMandate = { label: string; compromiseBuyerId: string | null };

export async function getClosedMandates(
  supabase: SupabaseClient<Database>,
  agencyId: string,
): Promise<Map<string, ClosedMandate> | null> {
  const { data, error } = await supabase
    .from('project_meeting_conclusions')
    .select(
      'project_id, compromise_signed_on, compromise_buyer_id, deed_signed_on, mandate_ended_on',
    )
    .eq('agency_id', agencyId)
    .eq('outcome', 'signed');
  if (error || !data) return null;
  const closed = new Map<string, ClosedMandate>();
  for (const row of data) {
    const label = row.deed_signed_on
      ? MANDATE_STAGE_LABELS.sold
      : row.mandate_ended_on
        ? MANDATE_STAGE_LABELS.ended
        : row.compromise_signed_on
          ? MANDATE_STAGE_LABELS.under_compromise
          : null;
    if (label) {
      closed.set(row.project_id, { label, compromiseBuyerId: row.compromise_buyer_id ?? null });
    }
  }
  return closed;
}
