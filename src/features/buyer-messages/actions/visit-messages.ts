'use server';

import { spokenLanguage } from '@/lib/client-language';
import { clientTexts, textLanguage } from '@/lib/client-texts';
import {
  TEMPLATES,
  propertyKind,
  visitBuyerMessage,
  visitRequestSellerMessage,
  visitSellerMessage,
} from '@/features/buyer-messages/messages';
import { upcomingProposals } from '@/features/buyer-deck/services/visit-proposals';
import { mandateClosed } from '@/features/mandate-life/services/mandate-stage';
import { toVisitRequest } from '@/features/buyer-presentation/services/visit-request-row';
import { getProfile } from '@/lib/auth/get-profile';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Mission 139 — après « Visite faite », les deux messages prêts, modifiables à l'écran : à
// l'acquéreur, dans sa langue (aux coordonnées de sa fiche) ; au vendeur, pour un bien de l'agence
// seulement, en français (aux coordonnées du dossier), sans le nom de l'acquéreur. L'outil n'envoie
// rien ; tout est relu ici, dans l'agence de l'appelant.

export type VisitMessage = {
  message: string;
  phone: string | null;
  email: string | null;
  // L'objet de l'e-mail, dans la langue du destinataire.
  subject: string;
};
export type PreparedVisitMessages =
  { ok: true; buyer: VisitMessage; seller: VisitMessage | null } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Le libellé neutre (« Maison · 5 pièces · 140 m² · Mougins ») : le type en tête, la commune en
// dernier — jamais un titre ni une adresse (M107).
function propertyOfLabel(label: string): {
  kind: ReturnType<typeof propertyKind>;
  city: string | null;
} {
  const parts = label
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1]! : null;
  return {
    kind: propertyKind(parts[0]),
    // Une commune ne commence pas par un chiffre (« 140 m² », « 5 pièces »).
    city: last && !/^\d/.test(last) ? last : null,
  };
}

