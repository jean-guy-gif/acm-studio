import { describe, expect, it } from 'vitest';

import {
  PROPOSAL_MAX,
  PROPOSAL_TIMES,
  cleanProposals,
  cleanProposalMoments,
  clientProposalMoment,
  proposalDayBounds,
  proposalMoment,
  proposalRowStatus,
  proposalsAsOf,
  parisDayAndTime,
  upcomingProposals,
  sendableProposals,
} from '@/features/buyer-deck/services/visit-proposals';
import { formatProposedMoment } from '@/lib/format';

// Lot K (Jean-Guy, 07/12) — l'acquéreur propose jusqu'à trois jours et heures de visite.
// Lundi 07/12/2026 à 22 h, heure de Paris (21 h UTC, l'hiver).
const now = new Date('2026-12-07T21:00:00Z');

describe('proposalMoment — un jour et une heure, à l’heure de Paris', () => {
  it('l’hiver : 18 h à Paris est 17 h UTC', () => {
    expect(proposalMoment('2026-12-10', '18:00')?.toISOString()).toBe('2026-12-10T17:00:00.000Z');
  });

  it('l’été : 18 h à Paris est 16 h UTC', () => {
    expect(proposalMoment('2027-06-10', '18:00')?.toISOString()).toBe('2027-06-10T16:00:00.000Z');
  });

  it('les jours du changement d’heure : le 28/03 et le 31/10/2027', () => {
    expect(proposalMoment('2027-03-28', '10:00')?.toISOString()).toBe('2027-03-28T08:00:00.000Z');
    expect(proposalMoment('2027-10-31', '10:00')?.toISOString()).toBe('2027-10-31T09:00:00.000Z');
  });

  it('une heure hors de la liste ou un jour impossible : rien', () => {
    expect(proposalMoment('2026-12-10', '18:07')).toBeNull();
    expect(proposalMoment('2026-12-10', '07:45')).toBeNull();
    expect(proposalMoment('2026-12-10', '21:00')).toBeNull();
    expect(proposalMoment('2026-02-30', '18:00')).toBeNull();
    expect(proposalMoment('', '18:00')).toBeNull();
  });
});

describe('PROPOSAL_TIMES — au quart d’heure, de 8 h à 20 h 45', () => {
  it('commence à 08:00, finit à 20:45, 52 heures', () => {
    expect(PROPOSAL_TIMES[0]).toBe('08:00');
    expect(PROPOSAL_TIMES.at(-1)).toBe('20:45');
    expect(PROPOSAL_TIMES).toHaveLength(52);
  });
});

describe('cleanProposals — ce que relit le serveur', () => {
  it('rien : rien', () => {
    expect(cleanProposals([], now)).toEqual({ ok: true, moments: [] });
    expect(cleanProposals(undefined, now)).toEqual({ ok: true, moments: [] });
  });

  it('triées, sans doublon', () => {
    expect(
      cleanProposals(
        [
          { day: '2026-12-12', time: '10:30' },
          { day: '2026-12-10', time: '18:00' },
          { day: '2026-12-12', time: '10:30' },
        ],
        now,
      ),
    ).toEqual({
      ok: true,
      moments: ['2026-12-10T17:00:00.000Z', '2026-12-12T09:30:00.000Z'],
    });
  });

  it('plus de trois : refusé', () => {
    const four = ['10', '11', '12', '14'].map((day) => ({ day: `2026-12-${day}`, time: '18:00' }));
    expect(four).toHaveLength(PROPOSAL_MAX + 1);
    expect(cleanProposals(four, now)).toEqual({ ok: false, error: 'refused' });
  });

  it('une ligne à moitié remplie, une heure hors de la liste : refusé', () => {
    expect(cleanProposals([{ day: '2026-12-10', time: '' }], now)).toEqual({
      ok: false,
      error: 'refused',
    });
    expect(cleanProposals([{ day: '2026-12-10', time: '18:10' }], now)).toEqual({
      ok: false,
      error: 'refused',
    });
    expect(cleanProposals('2026-12-10T17:00:00Z', now)).toEqual({ ok: false, error: 'refused' });
  });

  it('moins d’une heure après maintenant, ou au-delà de trois mois : refusé', () => {
    // Mardi 08/12 à 8 h : dans plus d'une heure, accepté.
    expect(cleanProposals([{ day: '2026-12-08', time: '08:00' }], now).ok).toBe(true);
    // Lundi 07/12 à 20 h 45 : passé.
    expect(cleanProposals([{ day: '2026-12-07', time: '20:45' }], now).ok).toBe(false);
    // Dans trois mois tout juste : accepté ; le lendemain : refusé.
    expect(cleanProposals([{ day: '2027-03-07', time: '18:00' }], now).ok).toBe(true);
    expect(cleanProposals([{ day: '2027-03-08', time: '18:00' }], now).ok).toBe(false);
  });
});

