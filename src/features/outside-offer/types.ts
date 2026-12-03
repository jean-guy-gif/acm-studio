// Lot E (Jean-Guy, 03/12) — une offre déjà faite : faite avec le modèle de l'agence, en dehors
// d'ACM (l'offre avec prêt n'est pas encore dans ACM, lot B), notée sur la fiche de l'acquéreur.
// Aucun document : le bien de sa sélection, le prix, la date, la réponse du vendeur et sa date.

export const OUTSIDE_OFFER_ANSWERS = ['pending', 'accepted', 'refused'] as const;
export type OutsideOfferAnswer = (typeof OUTSIDE_OFFER_ANSWERS)[number];

export const OUTSIDE_OFFER_ANSWER_LABELS: Record<OutsideOfferAnswer, string> = {
  accepted: 'Acceptée',
  pending: 'En attente',
  refused: 'Refusée',
};

// La petite ligne, sur la fiche de l'acquéreur et sur le dossier du vendeur (retouche 2 de
// Jean-Guy, 03/12) : jamais « hors d'ACM » dans un bouton ni dans un badge.
export const OUTSIDE_OFFER_NOTE = 'Faite avec le modèle de l’agence, aucune offre signée dans ACM.';

export const NOTE_OUTSIDE_OFFER_LABEL = 'Noter une offre déjà faite';

export type OutsideOfferSource = 'project' | 'competitor' | 'listing';

export type OutsideOffer = {
  id: string;
  buyerId: string;
  buyerName: string | null;
  buyerStatus: string | null;
  itemId: string;
  itemLabel: string;
  itemSource: OutsideOfferSource;
  itemReference: string;
  price: number;
  offeredOn: string;
  answer: OutsideOfferAnswer;
  answeredOn: string | null;
  createdAt: string;
};

// Le bien proposé dans la saisie : un bien de sa sélection.
export type OutsideOfferCandidate = {
  itemId: string;
  label: string;
  // « Visité le 01/12 », « Envoyé le 28/11 », « Dans sa sélection ».
  hint: string;
};

// « Corriger » une offre notée par erreur (Jean-Guy, 03/12) : la même saisie, remplie de ce qui a
// été noté ; le serveur remplace l'offre notée par la neuve.
export type OutsideOfferCorrection = {
  id: string;
  itemId: string;
  price: number;
  offeredOn: string;
  answer: OutsideOfferAnswer;
  answeredOn: string | null;
};

export const correctOutsideOfferHref = (buyerId: string, offerId: string): string =>
  `/acquereurs/${buyerId}?corriger-offre=${offerId}#offre-deja-faite`;
