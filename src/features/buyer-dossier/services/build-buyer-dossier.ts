import { PROPOSAL_MAX } from '@/features/buyer-deck/services/visit-proposals';
import type {
  AvailabilitySlot,
  BuyerDeck,
  DeckItem,
  ItemResponse,
} from '@/features/buyer-deck/types';
import { allowedDeck } from '@/features/buyer-deck/services/frozen-deck';
import type {
  BuyerDossier,
  DossierAgency,
  DossierAcademiaLink,
  DossierPhotoChoice,
} from '@/features/buyer-dossier/types';
import { academiaLivingHereUrl } from '@/lib/academia';

// Mission 122 (partie B) — le déroulé que reçoit l'acquéreur, sur le lien comme sur le PDF : rien de
// ce qui est réservé au conseiller — ni les phrases proposées par l'outil quand il les a modifiées,
// ni le signalement d'un indispensable avant de présenter — et, pour un bien « Sans photo », aucune
// photo. Il part de la LISTE D'AUTORISATION du déroulé (`allowedDeck`, M51), puis retire ce qui est
// réservé au conseiller. Pur.
export function publicDeck(deck: BuyerDeck, hidden: ReadonlyMap<string, boolean>): BuyerDeck {
  const allowed = allowedDeck(deck);
  return {
    ...allowed,
    wordsProposed: allowed.words,
    items: allowed.items.map((entry): DeckItem => {
      const noPhoto = hidden.get(entry.item.itemId) === true;
      return {
        ...entry,
        item: { ...entry.item, photos: noPhoto ? [] : entry.item.photos },
        photos: noPhoto ? [] : entry.photos,
        pitchProposed: entry.pitch,
        blocked: false,
        blockedBy: [],
      };
    }),
  };
}

export function buildBuyerDossier(input: {
  buyerId: string;
  selectionId: string;
  selectedAt: string;
  sector: string;
  deck: BuyerDeck;
  hidden: ReadonlyMap<string, boolean>;
  answered: boolean;
  answers: ItemResponse[];
  availability: AvailabilitySlot[];
  proposals?: string[];
  meetingAnswers: ItemResponse[];
  meetingAvailability: AvailabilitySlot[];
  agency: DossierAgency;
  brandDeclarations: string;
  academiaLinks?: DossierAcademiaLink[];
}): BuyerDossier {
  const photoChoices: DossierPhotoChoice[] = input.deck.items.map((entry) => ({
    itemId: entry.item.itemId,
    letter: entry.letter,
    label: entry.item.label,
    hasPhoto: entry.item.photos.length > 0,
    photoHidden: input.hidden.get(entry.item.itemId) === true,
  }));
  return {
    buyerId: input.buyerId,
    selectionId: input.selectionId,
    selectedAt: input.selectedAt,
    sector: input.sector,
    deck: publicDeck(input.deck, input.hidden),
    photoChoices,
    answered: input.answered,
    answers: input.answers,
    availability: input.availability,
    // Lot K (07/12) — relus de la base ; des instants valables, triés, trois au plus.
    proposals: allowedProposals(input.proposals ?? []),
    meetingAnswers: input.meetingAnswers,
    meetingAvailability: input.meetingAvailability,
    agency: input.agency,
    brandDeclarations: input.brandDeclarations,
    academiaLinks: allowedAcademiaLinks(input.deck, input.academiaLinks ?? []),
  };
}

// Mission 147 (partie A) — par liste d'autorisation : un bien du déroulé, un lien d'Academia relu,
// rien d'autre (jamais une adresse, jamais un autre site).
function allowedAcademiaLinks(
  deck: BuyerDeck,
  links: DossierAcademiaLink[],
): DossierAcademiaLink[] {
  const items = new Set(deck.items.map((entry) => entry.item.itemId));
  return links.flatMap((entry) => {
    const url = academiaLivingHereUrl(entry.url);
    return items.has(entry.itemId) && url ? [{ itemId: entry.itemId, url }] : [];
  });
}

// Lot K (07/12) — les jours et heures proposés sur le lien : des instants valables, triés, sans
// doublon, trois au plus ; rien d'autre ne sort.
function allowedProposals(values: readonly unknown[]): string[] {
  const moments = values
    .filter(
      (value): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value)),
    )
    .map((value) => new Date(value).toISOString());
  return [...new Set(moments)].sort().slice(0, PROPOSAL_MAX);
}
