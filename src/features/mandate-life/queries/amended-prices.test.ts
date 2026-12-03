import { describe, expect, it } from 'vitest';

import { amendedPrice, getAmendedPrices } from '@/features/mandate-life/queries/amended-prices';
import { referencePrice } from '@/features/meeting-conclusion/services/buyer-match';
import type { SuiviDossier } from '@/features/meeting-conclusion/queries/get-suivi-dossiers';
import { fakeSupabase } from '@/test-fixtures/fake-supabase';

// Lot C (question 15) — le prix du mandat aujourd'hui : son dernier avenant, sinon le prix signé.
describe('le prix du mandat après ses avenants', () => {
  it('le dernier avenant de chaque mandat ; sans avenant, le prix signé', async () => {
    const fake = fakeSupabase(() => ({
      data: [
        {
          id: 'a1',
          project_id: 'p1',
          amended_on: '2026-11-14',
          price: '1590000',
          created_at: '2026-11-14T09:00:00Z',
        },
        {
          id: 'a2',
          project_id: 'p1',
          amended_on: '2026-11-20',
          price: '1550000',
          created_at: '2026-11-20T09:00:00Z',
        },
      ],
    }));
    const prices = await getAmendedPrices(fake.client as never, 'agency-a', ['p1', 'p2']);
    expect(prices).not.toBeNull();
    expect(amendedPrice(1_639_500, 'p1', prices!)).toBe(1_550_000);
    expect(amendedPrice(700_000, 'p2', prices!)).toBe(700_000);
  });

  it('les avenants illisibles : null, jamais « aucun avenant » (M98)', async () => {
    const fake = fakeSupabase(() => ({ error: { message: 'panne' } }));
    expect(await getAmendedPrices(fake.client as never, 'agency-a', ['p1'])).toBeNull();
  });

  it('le rapprochement lit le prix d’aujourd’hui', () => {
    const dossier = {
      conclusion: {
        commercializationPrice: 1_639_500,
        mandatePrice: 1_590_000,
        advisorPrice: null,
      },
    } as unknown as SuiviDossier;
    expect(referencePrice(dossier)).toEqual({ kind: 'convenu', value: 1_590_000 });
    const without = {
      conclusion: { commercializationPrice: 1_639_500, advisorPrice: null },
    } as unknown as SuiviDossier;
    expect(referencePrice(without)).toEqual({ kind: 'convenu', value: 1_639_500 });
  });
});
