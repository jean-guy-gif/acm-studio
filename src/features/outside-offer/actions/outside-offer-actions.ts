'use server';

import { revalidatePath } from 'next/cache';

import { heldOffers } from '@/features/buyers/services/proposable';
import {
  COMPROMISE_HOLDS_BUYER,
  getBuyerCompromise,
} from '@/features/mandate-life/queries/get-buyer-compromise';
import { getMandatesBeyondSigned } from '@/features/mandate-life/queries/get-mandates-beyond-signed';
import { parisDay } from '@/features/meeting-conclusion/services/follow-up-contacts';
import {
  parseOutsideOffer,
  parseOutsideOfferAnswer,
} from '@/features/outside-offer/services/outside-offer-input';
import { getAgencyOfferAnswers } from '@/features/purchase-offer/queries/get-offer-answers';
import { getProfile } from '@/lib/auth/get-profile';
import { recordAppError } from '@/lib/app-errors/record';
import { buyerDateLabel } from '@/features/buyers/services/buyer-criteria';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Lot E (Jean-Guy, 03/12) — « Noter une offre déjà faite » : une offre faite avec le modèle de
// l'agence, en dehors d'ACM. Tout est relu au serveur (M43) : la fiche de l'agence, pas archivée ;
// le bien, d'une de ses sélections, pas retiré ; le prix et les dates. Acceptée, sur un mandat de
// l'agence : refusée si le mandat porte déjà une offre acceptée d'un autre acquéreur (la règle de
// `heldOffers`, M145 A, offres signées et déjà faites ensemble), ou s'il est sous compromis, vendu
// ou terminé (lot C). Rien n'est produit ; la base pose « Sous offre » (son déclencheur).

export type OutsideOfferResult = { ok: true } | { ok: false; error: string };

const NOT_CONNECTED = 'Vous devez être connecté.';
const NOT_FOUND = 'Cette fiche acquéreur n’existe plus.';
const UNREAD = 'Les offres du mandat n’ont pas pu être lues\u00a0: réessayez.';

type Admin = ReturnType<typeof createServiceRoleClient>;

async function activeProfile() {
  const profile = await getProfile();
  return profile && !profile.removed_at ? profile : null;
}

const formValues = (formData: FormData): Record<string, unknown> =>
  Object.fromEntries(
    ['itemId', 'price', 'offeredOn', 'answer', 'answeredOn'].map((key) => [key, formData.get(key)]),
  );

async function ownBuyer(admin: Admin, buyerId: string, agencyId: string) {
  const { data, error } = await admin
    .from('buyers')
    .select('id')
    .eq('id', buyerId)
    .eq('agency_id', agencyId)
    .is('archived_at', null)
    .maybeSingle();
  return error || !data ? null : data;
}

// Le bien : une ligne d'une sélection de CET acquéreur, de l'agence, pas retirée.
async function ownItem(admin: Admin, itemId: string, buyerId: string, agencyId: string) {
  const { data, error } = await admin
    .from('buyer_selection_items')
    .select('id, source, reference, removed_at, buyer_selections!inner(buyer_id)')
    .eq('id', itemId)
    .eq('agency_id', agencyId)
    .maybeSingle();
  if (error || !data || data.removed_at) return null;
  const selection = data.buyer_selections as unknown as { buyer_id: string } | null;
  return selection?.buyer_id === buyerId ? data : null;
}

// Acceptée sur un mandat de l'agence : le mandat ne porte pas déjà l'offre acceptée d'un autre
// acquéreur, et il n'est ni sous compromis, ni vendu, ni terminé. Une lecture en échec refuse
// (M98) : jamais lue comme « aucune offre ».
async function acceptedOfferRefusal(
  admin: Admin,
  agencyId: string,
  item: { source: string; reference: string },
  buyerId: string,
): Promise<string | null> {
  if (item.source !== 'project') return null;
  // L'une après l'autre (le faux client des tests suit la dernière table lue).
  const beyond = await getMandatesBeyondSigned(admin, agencyId);
  const answers = await getAgencyOfferAnswers(admin, agencyId);
  if (beyond == null || answers == null) return UNREAD;
  if (beyond.has(item.reference)) {
    return 'Ce mandat est sous compromis, vendu ou terminé\u00a0: l’offre ne se note pas acceptée.';
  }
  const held = heldOffers(answers).get(item.reference);
  if (held && held.buyerId !== buyerId) {
    return `Ce mandat porte déjà une offre acceptée (${held.buyerName ?? 'un autre acquéreur'}, le ${buyerDateLabel(held.decidedAt).slice(0, 5)})\u00a0: une seconde ne se note pas acceptée.`;
  }
  return null;
}

