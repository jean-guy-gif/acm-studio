import { describe, expect, it } from 'vitest';

import { slowRevealNote } from '@/features/live-seller/services/slow-reveal';
import { sanitizeErrorMessage } from '@/lib/app-errors/sanitize';

// Lot F — une révélation de plus de 2 secondes est notée au journal, avec sa durée.
describe('une révélation lente', () => {
  it('au-delà de 2 secondes : notée avec sa durée, au dixième', () => {
    expect(slowRevealNote(2_412)).toBe('Révélation lente d’un prix : 2,4 s');
    expect(slowRevealNote(11_050)).toBe('Révélation lente d’un prix : 11,1 s');
  });

  it('2 secondes ou moins : rien n’est noté', () => {
    expect(slowRevealNote(520)).toBeNull();
    expect(slowRevealNote(2_000)).toBeNull();
    expect(slowRevealNote(Number.NaN)).toBeNull();
  });

  it('la durée passe le nettoyage du journal (jamais masquée comme un montant)', () => {
    expect(sanitizeErrorMessage(slowRevealNote(2_412))).toContain('2,4 s');
  });
});
