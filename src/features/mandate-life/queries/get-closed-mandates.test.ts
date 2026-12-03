import { describe, expect, it } from 'vitest';

import { getClosedMandates } from '@/features/mandate-life/queries/get-mandates-beyond-signed';
import { fakeSupabase } from '@/test-fixtures/fake-supabase';

// Lot F — l'étape de chaque mandat clos, en mots, et l'acquéreur de son compromis ; une lecture en
// échec n'invente aucune mention (M98).
describe('les mandats clos', () => {
  it('vendu, puis terminé, puis sous compromis ; un mandat signé n’y est pas', async () => {
    const { client } = fakeSupabase(() => ({
      data: [
        {
          project_id: 'a',
          compromise_signed_on: '2026-11-01',
          compromise_buyer_id: 'b',
          deed_signed_on: '2026-12-01',
          mandate_ended_on: null,
        },
        {
          project_id: 'b',
          compromise_signed_on: null,
          compromise_buyer_id: null,
          deed_signed_on: null,
          mandate_ended_on: '2026-11-20',
        },
        {
          project_id: 'c',
          compromise_signed_on: '2026-11-28',
          compromise_buyer_id: 'k',
          deed_signed_on: null,
          mandate_ended_on: null,
        },
        {
          project_id: 'd',
          compromise_signed_on: null,
          compromise_buyer_id: null,
          deed_signed_on: null,
          mandate_ended_on: null,
        },
      ],
    }));
    const closed = await getClosedMandates(client as never, 'agency');
    expect(closed && [...closed.entries()]).toEqual([
      ['a', { label: 'Vendu par l’agence', compromiseBuyerId: 'b' }],
      ['b', { label: 'Mandat terminé', compromiseBuyerId: null }],
      ['c', { label: 'Sous compromis', compromiseBuyerId: 'k' }],
    ]);
  });

  it('une lecture en échec : null, jamais « aucun mandat clos »', async () => {
    const { client } = fakeSupabase(() => ({ error: { message: 'down' } }));
    expect(await getClosedMandates(client as never, 'agency')).toBeNull();
  });
});