function revalidate(buyerId: string, projectId: string | null): void {
  revalidatePath('/acquereurs');
  revalidatePath(`/acquereurs/${buyerId}`);
  revalidatePath('/aujourdhui');
  revalidatePath('/suivi');
  if (projectId) revalidatePath(`/builder/${projectId}`);
}

export async function noteOutsideOffer(
  buyerId: string,
  formData: FormData,
): Promise<OutsideOfferResult> {
  const profile = await activeProfile();
  if (!profile) return { ok: false, error: NOT_CONNECTED };
  const parsed = parseOutsideOffer(formValues(formData), parisDay(new Date()));
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const admin = createServiceRoleClient();
  if (!(await ownBuyer(admin, buyerId, profile.agency_id))) return { ok: false, error: NOT_FOUND };
  const item = await ownItem(admin, parsed.value.itemId, buyerId, profile.agency_id);
  if (!item) {
    return {
      ok: false,
      error: 'Ce bien n’est plus dans sa sélection\u00a0: choisissez-en un autre.',
    };
  }
  if (parsed.value.answer === 'accepted') {
    const refusal = await acceptedOfferRefusal(admin, profile.agency_id, item, buyerId);
    if (refusal) return { ok: false, error: refusal };
  }
  const { error } = await admin.from('buyer_outside_offers').insert({
    agency_id: profile.agency_id,
    buyer_id: buyerId,
    buyer_selection_item_id: item.id,
    price: parsed.value.price,
    offered_on: parsed.value.offeredOn,
    answer: parsed.value.answer,
    answered_on: parsed.value.answeredOn,
    noted_by: profile.id,
  });
  if (error) {
    // Un double clic : une offre en attente est déjà notée sur ce bien (l'index de la base).
    if (error.code === '23505') {
      return { ok: false, error: 'Cette offre est déjà notée, en attente du vendeur.' };
    }
    return { ok: false, error: 'L’offre n’a pas pu être enregistrée.' };
  }
  revalidate(buyerId, item.source === 'project' ? item.reference : null);
  return { ok: true };
}

