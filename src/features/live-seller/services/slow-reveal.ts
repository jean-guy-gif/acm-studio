import { formatNumber } from '@/lib/format';

// Lot F (Jean-Guy, 03/12) — toute révélation d'un prix au Live qui dépasse 2 secondes est notée au
// journal d'erreurs, avec sa durée (mesurée le 03/12 : médiane 0,52 s, pire 0,65 s en production).
// La durée court du toucher sur « Valider » jusqu'à la réponse du serveur, enregistrements de fond
// d'abord soldés compris : c'est ce que le vendeur attend. Rien ne s'affiche devant lui. Pur.
export const SLOW_REVEAL_MS = 2_000;

export function slowRevealNote(elapsedMs: number): string | null {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= SLOW_REVEAL_MS) return null;
  return `Révélation lente d’un prix : ${formatNumber(elapsedMs / 1000, { maxDecimals: 1 })} s`;
}
