import { OUTSIDE_OFFER_ANSWERS, type OutsideOfferAnswer } from '@/features/outside-offer/types';

// Lot E — la saisie d'une offre déjà faite, relue au serveur (M43) : le bien, le prix (en euros
// entiers), la date de l'offre, la réponse du vendeur et sa date. Les dates sont des jours
// AAAA-MM-JJ, au plus aujourd'hui (à Paris) ; la réponse ne précède pas l'offre. Pur.

// La base refuse une offre d'avant 2020 (relecture du gardien-sql).
export const OUTSIDE_OFFER_FIRST_DAY = '2020-01-01';
export const OUTSIDE_OFFER_PRICE_MAX = 999_999_999;

export type OutsideOfferInput = {
  itemId: string;
  price: number;
  offeredOn: string;
  answer: OutsideOfferAnswer;
  answeredOn: string | null;
};

export type OutsideOfferAnswerInput = {
  answer: Exclude<OutsideOfferAnswer, 'pending'>;
  answeredOn: string;
};

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

// Un jour du calendrier (jamais un 31/02), ou null.
export function calendarDay(value: unknown): string | null {
  const raw = text(value);
  const match = DAY.exec(raw);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.toISOString().slice(0, 10) === raw ? raw : null;
}

// « 372 000 », « 372000 € » : les chiffres seuls ; un prix de 1 € à 999 999 999 € (la base aussi).
export function offerPrice(value: unknown): number | null {
  const raw = typeof value === 'number' ? String(value) : text(value);
  const digits = raw.replace(/[\s  €.]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const price = Number(digits);
  return price >= 1 && price <= OUTSIDE_OFFER_PRICE_MAX ? price : null;
}

function answeredOnOf(raw: unknown, offeredOn: string, today: string): Parsed<string> {
  const day = calendarDay(raw);
  if (!day) return { ok: false, error: 'Indiquez la date de la réponse du vendeur.' };
  if (day > today)
    return { ok: false, error: 'La réponse du vendeur est datée après aujourd’hui.' };
  if (day < offeredOn)
    return { ok: false, error: 'La réponse du vendeur est datée avant l’offre.' };
  return { ok: true, value: day };
}

export function parseOutsideOffer(
  raw: Record<string, unknown>,
  today: string,
): Parsed<OutsideOfferInput> {
  const itemId = text(raw.itemId);
  if (!UUID.test(itemId)) return { ok: false, error: 'Choisissez le bien de l’offre.' };
  const price = offerPrice(raw.price);
  if (price == null) return { ok: false, error: 'Indiquez le prix de l’offre, en euros.' };
  const offeredOn = calendarDay(raw.offeredOn);
  if (!offeredOn) return { ok: false, error: 'Indiquez la date de l’offre.' };
  if (offeredOn > today) return { ok: false, error: 'La date de l’offre est après aujourd’hui.' };
  if (offeredOn < OUTSIDE_OFFER_FIRST_DAY)
    return { ok: false, error: 'La date de l’offre est trop ancienne.' };
  const answer = text(raw.answer);
  if (!(OUTSIDE_OFFER_ANSWERS as readonly string[]).includes(answer)) {
    return { ok: false, error: 'Choisissez la réponse du vendeur.' };
  }
  if (answer === 'pending') {
    return { ok: true, value: { itemId, price, offeredOn, answer: 'pending', answeredOn: null } };
  }
  const answeredOn = answeredOnOf(raw.answeredOn, offeredOn, today);
  if (!answeredOn.ok) return answeredOn;
  return {
    ok: true,
    value: {
      itemId,
      price,
      offeredOn,
      answer: answer as OutsideOfferAnswer,
      answeredOn: answeredOn.value,
    },
  };
}

// « En attente » qui reçoit sa réponse : acceptée ou refusée, datée.
export function parseOutsideOfferAnswer(
  raw: Record<string, unknown>,
  offeredOn: string,
  today: string,
): Parsed<OutsideOfferAnswerInput> {
  const answer = text(raw.answer);
  if (answer !== 'accepted' && answer !== 'refused') {
    return { ok: false, error: 'Choisissez la réponse du vendeur.' };
  }
  const answeredOn = answeredOnOf(raw.answeredOn, offeredOn, today);
  if (!answeredOn.ok) return answeredOn;
  return { ok: true, value: { answer, answeredOn: answeredOn.value } };
}
