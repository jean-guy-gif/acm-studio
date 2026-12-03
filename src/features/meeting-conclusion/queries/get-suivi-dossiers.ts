import { parseObjections } from '@/features/meeting-conclusion/services/objections';
import { toMandateLife } from '@/features/mandate-life/services/mandate-row';
import { amendedPrice, getAmendedPrices } from '@/features/mandate-life/queries/amended-prices';
import { displayCommune } from '@/features/competitor-search/utils/arrondissements';
import 'server-only';

import type { PreparationProperty } from '@/features/projects/queries/get-preparation-dossiers';
import type { Project } from '@/features/projects/types';
import {
  isFollowUpMotive,
  isMandateType,
  type MeetingConclusion,
} from '@/features/meeting-conclusion/types';
import { getProfile } from '@/lib/auth/get-profile';
import { createClient } from '@/lib/supabase/server';

// Mission 53 §4 — le Suivi : les dossiers CONCLUS (status 'meeting_completed'). Deux
// issues, signé / à relancer, portées par la conclusion. La carte lit le bien, le prix
// convenu, les quatre chiffres figés et le motif — le DÉTAIL vit ici. Aucune valeur
// inventée : un dossier conclu sans conclusion serait incohérent (garde transactionnelle
// à l'écriture), mais on tolère `conclusion: null` à la lecture sans rien inventer.
export type SuiviDossier = {
  project: Project;
  property: PreparationProperty | null;
  conclusion: MeetingConclusion | null;
};

// Retourne TOUT le Suivi (status 'meeting_completed'). Le filtre par issue et le
// rapprochement acheteur portent sur cet ensemble complet — le filtrage est une opération
// PURE et testable (filterSuiviByIssue), pas une requête de plus.
export async function getSuiviDossiers(): Promise<SuiviDossier[]> {
  const profile = await getProfile();
  if (!profile) {
    return [];
  }

  const supabase = await createClient();
  const agencyId = profile.agency_id;

  const { data: projects } = await supabase
    .from('projects')
    .select(
      'id, seller_name, seller_email, seller_phone, status, created_at, updated_at, advisor_id, agency_id, live_rhythm, live_started_at, live_ended_at, is_example',
    )
    .eq('agency_id', agencyId)
    .eq('status', 'meeting_completed')
    .order('updated_at', { ascending: false });

  const list = projects ?? [];
  if (list.length === 0) {
    return [];
  }

  const ids = list.map((p) => p.id);
  const [propertiesRes, conclusionsRes, revisedRes, amended] = await Promise.all([
    supabase
      .from('subject_properties')
      .select('project_id, property_type, rooms_count, surface_area, city, postal_code')
      .in('project_id', ids)
      .eq('agency_id', agencyId),
    supabase
      .from('project_meeting_conclusions')
      .select(
        'project_id, commercialization_price, frozen_market_computed, frozen_advisor_analysis, frozen_advisor_price, frozen_seller_perceived_price, frozen_launch_readiness_first, frozen_launch_readiness_last, frozen_launch_readiness_missing, outcome, follow_up_reason, follow_up_motive, follow_up_motive_detail, next_follow_up_on, objections, objection_note, mandate_type, signed_at, concluded_at, outcome_changed_at, mandate_ends_on, mandate_tacit_renewal, compromise_signed_on, deed_planned_on, sale_buyer_origin, compromise_buyer_id, deed_signed_on, sale_price, mandate_ended_on',
      )
      .in('project_id', ids)
      .eq('agency_id', agencyId),
    // Mission 94 — le prix reformulé par le vendeur, figé dans le résumé du Live.
    supabase
      .from('live_seller_summary')
      .select('project_id, seller_revised_property_price, buyers_shown_count')
      .in('project_id', ids)
      .eq('agency_id', agencyId),
    // Lot C (question 15) — le prix du mandat après ses avenants (le rapprochement, les biens de
    // l'agence d'une sélection) ; illisibles, le prix n'est pas connu (M98).
    getAmendedPrices(supabase, agencyId, ids),
  ]);
  const revisedByProject = new Map(
    (revisedRes.data ?? []).map((row) => [row.project_id, row.seller_revised_property_price]),
  );
  // Mission 133 — les acquéreurs prêts montrés au rendez-vous.
  const buyersShownByProject = new Map(
    (revisedRes.data ?? []).map((row) => [row.project_id, row.buyers_shown_count]),
  );

  const propertyByProject = new Map<string, PreparationProperty>();
  for (const row of propertiesRes.data ?? []) {
    propertyByProject.set(row.project_id, {
      propertyType: row.property_type,
      roomsCount: row.rooms_count,
      surfaceArea: row.surface_area,
      // Mission 99 — « Paris 15e » : l'arrondissement se lit dans le code postal.
      city: displayCommune(row.city, row.postal_code),
    });
  }

  const conclusionByProject = new Map<string, MeetingConclusion>();
  for (const row of conclusionsRes.data ?? []) {
    conclusionByProject.set(row.project_id, {
      marketComputed: row.frozen_market_computed,
      advisorAnalysis: row.frozen_advisor_analysis,
      advisorPrice: row.frozen_advisor_price,
      commercializationPrice: row.commercialization_price,
      sellerPerceivedPrice: row.frozen_seller_perceived_price,
      sellerRevisedPrice: revisedByProject.get(row.project_id) ?? null,
      buyersShownCount: buyersShownByProject.get(row.project_id) ?? null,
      launchReadinessFirst: row.frozen_launch_readiness_first,
      launchReadinessLast: row.frozen_launch_readiness_last,
      launchReadinessMissing: row.frozen_launch_readiness_missing,
      outcome: (row.outcome as MeetingConclusion['outcome']) ?? null,
      followUpReason: row.follow_up_reason,
      followUpMotive: isFollowUpMotive(row.follow_up_motive) ? row.follow_up_motive : null,
      followUpMotiveDetail: row.follow_up_motive_detail,
      nextFollowUpOn: row.next_follow_up_on,
      objections: parseObjections(row.objections),
      objectionNote: row.objection_note,
      mandateType: isMandateType(row.mandate_type) ? row.mandate_type : null,
      signedAt: row.signed_at,
      concludedAt: row.concluded_at,
      outcomeChangedAt: row.outcome_changed_at,
      // Lot C — la vie du mandat, relue par liste d'autorisation.
      life: toMandateLife(row),
      mandatePrice:
        row.outcome === 'signed' && amended
          ? amendedPrice(row.commercialization_price, row.project_id, amended)
          : undefined,
      mandatePriceUnread: row.outcome === 'signed' && amended == null,
    });
  }

  return list.map((project) => ({
    project: project as Project,
    property: propertyByProject.get(project.id) ?? null,
    conclusion: conclusionByProject.get(project.id) ?? null,
  }));
}
