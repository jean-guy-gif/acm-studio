import { describe, expect, it } from 'vitest';

import {
  mostAdvancedOffer,
  outsideOfferAnswer,
  outsideOfferFacts,
} from '@/features/outside-offer/services/outside-offer-facts';
import type { OutsideOffer } from '@/features/outside-offer/types';

const offer = (over: Partial<OutsideOffer> = {}): OutsideOffer => ({
  id: 'o1',
  buyerId: 'rossi',
  buyerName: 'M. et Mme Rossi',
  buyerStatus: 'under_offer',
  itemId: 'i1',
  itemLabel: 'Appartement · 3 pièces · 65 m² · Antibes',
  itemSource: 'project',
  itemReference: 'p-delmas',
  price: 372000,
  offeredOn: '2026-12-01',
  answer: 'accepted',
  answeredOn: '2026-12-03',
  createdAt: '2026-12-03T10:00:00Z',
  ...over,
});

// Lot E — une offre déjà faite se lit comme une offre signée, sans document.
describe('une offre déjà faite, lue comme une offre', () => {
  it('ses faits : sans document, son bien, son mandat, sa réponse datée du jour donné', () => {
    expect(outsideOfferFacts(offer())).toEqual({
      documentId: null,
      outside: true,
      itemId: 'i1',
      itemLabel: 'Appartement · 3 pièces · 65 m² · Antibes',
      signedAt: '2026-12-01T12:00:00.000Z',
      validUntil: null,
      price: 372000,
      projectId: 'p-delmas',
      visitId: null,
      decision: 'accepted',
      decidedAt: '2026-12-03T12:00:00.000Z',
      buyerNotified: false,
      notaryLinked: false,
    });
  });

  it('en attente : aucune réponse ; hors mandat : aucun dossier vendeur', () => {
    const pending = outsideOfferFacts(offer({ answer: 'pending', answeredOn: null }));
    expect(pending.decision).toBeNull();
    expect(pending.decidedAt).toBeNull();
    expect(outsideOfferFacts(offer({ itemSource: 'listing' })).projectId).toBeNull();
  });

  it('la réponse qui tient un mandat : seulement acceptée ou refusée, sur un mandat de l’agence', () => {
    expect(outsideOfferAnswer(offer())).toMatchObject({
      documentId: null,
      projectId: 'p-delmas',
      decision: 'accepted',
      buyerStatus: 'under_offer',
    });
    expect(outsideOfferAnswer(offer({ answer: 'pending', answeredOn: null }))).toBeNull();
    expect(outsideOfferAnswer(offer({ itemSource: 'competitor' }))).toBeNull();
  });

  it('la plus avancée : la plus récente acceptée, signée ou déjà faite (M138)', () => {
    const signed = { ...outsideOfferFacts(offer()), documentId: 'd1', outside: false };
    const later = outsideOfferFacts(
      offer({ offeredOn: '2026-12-02', answer: 'refused', answeredOn: '2026-12-02' }),
    );
    const { offer: best, latest } = mostAdvancedOffer([signed, later]);
    expect(best?.documentId).toBe('d1');
    expect(latest?.decision).toBe('refused');
    expect(mostAdvancedOffer([])).toEqual({ offer: null, latest: null });
  });
});