describe('les lignes de l’écran', () => {
  it('vide, à moitié remplie, hors des bornes, bonne', () => {
    expect(proposalRowStatus({ day: '', time: '' }, now)).toBe('empty');
    expect(proposalRowStatus({ day: '2026-12-10', time: '' }, now)).toBe('incomplete');
    expect(proposalRowStatus({ day: '', time: '18:00' }, now)).toBe('incomplete');
    expect(proposalRowStatus({ day: '2026-12-07', time: '20:45' }, now)).toBe('outOfRange');
    expect(proposalRowStatus({ day: '2027-04-01', time: '18:00' }, now)).toBe('outOfRange');
    expect(proposalRowStatus({ day: '2026-12-10', time: '18:00' }, now)).toBe('ok');
  });

  it('seules les lignes bonnes partent', () => {
    expect(
      sendableProposals(
        [
          { day: '2026-12-10', time: '18:00' },
          { day: '2026-12-11', time: '' },
          { day: '', time: '' },
        ],
        now,
      ),
    ).toEqual([{ day: '2026-12-10', time: '18:00' }]);
  });

  it('le champ du jour : d’aujourd’hui à trois mois, jours de Paris', () => {
    expect(proposalDayBounds(now)).toEqual({ min: '2026-12-07', max: '2027-03-07' });
    // Le 07/12 à 23 h 30 UTC : déjà le 08/12 à Paris (0 h 30).
    expect(proposalDayBounds(new Date('2026-12-07T23:30:00Z')).min).toBe('2026-12-08');
  });
});

describe('ce qui se lit', () => {
  it('pour l’acquéreur, dans sa langue', () => {
    expect(clientProposalMoment('2026-12-10T17:00:00.000Z', 'fr')).toBe('jeudi 10 décembre à 18 h');
    expect(clientProposalMoment('2026-12-12T09:30:00.000Z', 'fr')).toBe(
      'samedi 12 décembre à 10 h 30',
    );
    expect(clientProposalMoment('2026-12-10T17:00:00.000Z', 'en')).toBe(
      'Thursday 10 December at 6:00 pm',
    );
  });

  it('pour le conseiller, tel quel : « jeudi 10/12 à 18 h »', () => {
    expect(formatProposedMoment('2026-12-10T17:00:00.000Z', now)).toBe('jeudi 10/12 à 18 h');
    expect(formatProposedMoment('2026-12-12T09:30:00.000Z', now)).toBe('samedi 12/12 à 10 h 30');
    expect(formatProposedMoment('2027-01-07T17:00:00.000Z', now)).toBe('jeudi 07/01/2027 à 18 h');
  });
});

describe('proposalsAsOf — une proposition passée, pour l’écrire en gris', () => {
  it('passée ou à venir', () => {
    expect(proposalsAsOf(['2026-12-07T09:00:00.000Z', '2026-12-10T17:00:00.000Z'], now)).toEqual([
      { at: '2026-12-07T09:00:00.000Z', past: true },
      { at: '2026-12-10T17:00:00.000Z', past: false },
    ]);
  });
});

describe('« Confirmer la visite » : sa première proposition à venir', () => {
  it('les passées sont laissées ; le jour et l’heure à Paris', () => {
    expect(
      upcomingProposals(['2026-12-07T09:00:00.000Z', '2026-12-10T17:00:00.000Z'], now),
    ).toEqual(['2026-12-10T17:00:00.000Z']);
    expect(parisDayAndTime('2026-12-10T17:00:00.000Z')).toEqual({
      day: '2026-12-10',
      time: '18:00',
    });
    expect(parisDayAndTime('2027-06-10T16:00:00.000Z')).toEqual({
      day: '2027-06-10',
      time: '18:00',
    });
    expect(parisDayAndTime('pas une date')).toBeNull();
  });
});

describe('le merci du lien, juste après l’envoi : comme la base les gardera', () => {
  it('triées, sans doublon', () => {
    expect(
      cleanProposalMoments([
        { day: '2026-12-12', time: '10:30' },
        { day: '2026-12-10', time: '18:00' },
        { day: '2026-12-12', time: '10:30' },
      ]),
    ).toEqual(['2026-12-10T17:00:00.000Z', '2026-12-12T09:30:00.000Z']);
  });
});