// « En attente » reçoit sa réponse : acceptée ou refusée, datée ; une réponse donnée ne change plus.
export async function answerOutsideOffer(
  offerId: string,
  formData: FormData,
): Promise<OutsideOfferResult> {
  const profile = await activeProfile();
  if (!profile) return { ok: false, error: NOT_CONNECTED };
  const admin = createServiceRoleClient();
  const { data: offer, error: readError } = await admin
    .from('buyer_outside_offers')
    .select('id, buyer_id, offered_on, answer, buyer_selection_items(source, reference)')
    .eq('id', offerId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (readError || !offer) return { ok: false, error: 'Cette offre n’existe plus.' };
  if (offer.answer !== 'pending') {
    return { ok: false, error: 'La réponse du vendeur est déjà notée.' };
  }
  if (!(await ownBuyer(admin, offer.buyer_id, profile.agency_id))) {
    return { ok: false, error: NOT_FOUND };
  }
  const parsed = parseOutsideOfferAnswer(
    Object.fromEntries(['answer', 'answeredOn'].map((key) => [key, formData.get(key)])),
    offer.offered_on,
    parisDay(new Date()),
  );
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const item = offer.buyer_selection_items as unknown as {
    source: string;
    reference: string;
  } | null;
  if (parsed.value.answer === 'accepted' && item) {
    const refusal = await acceptedOfferRefusal(admin, profile.agency_id, item, offer.buyer_id);
    if (refusal) return { ok: false, error: refusal };
  }
  const { data: updated, error } = await admin
    .from('buyer_outside_offers')
    .update({ answer: parsed.value.answer, answered_on: parsed.value.answeredOn })
    .eq('id', offer.id)
    .eq('agency_id', profile.agency_id)
    .eq('answer', 'pending')
    .select('id');
  if (error) return { ok: false, error: 'La réponse n’a pas pu être enregistrée.' };
  // Aucune ligne touchée : la réponse a été notée entre-temps, ailleurs.
  if ((updated ?? []).length === 0) {
    return { ok: false, error: 'La réponse du vendeur est déjà notée.' };
  }
  revalidate(offer.buyer_id, item?.source === 'project' ? item.reference : null);
  return { ok: true };
}

// « Corriger » une offre notée par erreur (Jean-Guy, 03/12, maquette E0) : le bien, le prix, les
// dates et la réponse se reprennent. La base n'autorise pas à modifier une offre notée : le serveur
// supprime la ligne et en écrit une neuve, après les mêmes contrôles qu'une offre notée ; si
// l'écriture échoue, l'ancienne est remise telle qu'elle était. Une offre acceptée corrigée en une
// autre réponse : le mandat redescend de lui-même (plus d'offre acceptée), et la fiche quitte
// « Sous offre » (« revenir en visite », M138) si aucune autre offre acceptée ne la tient. Un
// compromis noté pour lui : l'offre acceptée ne se corrige plus (lot C, question 18).
export async function correctOutsideOffer(
  offerId: string,
  formData: FormData,
): Promise<OutsideOfferResult> {
  const profile = await activeProfile();
  if (!profile) return { ok: false, error: NOT_CONNECTED };
  const parsed = parseOutsideOffer(formValues(formData), parisDay(new Date()));
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const admin = createServiceRoleClient();
  const { data: old, error: readError } = await admin
    .from('buyer_outside_offers')
    .select(
      'id, buyer_id, buyer_selection_item_id, price, offered_on, answer, answered_on, noted_by, buyer_selection_items(source, reference)',
    )
    .eq('id', offerId)
    .eq('agency_id', profile.agency_id)
    .maybeSingle();
  if (readError || !old) return { ok: false, error: 'Cette offre n’existe plus.' };
  const buyerId = old.buyer_id;
  if (!(await ownBuyer(admin, buyerId, profile.agency_id))) return { ok: false, error: NOT_FOUND };
  if (old.answer === 'accepted') {
    const compromise = await getBuyerCompromise(admin, profile.agency_id, buyerId);
    if (compromise === 'unknown') return { ok: false, error: UNREAD };
    if (compromise) return { ok: false, error: COMPROMISE_HOLDS_BUYER };
  }
  const item = await ownItem(admin, parsed.value.itemId, buyerId, profile.agency_id);
  if (!item) {
    return {
      ok: false,
      error: 'Ce bien n’est plus dans sa sélection : choisissez-en un autre.',
    };
  }
  if (parsed.value.answer === 'accepted') {
    const refusal = await acceptedOfferRefusal(admin, profile.agency_id, item, buyerId);
    if (refusal) return { ok: false, error: refusal };
  }

  const { data: removed, error: deleteError } = await admin
    .from('buyer_outside_offers')
    .delete()
    .eq('id', old.id)
    .eq('agency_id', profile.agency_id)
    .select('id');
  if (deleteError) return { ok: false, error: 'L’offre n’a pas pu être corrigée.' };
  if ((removed ?? []).length === 0) {
    return { ok: false, error: 'Cette offre a déjà été corrigée : rechargez la page.' };
  }
  const { error: insertError } = await admin.from('buyer_outside_offers').insert({
    agency_id: profile.agency_id,
    buyer_id: buyerId,
    buyer_selection_item_id: item.id,
    price: parsed.value.price,
    offered_on: parsed.value.offeredOn,
    answer: parsed.value.answer,
    answered_on: parsed.value.answeredOn,
    noted_by: profile.id,
  });
  if (insertError) {
    // L'ancienne offre est remise telle qu'elle était : rien n'est perdu.
    const { error: restoreError } = await admin.from('buyer_outside_offers').insert({
      agency_id: profile.agency_id,
      buyer_id: buyerId,
      buyer_selection_item_id: old.buyer_selection_item_id,
      price: old.price,
      offered_on: old.offered_on,
      answer: old.answer,
      answered_on: old.answered_on,
      noted_by: old.noted_by ?? profile.id,
    });
    if (restoreError) {
      await recordAppError({
        source: 'server',
        page: '/acquereurs',
        scope: 'correctOutsideOffer',
        error: 'la correction a échoué et l’offre notée n’a pas été remise',
        agencyId: profile.agency_id,
        userId: profile.id,
      });
    }
    return { ok: false, error: 'L’offre n’a pas pu être corrigée.' };
  }

  // Acceptée, puis corrigée en une autre réponse : la fiche quitte « Sous offre » si plus rien ne
  // la tient (aucune autre offre acceptée, signée ou notée). Illisible : rien ne change d'office.
  if (old.answer === 'accepted' && parsed.value.answer !== 'accepted') {
    const answers = await getAgencyOfferAnswers(admin, profile.agency_id);
    const stillHeld = (answers ?? []).some(
      (answer) => answer.buyerId === buyerId && answer.decision === 'accepted',
    );
    if (answers != null && !stillHeld) {
      const now = new Date().toISOString();
      await admin
        .from('buyers')
        .update({ status: 'visiting', status_changed_at: now, updated_at: now })
        .eq('id', buyerId)
        .eq('agency_id', profile.agency_id)
        .eq('status', 'under_offer');
    }
  }
  const oldItem = old.buyer_selection_items as unknown as {
    source: string;
    reference: string;
  } | null;
  revalidate(buyerId, item.source === 'project' ? item.reference : null);
  if (oldItem?.source === 'project' && oldItem.reference !== item.reference) {
    revalidatePath(`/builder/${oldItem.reference}`);
  }
  return { ok: true };
}
