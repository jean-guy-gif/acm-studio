import { buyerDateLabel } from '@/features/buyers/services/buyer-criteria';
import type { FollowUpEntry } from '@/features/buyers/services/buyer-follow-up';
import type { OutsideOfferCandidate, OutsideOfferSource } from '@/features/outside-offer/types';
import { formatEuro } from '@/lib/format';

// Lot E (réponse 1 de Jean-Guy, 03/12) — les biens qu'une offre déjà faite peut porter : ceux de
// « Son suivi » (visités d'abord, puis envoyés, du plus récent au plus ancien), puis ceux de sa
// sélection pas encore reçue. Un bien seulement écarté pour lui n'en est pas (il n'a pas de ligne
// de sélection). Un bien absent : « Ajouter ce bien à sa sélection », jamais un bien tapé.
// Chaque bien dit d'où il vient, son prix et quand il lui est parvenu (Jean-Guy, 03/12) : trois
// « Appartement · 3 pièces · Antibes » ne se confondent plus. Pur.

export type CandidateSelectionItem = {
  itemId: string;
  label: string;
  source: OutsideOfferSource | null;
  price: number | null;
};

export type CandidateContext = {
  // Les visites de la fiche : la date de la visite faite d'un bien (« visité le 01/12 »).
  visits: readonly { id: string; visitedAt: string | null }[];
  // Le vendeur du mandat de chaque ligne de sélection (« Mandat de M. et Mme Delmas ») ; absent,
  // « Mandat de l'agence ».
  sellerOf: ReadonlyMap<string, string>;
};

export function candidateOrigin(
  source: OutsideOfferSource | null,
  sellerName: string | null | undefined,
): string | null {
  if (source === 'project') return sellerName ? `Mandat de ${sellerName}` : 'Mandat de l’agence';
  if (source === 'competitor') return 'Concurrent à prospecter';
  if (source === 'listing') return 'Annonce du marché';
  return null;
}

const dayMonth = (at: string) => buyerDateLabel(at).slice(0, 5);

export function outsideOfferCandidates(
  followUp: readonly FollowUpEntry[],
  selection: readonly CandidateSelectionItem[],
  context: CandidateContext = { visits: [], sellerOf: new Map() },
): OutsideOfferCandidate[] {
  const visitedAt = new Map(context.visits.map((visit) => [visit.id, visit.visitedAt]));
  const hint = (
    itemId: string,
    source: OutsideOfferSource | null,
    price: number | null,
    when: string,
  ) =>
    [candidateOrigin(source, context.sellerOf.get(itemId)), price ? formatEuro(price) : null, when]
      .filter(Boolean)
      .join(' · ');
  const rank = (entry: FollowUpEntry) => (entry.visited ? 0 : entry.sent ? 1 : 2);
  const fromFollowUp = followUp
    .filter((entry) => entry.itemId != null && entry.source != null && !entry.again)
    .sort(
      (a, b) => rank(a) - rank(b) || (b.sent?.at ?? b.lastAt).localeCompare(a.sent?.at ?? a.lastAt),
    )
    .map((entry) => {
      const lastVisit = entry.visitIds
        .map((id) => visitedAt.get(id) ?? null)
        .filter((at): at is string => at != null)
        .sort()
        .at(-1);
      const when = entry.visited
        ? lastVisit
          ? `visité le ${dayMonth(lastVisit)}`
          : 'visité'
        : entry.sent
          ? `envoyé le ${dayMonth(entry.sent.at)}`
          : 'dans sa sélection';
      return {
        itemId: entry.itemId!,
        label: entry.label,
        hint: hint(entry.itemId!, entry.source, entry.price, when),
      };
    });
  const known = new Set(fromFollowUp.map((candidate) => candidate.itemId));
  const fromSelection = selection
    .filter((item) => !known.has(item.itemId))
    .map((item) => ({
      itemId: item.itemId,
      label: item.label,
      hint: hint(item.itemId, item.source, item.price, 'dans sa sélection'),
    }));
  return [...fromFollowUp, ...fromSelection];
}
