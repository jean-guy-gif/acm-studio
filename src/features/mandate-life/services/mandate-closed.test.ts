import { describe, expect, it } from 'vitest';

import { mandateClosed } from '@/features/mandate-life/services/mandate-stage';
import { NO_MANDATE_LIFE, type MandateLife } from '@/features/mandate-life/types';

const life = (over: Partial<MandateLife>): MandateLife => ({ ...NO_MANDATE_LIFE, ...over });

// Lot D (Jean-Guy, 03/12) — un mandat sous compromis, vendu ou terminé sans vente : plus de visite
// à organiser pour un nouvel acquéreur, plus de prospection nouvelle, plus de nouveau courrier.
describe('un mandat clos', () => {
  it('sous compromis, vendu ou terminé : clos', () => {
    expect(mandateClosed(life({ compromiseSignedOn: '2026-11-28' }))).toBe(true);
    expect(
      mandateClosed(life({ compromiseSignedOn: '2026-09-01', deedSignedOn: '2026-11-30' })),
    ).toBe(true);
    expect(mandateClosed(life({ endedOn: '2026-12-01' }))).toBe(true);
  });

  it('signé, fin prévue, acte prévu : il vit', () => {
    expect(mandateClosed(NO_MANDATE_LIFE)).toBe(false);
    expect(mandateClosed(life({ endsOn: '2026-12-27' }))).toBe(false);
    expect(mandateClosed(life({ deedPlannedOn: '2027-01-15' }))).toBe(false);
  });

  it('sans vie du mandat (pas de conclusion signée) : jamais clos', () => {
    expect(mandateClosed(null)).toBe(false);
    expect(mandateClosed(undefined)).toBe(false);
  });
});
