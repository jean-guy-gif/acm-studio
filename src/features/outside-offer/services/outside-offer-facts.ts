import type { BuyerOfferFacts } from '@/features/buyers/services/buyer-progress';
import type { OutsideOffer } from '@/features/outside-offer/types';
import type { OfferAnswer } from '@/features/purchase-offer/queries/get-offer-answers';

// Lot E — une offre déjà faite, lue comme une offre signée là où l'outil lit les offres : sur la
// fiche de l'acquéreur (son étape, « Sous offre », « La vente ») et dans la règle qui dit quel
// mandat une offre acceptée tient (M145 A, `heldOffers`). Elle n'a pas de document : `documentId`
// est nul, et `outside` le dit. Les jours deviennent des heures à midi (UTC) : le même jour à
// Paris, pour les badges datés et pour ranger les offres. Pur.

export const dayAsInstant = (day: string): string => `${day}T12:00:00.000Z`;

export function outsideOfferFacts(offer: OutsideOffer): BuyerOfferFacts {
  const decision = offer.answer === 'pending' ? null : offer.answer;
  return {
    documentId: null,
    outside: true,
    itemId: offer.itemId,
    itemLabel: offer.itemLabel,
    signedAt: dayAsInstant(offer.offeredOn),
    validUntil: null,
    price: offer.price,
    projectId: offer.itemSource === 'project' ? offer.itemReference : null,
    visitId: null,
    decision,
    decidedAt: decision && offer.answeredOn ? dayAsInstant(offer.answeredOn) : null,
    buyerNotified: false,
    notaryLinked: false,
  };
}

// La réponse du vendeur à une offre déjà faite sur un mandat de l'agence, comme `readOfferAnswers`
// lit celle d'une offre signée ; rien pour une offre en attente ou sur un bien hors mandat.
export function outsideOfferAnswer(
  offer: OutsideOffer,
): (OfferAnswer & { projectId: string }) | null {
  if (offer.answer === 'pending' || !offer.answeredOn || offer.itemSource !== 'project')
    return null;
  return {
    documentId: null,
    outside: true,
    outsideId: offer.id,
    buyerId: offer.buyerId,
    buyerName: offer.buyerName,
    decision: offer.answer,
    decidedAt: dayAsInstant(offer.answeredOn),
    buyerStatus: offer.buyerStatus,
    price: offer.price,
    projectId: offer.itemReference,
  };
}

// Ses offres, signées et déjà faites, de la plus récente à la plus ancienne : la plus avancée est
// la plus récente acceptée, sinon la plus récente (la règle de `offerFactsOf`, M138).
export function mostAdvancedOffer(offers: readonly BuyerOfferFacts[]): {
  offer: BuyerOfferFacts | null;
  latest: BuyerOfferFacts | null;
} {
  const sorted = [...offers].sort((a, b) => b.signedAt.localeCompare(a.signedAt));
  return {
    offer: sorted.find((entry) => entry.decision === 'accepted') ?? sorted[0] ?? null,
    latest: sorted[0] ?? null,
  };
}
