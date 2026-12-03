import { buyerDateLabel } from '@/features/buyers/services/buyer-criteria';
import type { FollowUpEntry } from '@/features/buyers/services/buyer-follow-up';
import type { OutsideOfferCandidate } from '@/features/outside-offer/types';

// Lot E (réponse 1 de Jean-Guy, 03/12) — les biens qu'une offre déjà faite peut porter : ceux de
// « Son suivi » (visités d'abord, puis envoyés, du plus récent au plus ancien), puis ceux de sa
// sélection pas encore reçue. Un bien seulement écarté pour lui n'en est pas (il n'a pas de ligne
// de sélection). Un bien absent : « Ajouter ce bien à sa sélection », jamais un bien tapé. Pur.
export function outsideOfferCandidates(
  followUp: readonly FollowUpEntry[],
  selection: readonly { itemId: string; label: string }[],
): OutsideOfferCandidate[] {
  const rank = (entry: FollowUpEntry) => (entry.visited ? 0 : entry.sent ? 1 : 2);
  const fromFollowUp = followUp
    .filter((entry) => entry.itemId != null && entry.source != null && !entry.again)
    .sort(
      (a, b) => rank(a) - rank(b) || (b.sent?.at ?? b.lastAt).localeCompare(a.sent?.at ?? a.lastAt),
    )
    .map((entry) => ({
      itemId: entry.itemId!,
      label: entry.label,
      hint: entry.visited
        ? 'Visité'
        : entry.sent
          ? `Envoyé le ${buyerDateLabel(entry.sent.at).slice(0, 5)}`
          : 'Dans sa sélection',
    }));
  const known = new Set(fromFollowUp.map((candidate) => candidate.itemId));
  const fromSelection = selection
    .filter((item) => !known.has(item.itemId))
    .map((item) => ({ itemId: item.itemId, label: item.label, hint: 'Dans sa sélection' }));
  return [...fromFollowUp, ...fromSelection];
}
