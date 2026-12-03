import { describe, expect, it } from 'vitest';

import { prospectingStopped } from '@/features/prospecting/services/prospecting-stopped';
import type { ProspectingStatus } from '@/features/prospecting/services/prospecting-status';

const card = (status: ProspectingStatus, ...closed: boolean[]) => ({
  row: { status },
  sellers: closed.map((value) => ({ closed: value })),
});

// Lot D (Jean-Guy, 03/12) — plus de démarchage nouveau pour un mandat sous compromis, vendu ou
// terminé ; ce qui est déjà remis reste tel quel.
describe('le démarchage qui s’arrête', () => {
  it('un concurrent d’un mandat clos, à confirmer ou prêt : arrêté', () => {
    expect(prospectingStopped(card('to_confirm', true))).toBe(true);
    expect(prospectingStopped(card('ready', true))).toBe(true);
  });

  it('remis, rendez-vous, mandat, collaboration, pas intéressé : tels quels', () => {
    for (const status of ['handed', 'meeting', 'mandate', 'collaboration', 'declined'] as const) {
      expect(prospectingStopped(card(status, true))).toBe(false);
    }
  });

  it('retenu aussi par un mandat qui vit : il continue', () => {
    expect(prospectingStopped(card('ready', true, false))).toBe(false);
    expect(prospectingStopped(card('ready', false))).toBe(false);
  });

  it('sans mandat connu : jamais arrêté', () => {
    expect(prospectingStopped(card('ready'))).toBe(false);
  });
});
