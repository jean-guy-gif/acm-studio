import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase, type FakeCall } from '@/test-fixtures/fake-supabase';

// Lot E (Jean-Guy, 03/12) — « Noter une offre déjà faite », appelée telle que l'écran l'appelle :
// un garde (membre actif, fiche de l'agence pas archivée), la relecture de la saisie, le bien d'une
// de ses sélections ; acceptée sur un mandat, refusée si le mandat porte déjà une offre acceptée
// d'un autre acquéreur, ou s'il est sous compromis, vendu ou terminé. Un appel refusé n'écrit rien.
const profile = vi.hoisted(() => ({
  current: null as null | { id: string; agency_id: string; removed_at: string | null },
}));
const service = vi.hoisted(() => ({ client: null as unknown }));

vi.mock('@/lib/auth/get-profile', () => ({ getProfile: async () => profile.current }));
vi.mock('@/lib/supabase/service-role', () => ({ createServiceRoleClient: () => service.client }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('@/lib/app-errors/record', () => ({ recordAppError: async () => undefined }));

const { answerOutsideOffer, correctOutsideOffer, noteOutsideOffer } =
  await import('@/features/outside-offer/actions/outside-offer-actions');

const ROSSI = '33333333-3333-4333-8333-333333333333';
const KELLER = '22222222-2222-4222-8222-222222222222';
const DELMAS = '11111111-1111-4111-8111-111111111111';
const ITEM = '44444444-4444-4444-8444-444444444444';

type World = {
  buyer?: Record<string, unknown> | null;
  item?: Record<string, unknown> | null;
  offers?: unknown[];
  outside?: unknown[];
  conclusions?: unknown[];
  pending?: Record<string, unknown> | null;
  updated?: unknown[];
  removed?: unknown[];
  failedInserts?: number;
};

const kellerAccepted = {
  id: 'doc-1',
  buyer_id: KELLER,
  fields: { projectId: DELMAS, price: 380_000 },
  buyers: { name: 'Famille Keller', status: 'under_offer' },
  buyer_document_acceptances: [{ decision: 'accepted', decided_at: '2026-11-20T10:00:00Z' }],
};

function world(state: World) {
  let inserts = 0;
  return fakeSupabase((calls: FakeCall[]) => {
    const start = calls.map((call) => call.method).lastIndexOf('from');
    const table = calls[start]?.args[0];
    // Les seuls appels de la requête en cours.
    const current = calls.slice(start);
    switch (table) {
      case 'buyers':
        return { data: state.buyer === undefined ? { id: ROSSI } : state.buyer };
      case 'buyer_selection_items':
        return {
          data:
            state.item === undefined
              ? {
                  id: ITEM,
                  source: 'project',
                  reference: DELMAS,
                  removed_at: null,
                  buyer_selections: { buyer_id: ROSSI },
                }
              : state.item,
        };
      case 'buyer_documents':
        return { data: state.offers ?? [] };
      case 'buyer_outside_offers':
        if (current.some((call) => call.method === 'delete')) {
          return { data: state.removed ?? [{ id: 'o-1' }] };
        }
        if (current.some((call) => call.method === 'insert')) {
          inserts += 1;
          return inserts <= (state.failedInserts ?? 0) ? { error: { code: 'XX000' } } : {};
        }
        if (current.some((call) => call.method === 'update')) {
          return { data: state.updated ?? [{ id: 'o-1' }] };
        }
        if (current.some((call) => call.method === 'maybeSingle')) {
          return { data: state.pending ?? null };
        }
        return { data: state.outside ?? [] };
      case 'project_meeting_conclusions':
        return { data: state.conclusions ?? [] };
      default:
        return {};
    }
  });
}

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const accepted = {
  itemId: ITEM,
  price: '372 000',
  offeredOn: '2026-12-01',
  answer: 'accepted',
  answeredOn: '2026-12-02',
};
const writes = (fake: ReturnType<typeof fakeSupabase>) =>
  fake.calls.filter((call) => call.method === 'insert' || call.method === 'update');

beforeEach(() => {
  profile.current = { id: 'p-1', agency_id: 'agency-a', removed_at: null };
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
});

describe('noter une offre déjà faite', () => {
  it('acceptée sur un mandat libre : écrite au nom du conseiller, le bien de sa sélection', async () => {
    const fake = world({});
    service.client = fake.client;
    expect(await noteOutsideOffer(ROSSI, form(accepted))).toEqual({ ok: true });
    const insert = fake.calls.find((call) => call.method === 'insert');
    expect(insert?.args[0]).toMatchObject({
      agency_id: 'agency-a',
      buyer_id: ROSSI,
      buyer_selection_item_id: ITEM,
      price: 372000,
      offered_on: '2026-12-01',
      answer: 'accepted',
      answered_on: '2026-12-02',
      noted_by: 'p-1',
    });
  });

  it('un mandat qui porte déjà une offre acceptée d’un autre acquéreur : refusée, rien n’est écrit', async () => {
    const fake = world({ offers: [kellerAccepted] });
    service.client = fake.client;
    const result = await noteOutsideOffer(ROSSI, form(accepted));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toContain('porte déjà une offre acceptée');
    expect(!result.ok && result.error).toContain('Famille Keller');
    expect(writes(fake)).toEqual([]);
  });

  it('« en attente » sur le même mandat : notée, rien n’est jugé', async () => {
    const fake = world({ offers: [kellerAccepted] });
    service.client = fake.client;
    expect(
      await noteOutsideOffer(ROSSI, form({ ...accepted, answer: 'pending', answeredOn: '' })),
    ).toEqual({ ok: true });
  });

  it('un mandat sous compromis : acceptée refusée', async () => {
    const fake = world({
      conclusions: [
        {
          project_id: DELMAS,
          compromise_signed_on: '2026-11-28',
          deed_signed_on: null,
          mandate_ended_on: null,
        },
      ],
    });
    service.client = fake.client;
    const result = await noteOutsideOffer(ROSSI, form(accepted));
    expect(!result.ok && result.error).toContain('sous compromis, vendu ou terminé');
    expect(writes(fake)).toEqual([]);
  });

  it('un bien d’un autre acquéreur, ou retiré : refusé ; une fiche archivée : refusée', async () => {
    let fake = world({
      item: {
        id: ITEM,
        source: 'listing',
        reference: 'x',
        removed_at: null,
        buyer_selections: { buyer_id: KELLER },
      },
    });
    service.client = fake.client;
    expect((await noteOutsideOffer(ROSSI, form(accepted))).ok).toBe(false);
    expect(writes(fake)).toEqual([]);
    fake = world({ buyer: null });
    service.client = fake.client;
    expect(await noteOutsideOffer(ROSSI, form(accepted))).toEqual({
      ok: false,
      error: 'Cette fiche acquéreur n’existe plus.',
    });
    expect(writes(fake)).toEqual([]);
  });

  it('un membre retiré ne note rien ; une saisie fausse n’atteint pas la base', async () => {
    profile.current = { id: 'p-1', agency_id: 'agency-a', removed_at: '2026-11-01T00:00:00Z' };
    const fake = world({});
    service.client = fake.client;
    expect((await noteOutsideOffer(ROSSI, form(accepted))).ok).toBe(false);
    profile.current = { id: 'p-1', agency_id: 'agency-a', removed_at: null };
    expect((await noteOutsideOffer(ROSSI, form({ ...accepted, offeredOn: '2026-12-09' }))).ok).toBe(
      false,
    );
    expect(fake.calls.filter((call) => call.method === 'from')).toEqual([]);
  });
});

describe('noter la réponse du vendeur', () => {
  const pending = {
    id: 'o-1',
    buyer_id: ROSSI,
    offered_on: '2026-12-01',
    answer: 'pending',
    buyer_selection_items: { source: 'project', reference: DELMAS },
  };

  it('acceptée : écrite ; déjà répondue : refusée', async () => {
    let fake = world({ pending });
    service.client = fake.client;
    expect(
      await answerOutsideOffer('o-1', form({ answer: 'accepted', answeredOn: '2026-12-03' })),
    ).toEqual({ ok: true });
    expect(fake.calls.find((call) => call.method === 'update')?.args[0]).toEqual({
      answer: 'accepted',
      answered_on: '2026-12-03',
    });
    fake = world({ pending: { ...pending, answer: 'refused' } });
    service.client = fake.client;
    expect(
      await answerOutsideOffer('o-1', form({ answer: 'accepted', answeredOn: '2026-12-03' })),
    ).toEqual({ ok: false, error: 'La réponse du vendeur est déjà notée.' });
    expect(writes(fake)).toEqual([]);
  });

  it('répondue en même temps ailleurs (aucune ligne touchée) : refusée, jamais « enregistrée »', async () => {
    const fake = world({ pending, updated: [] });
    service.client = fake.client;
    expect(
      await answerOutsideOffer('o-1', form({ answer: 'refused', answeredOn: '2026-12-03' })),
    ).toEqual({ ok: false, error: 'La réponse du vendeur est déjà notée.' });
  });

  it('acceptée sur un mandat déjà tenu par une autre offre : refusée', async () => {
    const fake = world({ pending, offers: [kellerAccepted] });
    service.client = fake.client;
    const result = await answerOutsideOffer(
      'o-1',
      form({ answer: 'accepted', answeredOn: '2026-12-03' }),
    );
    expect(!result.ok && result.error).toContain('porte déjà une offre acceptée');
    expect(writes(fake)).toEqual([]);
  });
});

describe('corriger une offre notée', () => {
  const noted = {
    id: 'o-1',
    buyer_id: ROSSI,
    buyer_selection_item_id: ITEM,
    price: 372_000,
    offered_on: '2026-12-01',
    answer: 'accepted',
    answered_on: '2026-12-02',
    noted_by: 'p-2',
    buyer_selection_items: { source: 'project', reference: DELMAS },
  };
  const refused = { ...accepted, answer: 'refused' };
  const statusUpdates = (fake: ReturnType<typeof fakeSupabase>) =>
    fake.calls.filter(
      (call) =>
        call.method === 'update' &&
        (call.args[0] as Record<string, unknown> | undefined)?.status === 'visiting',
    );

  it('acceptée corrigée en refusée : la ligne supprimée, une neuve écrite, la fiche revient « en visite »', async () => {
    const fake = world({ pending: noted });
    service.client = fake.client;
    expect(await correctOutsideOffer('o-1', form(refused))).toEqual({ ok: true });
    const methods = fake.calls.map((call) => call.method);
    expect(methods.indexOf('delete')).toBeLessThan(methods.indexOf('insert'));
    expect(fake.calls.find((call) => call.method === 'insert')?.args[0]).toMatchObject({
      buyer_id: ROSSI,
      buyer_selection_item_id: ITEM,
      price: 372000,
      answer: 'refused',
      answered_on: '2026-12-02',
      noted_by: 'p-1',
    });
    expect(statusUpdates(fake)).toHaveLength(1);
    // « revenir en visite » ne touche qu'une fiche encore « Sous offre ».
    const index = fake.calls.indexOf(statusUpdates(fake)[0]!);
    expect(fake.calls.slice(index)).toContainEqual({
      method: 'eq',
      args: ['status', 'under_offer'],
    });
  });

  it('une autre offre acceptée la tient encore : la fiche reste « Sous offre »', async () => {
    const own = { ...kellerAccepted, id: 'doc-2', buyer_id: ROSSI, fields: { projectId: 'p-x' } };
    const fake = world({ pending: noted, offers: [own] });
    service.client = fake.client;
    expect(await correctOutsideOffer('o-1', form(refused))).toEqual({ ok: true });
    expect(statusUpdates(fake)).toEqual([]);
  });

  it('un compromis noté pour lui : l’offre acceptée ne se corrige plus, rien n’est écrit', async () => {
    const fake = world({
      pending: noted,
      conclusions: [
        {
          project_id: DELMAS,
          compromise_signed_on: '2026-12-02',
          deed_planned_on: null,
          deed_signed_on: null,
          sale_price: null,
        },
      ],
    });
    service.client = fake.client;
    const result = await correctOutsideOffer('o-1', form(refused));
    expect(!result.ok && result.error).toContain('Un compromis est noté pour lui');
    expect(
      fake.calls.filter((call) => ['insert', 'update', 'delete'].includes(call.method)),
    ).toEqual([]);
  });

  it('corrigée en acceptée sur un mandat déjà tenu par un autre acquéreur : refusée, rien n’est supprimé', async () => {
    const fake = world({ pending: { ...noted, answer: 'refused' }, offers: [kellerAccepted] });
    service.client = fake.client;
    const result = await correctOutsideOffer('o-1', form(accepted));
    expect(!result.ok && result.error).toContain('porte déjà une offre acceptée');
    expect(fake.calls.filter((call) => call.method === 'delete')).toEqual([]);
  });

  it('l’écriture neuve échoue : l’ancienne est remise telle qu’elle était', async () => {
    const fake = world({ pending: noted, failedInserts: 1 });
    service.client = fake.client;
    expect(await correctOutsideOffer('o-1', form(refused))).toEqual({
      ok: false,
      error: 'L’offre n’a pas pu être corrigée.',
    });
    const inserts = fake.calls.filter((call) => call.method === 'insert');
    expect(inserts).toHaveLength(2);
    expect(inserts[1]!.args[0]).toMatchObject({
      price: 372_000,
      answer: 'accepted',
      answered_on: '2026-12-02',
      noted_by: 'p-2',
    });
    expect(statusUpdates(fake)).toEqual([]);
  });

  it('déjà corrigée ailleurs (aucune ligne supprimée) : rien n’est écrit', async () => {
    const fake = world({ pending: noted, removed: [] });
    service.client = fake.client;
    const result = await correctOutsideOffer('o-1', form(refused));
    expect(!result.ok && result.error).toContain('déjà été corrigée');
    expect(fake.calls.filter((call) => call.method === 'insert')).toEqual([]);
  });
});