export async function prepareVisitMessages(requestId: unknown): Promise<PreparedVisitMessages> {
  const profile = await getProfile();
  if (!profile || profile.removed_at) return { ok: false, error: 'Vous devez être connecté.' };
  if (typeof requestId !== 'string' || !UUID.test(requestId)) {
    return { ok: false, error: 'Visite introuvable.' };
  }
  const admin = createServiceRoleClient();
  const { data } = await admin
    .from('buyer_visit_requests')
    .select(
      '*, buyers!inner(name, language, phone, email, archived_at), buyer_selection_items!inner(label, source, reference)',
    )
    .eq('id', requestId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (!data) return { ok: false, error: 'Visite introuvable.' };
  const visit = toVisitRequest(data);
  const buyer = data.buyers as unknown as {
    name: string;
    language: string;
    phone: string | null;
    email: string | null;
    archived_at: string | null;
  };
  const item = data.buyer_selection_items as unknown as {
    label: string;
    source: string;
    reference: string;
  };
  if (buyer.archived_at || !visit.visitedAt || !visit.report || !visit.report.nextStep) {
    return { ok: false, error: 'Le compte rendu de cette visite n’est pas encore noté.' };
  }
  const report = { ...visit.report, nextStep: visit.report.nextStep };
  const buyerMessage: VisitMessage = {
    message: visitBuyerMessage({
      language: spokenLanguage(buyer.language),
      buyerName: buyer.name,
      property: propertyOfLabel(item.label),
      visitedAt: visit.visitedAt,
      report,
      advisorFirstName: profile.first_name,
    }),
    phone: buyer.phone,
    email: buyer.email,
    subject: TEMPLATES[spokenLanguage(buyer.language)].subjects.visit,
  };
  // Le vendeur : un bien de l'agence (son dossier), jamais un concurrent ni une annonce.
  let seller: VisitMessage | null = null;
  if (item.source === 'project' && UUID.test(item.reference)) {
    const { data: project } = await admin
      .from('projects')
      .select('seller_name, seller_phone, seller_email, language')
      .eq('id', item.reference)
      .eq('agency_id', profile.agency_id)
      // Un dossier supprimé (archivé, M93) ne reçoit plus rien.
      .neq('status', 'archived')
      .maybeSingle();
    if (project) {
      seller = {
        message: visitSellerMessage({
          sellerName: project.seller_name,
          visitedAt: visit.visitedAt,
          report,
          advisorFirstName: profile.first_name,
          language: textLanguage(spokenLanguage(project.language)),
        }),
        phone: project.seller_phone,
        email: project.seller_email,
        subject: clientTexts(spokenLanguage(project.language)).sellerVisit.subject,
      };
    }
  }
  return { ok: true, buyer: buyerMessage, seller };
}

// Lot K (07/12) — « Proposer une visite au vendeur », sur la visite d'un bien de l'agence pas encore
// faite : un message prêt au vendeur, dans la langue de son dossier, à ses coordonnées, avec les
// jours et heures que l'acquéreur propose (à venir seulement) puis ses créneaux ; jamais le nom de
// l'acquéreur, son budget ni ses notes (M139). L'outil n'envoie rien ; tout est relu ici, dans
// l'agence de l'appelant.
export type PreparedSellerRequest =
  { ok: true; seller: VisitMessage; projectId: string } | { ok: false; error: string };

export async function prepareSellerVisitRequest(
  requestId: unknown,
): Promise<PreparedSellerRequest> {
  const profile = await getProfile();
  if (!profile || profile.removed_at) return { ok: false, error: 'Vous devez être connecté.' };
  if (typeof requestId !== 'string' || !UUID.test(requestId)) {
    return { ok: false, error: 'Visite introuvable.' };
  }
  const admin = createServiceRoleClient();
  const { data } = await admin
    .from('buyer_visit_requests')
    .select('*, buyers!inner(archived_at), buyer_selection_items!inner(source, reference)')
    .eq('id', requestId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (!data) return { ok: false, error: 'Visite introuvable.' };
  const visit = toVisitRequest(data);
  const buyer = data.buyers as unknown as { archived_at: string | null };
  const item = data.buyer_selection_items as unknown as { source: string; reference: string };
  if (buyer.archived_at || visit.cancelledAt || visit.visitedAt) {
    return { ok: false, error: 'Cette visite n’est plus à organiser.' };
  }
  // Le vendeur : un bien de l'agence (son dossier), jamais un concurrent ni une annonce.
  if (item.source !== 'project' || !UUID.test(item.reference)) {
    return { ok: false, error: 'Ce bien n’est pas un mandat de l’agence.' };
  }
  const { data: project } = await admin
    .from('projects')
    .select('id, seller_name, seller_phone, seller_email, language')
    .eq('id', item.reference)
    .eq('agency_id', profile.agency_id)
    // Un dossier supprimé (archivé, M93) ne reçoit plus rien.
    .neq('status', 'archived')
    .maybeSingle();
  if (!project) return { ok: false, error: 'Le dossier du vendeur est introuvable.' };
  // Un mandat signé, relu en base (M145 A) ; sous compromis, vendu ou terminé, plus de visite à
  // proposer au vendeur, sauf pour l'acquéreur de son compromis (lot D, lot F ; relecteur, 08/12).
  const { data: conclusion, error: conclusionError } = await admin
    .from('project_meeting_conclusions')
    .select('outcome, compromise_signed_on, compromise_buyer_id, deed_signed_on, mandate_ended_on')
    .eq('project_id', project.id)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (conclusionError)
    return { ok: false, error: 'Le mandat n’a pas pu être relu\u00a0: réessayez.' };
  if (conclusion?.outcome !== 'signed') {
    return { ok: false, error: 'Ce bien n’est pas un mandat signé de l’agence.' };
  }
  const closed = mandateClosed({
    compromiseSignedOn: conclusion.compromise_signed_on,
    deedSignedOn: conclusion.deed_signed_on,
    endedOn: conclusion.mandate_ended_on,
  });
  if (closed && conclusion.compromise_buyer_id !== visit.buyerId) {
    return {
      ok: false,
      error:
        'Ce mandat est sous compromis, vendu ou terminé\u00a0: pas de visite à proposer au vendeur.',
    };
  }
  const language = textLanguage(spokenLanguage(project.language));
  return {
    ok: true,
    projectId: project.id,
    seller: {
      message: visitRequestSellerMessage({
        sellerName: project.seller_name,
        proposals: upcomingProposals(visit.proposedMoments ?? []),
        availability: visit.availability,
        advisorFirstName: profile.first_name,
        language,
      }),
      phone: project.seller_phone,
      email: project.seller_email,
      subject: clientTexts(language).sellerVisitRequest.subject,
    },
  };
}
