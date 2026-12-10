import { describe, expect, it } from 'vitest';

import {
  createDecisionDraft,
  decisionSavedMessage,
} from '@/features/before-meeting/components/decision-draft';

// Lot « Quartier » (Jean-Guy, 10/12) — « Enregistrer la décision » emporte le choix du quartier
// quand il n'est pas figé ; un échec du quartier ne retient jamais le prix, et le message le dit.
describe('le brouillon du quartier, enregistré avec la décision', () => {
  it('rien à enregistrer : « Décision enregistrée. »', async () => {
    const draft = createDecisionDraft();
    expect(await draft.saveDraft()).toBeNull();
    expect(decisionSavedMessage(null)).toBe('Décision enregistrée.');
  });

  it('le quartier enregistré avec le prix', async () => {
    const draft = createDecisionDraft();
    draft.register(async () => ({ ok: true }));
    const result = await draft.saveDraft();
    expect(result).toEqual({ ok: true });
    expect(decisionSavedMessage(result)).toBe('Décision et choix du quartier enregistrés.');
  });

  it('refusé (aucune vente cochée, Live commencé…) ou une exception : un échec dit, jamais lancé', async () => {
    const refused = createDecisionDraft();
    refused.register(async () => ({ ok: false, error: 'Cochez au moins une vente' }));
    expect(await refused.saveDraft()).toEqual({ ok: false, error: 'Cochez au moins une vente' });
    const broken = createDecisionDraft();
    broken.register(async () => {
      throw new Error('réseau');
    });
    const result = await broken.saveDraft();
    expect(result).toMatchObject({ ok: false });
    expect(decisionSavedMessage(result)).toBe(
      'Décision enregistrée. Le choix du quartier ne l’est pas encore : voyez l’étape 1.',
    );
  });

  it('l’étape qui n’a plus rien à enregistrer se retire', async () => {
    const draft = createDecisionDraft();
    draft.register(async () => ({ ok: true }));
    draft.register(null);
    expect(await draft.saveDraft()).toBeNull();
  });
});
