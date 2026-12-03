import { describe, expect, it } from 'vitest';

import {
  calendarDay,
  offerPrice,
  parseOutsideOffer,
  parseOutsideOfferAnswer,
} from '@/features/outside-offer/services/outside-offer-input';

const TODAY = '2026-12-03';
const ITEM = '218eeee1-0000-0000-0000-000000000000';
const base = { itemId: ITEM, price: '372 000', offeredOn: '2026-12-01' };

// Lot E (Jean-Guy, 03/12) — la saisie d'une offre déjà faite, relue au serveur (M43).
describe('une offre déjà faite, sa saisie', () => {
  it('acceptée : le bien, le prix en euros entiers, les deux dates', () => {
    expect(
      parseOutsideOffer({ ...base, answer: 'accepted', answeredOn: '2026-12-03' }, TODAY),
    ).toEqual({
      ok: true,
      value: {
        itemId: ITEM,
        price: 372000,
        offeredOn: '2026-12-01',
        answer: 'accepted',
        answeredOn: '2026-12-03',
      },
    });
  });

  it('en attente : aucune date de réponse, même envoyée', () => {
    const parsed = parseOutsideOffer(
      { ...base, answer: 'pending', answeredOn: '2026-12-02' },
      TODAY,
    );
    expect(parsed.ok && parsed.value.answeredOn).toBeNull();
  });

  it('refuse un bien absent, un prix vide ou nul, une date à venir ou d’avant 2020', () => {
    const error = (raw: Record<string, unknown>) => {
      const parsed = parseOutsideOffer({ ...base, answer: 'pending', ...raw }, TODAY);
      return parsed.ok ? null : parsed.error;
    };
    expect(error({ itemId: '' })).toBe('Choisissez le bien de l’offre.');
    expect(error({ price: '' })).toBe('Indiquez le prix de l’offre, en euros.');
    expect(error({ price: '0' })).toBe('Indiquez le prix de l’offre, en euros.');
    expect(error({ price: '372 000,50' })).toBe('Indiquez le prix de l’offre, en euros.');
    expect(error({ offeredOn: '2026-02-31' })).toBe('Indiquez la date de l’offre.');
    expect(error({ offeredOn: '2026-12-04' })).toBe('La date de l’offre est après aujourd’hui.');
    expect(error({ offeredOn: '2019-12-31' })).toBe('La date de l’offre est trop ancienne.');
    expect(error({ answer: 'maybe' })).toBe('Choisissez la réponse du vendeur.');
  });

  it('une réponse sans date, à venir, ou avant l’offre est refusée', () => {
    const error = (answeredOn: unknown) => {
      const parsed = parseOutsideOffer({ ...base, answer: 'refused', answeredOn }, TODAY);
      return parsed.ok ? null : parsed.error;
    };
    expect(error('')).toBe('Indiquez la date de la réponse du vendeur.');
    expect(error('2026-12-04')).toBe('La réponse du vendeur est datée après aujourd’hui.');
    expect(error('2026-11-30')).toBe('La réponse du vendeur est datée avant l’offre.');
  });

  it('la réponse d’une offre en attente : acceptée ou refusée, jamais « en attente »', () => {
    expect(
      parseOutsideOfferAnswer(
        { answer: 'accepted', answeredOn: '2026-12-02' },
        '2026-12-01',
        TODAY,
      ),
    ).toEqual({ ok: true, value: { answer: 'accepted', answeredOn: '2026-12-02' } });
    expect(
      parseOutsideOfferAnswer({ answer: 'pending', answeredOn: '2026-12-02' }, '2026-12-01', TODAY)
        .ok,
    ).toBe(false);
  });

  it('les jours et les prix', () => {
    expect(calendarDay('2026-12-03')).toBe('2026-12-03');
    expect(calendarDay('03/12/2026')).toBeNull();
    expect(offerPrice('372 000 €')).toBe(372000);
    expect(offerPrice('1000000000')).toBeNull();
  });
});
