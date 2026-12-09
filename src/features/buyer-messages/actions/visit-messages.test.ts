import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSupabase } from '@/test-fixtures/fake-supabase';

// Lot K (07/12) — « Proposer une visite au vendeur » : un message prêt, relu dans l'agence de
// l'appelant, pour un bien de l'agence seulement, avec les jours et heures que l'acquéreur propose
// (à venir) ; jamais son nom ; l'outil n'écrit rien.
const state = vi.hoisted(() => ({
  queue: [] as { data?: unknown; error?: unknown }[],
  profile: null as null | Record<string, unknown>,
}));
const service = fakeSupabase(() => state.queue.shift() ?? { data: null });
vi.mock('@/lib/supabase/service-role', () => ({ createServiceRoleClient: () => service.client }));
vi.mock('@/lib/auth/get-profile', () => ({ getProfile: async () => state.profile }));

const { prepareSellerVisitRequest } =
  await import('@/features/buyer-messages/actions/visit-messages');

const VISIT = '11111111-1111-4111-8111-111111111111';
const PROJECT = '22222222-2222-4222-8222-222222222222';
const profile = { id: 'p1', agency_id: 'agency-a', first_name: 'Claire', removed_at: null };

const visitRow = (over: Record<string, unknown> = {}) => ({
  id: VISIT,
  agency_id: 'agency-a',
  buyer_id: 'b1',
  buyer_selection_item_id: 'i1',
  requested_at: '2026-12-07T10:00:00Z',
  requested_during: 'dossier',
  cancelled_at: null,
  visited_at: null,
  feedback: null,
  outcome: 'to_plan',
  availability: ['sat_morning'],
  proposed_moments: ['2026-12-01T09:00:00.000Z', '2099-12-10T17:00:00.000Z'],
  scheduled_at: null,
  buyers: { archived_at: null },
  buyer_selection_items: { source: 'project', reference: PROJECT },
  ...over,
});
const conclusion = (over: Record<string, unknown> = {}) => ({
  outcome: 'signed',
  compromise_signed_on: null,
  compromise_buyer_id: null,
  deed_signed_on: null,
  mandate_ended_on: null,
  ...over,
});
const project = {
  id: PROJECT,
  seller_name: 'M. et Mme Lopez',
  seller_phone: '06 39 98 41 27',
  seller_email: 'famille.lopez@example.com',
  language: 'fr',
};

describe('prepareSellerVisitRequest', () => {
  beforeEach(() => {
    service.reset();
    state.queue = [];
    state.profile = profile;
  });

  it('sans profil, ou une visite d’une autre agence : rien n’est préparé', async () => {
    state.profile = null;
    expect((await prepareSellerVisitRequest(VISIT)).ok).toBe(false);
    state.profile = profile;
    expect((await prepareSellerVisitRequest('pas-un-id')).ok).toBe(false);
    state.queue = [{ data: null }];
    expect(await prepareSellerVisitRequest(VISIT)).toEqual({
      ok: false,
      error: 'Visite introuvable.',
    });
    expect(service.writes()).toEqual([]);
  });

  it('un concurrent ou une annonce : pas de vendeur à qui écrire', async () => {
    state.queue = [
      { data: visitRow({ buyer_selection_items: { source: 'listing', reference: 'https://x' } }) },
    ];
    expect(await prepareSellerVisitRequest(VISIT)).toEqual({
      ok: false,
      error: 'Ce bien n’est pas un mandat de l’agence.',
    });
  });

  it('une visite faite ou annulée, une fiche archivée : plus à organiser', async () => {
    state.queue = [{ data: visitRow({ visited_at: '2026-12-06T10:00:00Z' }) }];
    expect((await prepareSellerVisitRequest(VISIT)).ok).toBe(false);
    state.queue = [{ data: visitRow({ cancelled_at: '2026-12-06T10:00:00Z' }) }];
    expect((await prepareSellerVisitRequest(VISIT)).ok).toBe(false);
    state.queue = [{ data: visitRow({ buyers: { archived_at: '2026-12-06T10:00:00Z' } }) }];
    expect((await prepareSellerVisitRequest(VISIT)).ok).toBe(false);
  });

  // Relecteur (08/12) — le mandat relu en base : signé (M145 A), et ni sous compromis, ni vendu, ni
  // terminé, sauf pour l'acquéreur de son compromis (lot D, lot F).
  it('un vendeur à relancer, ou un mandat sous compromis, vendu ou terminé : refusé', async () => {
    state.queue = [
      { data: visitRow() },
      { data: project },
      { data: conclusion({ outcome: 'follow_up' }) },
    ];
    expect(await prepareSellerVisitRequest(VISIT)).toEqual({
      ok: false,
      error: 'Ce bien n’est pas un mandat signé de l’agence.',
    });
    state.queue = [
      { data: visitRow() },
      { data: project },
      { data: conclusion({ deed_signed_on: '2026-12-04' }) },
    ];
    expect(await prepareSellerVisitRequest(VISIT)).toEqual({
      ok: false,
      error:
        'Ce mandat est sous compromis, vendu ou terminé\u00a0: pas de visite à proposer au vendeur.',
    });
  });

  it('l’acquéreur du compromis : la visite se propose encore', async () => {
    state.queue = [
      { data: visitRow() },
      { data: project },
      { data: conclusion({ compromise_signed_on: '2026-12-01', compromise_buyer_id: 'b1' }) },
    ];
    expect((await prepareSellerVisitRequest(VISIT)).ok).toBe(true);
  });

  it('un mandat de l’agence : le message au vendeur, ses propositions à venir, ses créneaux', async () => {
    state.queue = [{ data: visitRow() }, { data: project }, { data: conclusion() }];
    const result = await prepareSellerVisitRequest(VISIT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.projectId).toBe(PROJECT);
    expect(result.seller.phone).toBe('06 39 98 41 27');
    expect(result.seller.subject).toBe('Une visite de votre bien');
    expect(result.seller.message).toContain('Bonjour M. et Mme Lopez,');
    expect(result.seller.message).toContain('Il propose le jeudi 10 décembre à 18 h.');
    // La proposition passée n'est pas dite.
    expect(result.seller.message).not.toContain('1 décembre');
    expect(result.seller.message).toContain('Il est aussi disponible le samedi matin.');
    expect(result.seller.message).toContain('Claire');
    // Le dossier du vendeur est lu dans l'agence de l'appelant, jamais archivé.
    expect(
      service.calls.some(
        (call) => call.method === 'neq' && call.args[0] === 'status' && call.args[1] === 'archived',
      ),
    ).toBe(true);
    expect(service.writes()).toEqual([]);
  });
});
