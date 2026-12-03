import { describe, expect, it } from 'vitest';

import {
  addOneMonth,
  buildSuiviTaskList,
  dossierTasks,
  followUpDueOn,
  nextMarketUpdateOn,
  nextStep,
  taskLateDays,
  type SuiviTaskInput,
} from '@/features/meeting-conclusion/services/suivi-tasks';
import { NO_MANDATE_LIFE } from '@/features/mandate-life/types';

// Mission 130 — les tâches du jour : relance due, Point marché à un mois de la signature puis du
// dernier point, concurrents prêts, visite demandée ; la plus ancienne d'abord.
const NOW = new Date('2026-11-05T10:00:00+01:00');

const input = (over: Partial<SuiviTaskInput>): SuiviTaskInput => ({
  projectId: 'p1',
  sellerName: 'M. et Mme Martin',
  outcome: 'signed',
  isExample: false,
  concludedAt: '2026-10-05T09:00:00Z',
  signedAt: '2026-10-05T09:00:00Z',
  firstFollowUpOn: null,
  contacts: [],
  lastPointAt: null,
  competitorCount: 4,
  readyCount: 0,
  visits: [],
  ...over,
});

describe('un mois plus tard', () => {
  it('le même jour du mois suivant ; le 31 donne le dernier jour du mois', () => {
    expect(addOneMonth('2026-10-15')).toBe('2026-11-15');
    expect(addOneMonth('2026-10-31')).toBe('2026-11-30');
    expect(addOneMonth('2026-12-20')).toBe('2027-01-20');
    expect(addOneMonth('2027-01-31')).toBe('2027-02-28');
  });
});

describe('la relance', () => {
  it('la date posée avec la dernière relance décide', () => {
    expect(
      followUpDueOn(
        '2026-10-01T09:00:00Z',
        [
          { contactedAt: '2026-10-20T09:00:00Z', nextFollowUpOn: '2026-11-20' },
          { contactedAt: '2026-10-10T09:00:00Z', nextFollowUpOn: '2026-10-17' },
        ],
        '2026-10-08',
      ),
    ).toEqual({ day: '2026-11-20', posed: true });
  });

  it('avant toute relance, la date posée à la conclusion (M108)', () => {
    expect(followUpDueOn('2026-10-01T09:00:00Z', [], '2026-10-08')).toEqual({
      day: '2026-10-08',
      posed: true,
    });
  });

  it('sans date, 8 jours après le dernier contact (au-delà de 7 jours, M96)', () => {
    expect(followUpDueOn('2026-10-01T09:00:00Z', [], null)).toEqual({
      day: '2026-10-09',
      posed: false,
    });
    expect(
      followUpDueOn('2026-10-01T09:00:00Z', [{ contactedAt: '2026-10-20T09:00:00Z' }], null),
    ).toEqual({ day: '2026-10-28', posed: false });
  });

  it('due aujourd’hui ou en retard ; à venir sinon', () => {
    const due = input({ outcome: 'follow_up', firstFollowUpOn: '2026-11-02' });
    const list = buildSuiviTaskList([due], NOW);
    expect(list.dues.map((task) => task.kind)).toEqual(['follow_up']);
    expect(taskLateDays(list.dues[0], '2026-11-05')).toBe(3);
    const later = buildSuiviTaskList([{ ...due, firstFollowUpOn: '2026-11-12' }], NOW);
    expect(later.dues).toEqual([]);
    expect(later.next?.dueOn).toBe('2026-11-12');
  });
});

describe('le Point marché, mensuel', () => {
  it('le premier un mois après la signature, puis un mois après le dernier point', () => {
    expect(nextMarketUpdateOn('2026-10-15T09:00:00Z', '2026-10-15T09:00:00Z', null)).toBe(
      '2026-11-15',
    );
    expect(
      nextMarketUpdateOn('2026-10-15T09:00:00Z', '2026-10-15T09:00:00Z', '2026-11-16T10:00:00Z'),
    ).toBe('2026-12-16');
  });

  it('un mandat d’avant la M90 part de la date du rendez-vous', () => {
    expect(nextMarketUpdateOn(null, '2026-09-30T09:00:00Z', null)).toBe('2026-10-30');
  });

  it('un mois après la signature, le point est dû ; avant, il est à venir', () => {
    expect(buildSuiviTaskList([input({})], NOW).dues.map((task) => task.kind)).toEqual([
      'market_update',
    ]);
    const recent = buildSuiviTaskList([input({ signedAt: '2026-10-23T09:00:00Z' })], NOW);
    expect(recent.dues).toEqual([]);
    expect(recent.next).toMatchObject({ kind: 'market_update', dueOn: '2026-11-23' });
  });

  it('des points illisibles : aucun « premier point dû » n’est déduit (M98)', () => {
    expect(dossierTasks(input({ pointsUnknown: true }))).toEqual([]);
  });

  it('un mandat sans concurrent retenu n’a rien à relire', () => {
    expect(dossierTasks(input({ competitorCount: 0 }))).toEqual([]);
  });
});

describe('le démarchage et les visites', () => {
  it('des concurrents prêts : dus dès la signature', () => {
    const tasks = dossierTasks(input({ signedAt: '2026-10-23T09:00:00Z', readyCount: 3 }));
    expect(tasks.map((task) => [task.kind, task.dueOn])).toEqual([
      ['prospect', '2026-10-23'],
      ['market_update', '2026-11-23'],
    ]);
    expect(nextStep(tasks, '2026-11-05')).toMatchObject({ kind: 'prospect', count: 3 });
    // Dû dès qu'une carte est prête, jamais « en retard » depuis la signature.
    expect(taskLateDays(tasks[0], '2026-11-05')).toBe(0);
  });

  it('le démarchage : daté de la plus ancienne adresse prête, au plus tôt de la signature', () => {
    const later = dossierTasks(
      input({
        signedAt: '2026-10-23T09:00:00Z',
        readyCount: 2,
        readySince: '2026-10-28T09:00:00Z',
      }),
    ).find((task) => task.kind === 'prospect')!;
    expect(later).toMatchObject({ dueOn: '2026-10-28', readyOn: '2026-10-28' });
    const before = dossierTasks(
      input({
        signedAt: '2026-10-23T09:00:00Z',
        readyCount: 2,
        readySince: '2026-10-10T09:00:00Z',
      }),
    ).find((task) => task.kind === 'prospect')!;
    expect(before).toMatchObject({ dueOn: '2026-10-23', readyOn: '2026-10-10' });
    const unknown = dossierTasks(
      input({ signedAt: '2026-10-23T09:00:00Z', readyCount: 2, readySince: null }),
    ).find((task) => task.kind === 'prospect')!;
    expect(unknown).toMatchObject({ dueOn: '2026-10-23', readyOn: null });
  });

  it('une visite demandée est due dès sa demande, jamais en retard', () => {
    const tasks = dossierTasks(
      input({
        signedAt: '2026-10-23T09:00:00Z',
        visits: [
          { requestedAt: '2026-11-03T09:00:00Z', buyerName: 'Famille Keller' },
          { requestedAt: '2026-11-04T09:00:00Z', buyerName: 'M. et Mme Rossi' },
        ],
      }),
    );
    const visit = tasks.find((task) => task.kind === 'visit')!;
    expect(visit).toMatchObject({ dueOn: '2026-11-03', count: 2, buyerName: 'Famille Keller' });
    expect(taskLateDays(visit, '2026-11-05')).toBe(0);
  });

  // La refonte, lot B — la tâche porte les acquéreurs de ses demandes, dans l'ordre des demandes :
  // chacun a sa carte « à faire aujourd'hui » sur Acquéreurs. Une demande sans acquéreur connu n'en
  // ajoute aucun : rien n'est deviné.
  it('les visites demandées d’un mandat portent leurs acquéreurs, une entrée par demande', () => {
    const tasks = dossierTasks(
      input({
        signedAt: '2026-10-23T09:00:00Z',
        visits: [
          { requestedAt: '2026-11-04T09:00:00Z', buyerName: 'M. et Mme Rossi', buyerId: 'rossi' },
          { requestedAt: '2026-11-03T09:00:00Z', buyerName: 'Famille Keller', buyerId: 'keller' },
          { requestedAt: '2026-11-04T15:00:00Z', buyerName: 'M. et Mme Rossi', buyerId: 'rossi' },
          { requestedAt: '2026-11-05T09:00:00Z', buyerName: 'Sans fiche' },
        ],
      }),
    );
    const visit = tasks.find((task) => task.kind === 'visit')!;
    expect(visit.count).toBe(4);
    expect(visit.visitBuyers).toEqual([
      { id: 'keller', name: 'Famille Keller' },
      { id: 'rossi', name: 'M. et Mme Rossi' },
      { id: 'rossi', name: 'M. et Mme Rossi' },
    ]);
    // La ligne d'« Aujourd'hui » ne change pas : le premier demandeur, le nombre de demandes.
    expect(visit.buyerName).toBe('Famille Keller');
    expect(visit.buyerId).toBeUndefined();
  });
});

describe('« À faire aujourd’hui »', () => {
  it('toute l’agence, la plus ancienne d’abord, sans le dossier d’exemple', () => {
    const list = buildSuiviTaskList(
      [
        input({ projectId: 'mougins', sellerName: 'M. Lefebvre' }),
        input({
          projectId: 'antibes',
          outcome: 'follow_up',
          firstFollowUpOn: '2026-11-05',
        }),
        input({ projectId: 'martin', signedAt: '2026-10-23T09:00:00Z', readyCount: 3 }),
        input({ projectId: 'exemple', isExample: true, readyCount: 2 }),
      ],
      NOW,
    );
    // Par valeur, puis par ancienneté (Jean-Guy, 05/11) : relancer, Point marché, démarcher.
    expect(list.dues.map((task) => [task.projectId, task.kind])).toEqual([
      ['antibes', 'follow_up'],
      ['mougins', 'market_update'],
      ['martin', 'prospect'],
    ]);
    expect(list.next).toBeNull();
  });

  it('la carte montre sa tâche due de plus grande valeur, sinon la plus proche à venir', () => {
    const tasks = dossierTasks(
      input({
        readyCount: 2,
        visits: [{ requestedAt: '2026-11-03T09:00:00Z', buyerName: 'Famille Keller' }],
      }),
    );
    expect(nextStep(tasks, '2026-11-05')?.kind).toBe('visit');
    const later = dossierTasks(input({ signedAt: '2026-10-23T09:00:00Z' }));
    expect(nextStep(later, '2026-11-05')).toMatchObject({
      kind: 'market_update',
      dueOn: '2026-11-23',
    });
  });

  it('un dossier vendu ailleurs ou retiré n’a aucune étape', () => {
    expect(dossierTasks(input({ outcome: 'sold_elsewhere', readyCount: 2 }))).toEqual([]);
    expect(dossierTasks(input({ outcome: 'withdrawn' }))).toEqual([]);
  });

  it('rien à faire, rien à venir', () => {
    expect(buildSuiviTaskList([], NOW)).toEqual({ dues: [], next: null });
  });
});

// Lot C (Jean-Guy, 28/11) — la vie du mandat dans les tâches : le Point marché s'arrête dès l'offre
// acceptée (retouche 3) ; « Préparer le renouvellement » 30 jours avant la fin du mandat, « Faire le
// point avant la reconduction » quand elle est tacite (retouche 4) ; « Préparer l'acte » 15 jours
// avant l'acte prévu, puis « Noter la vente » le jour de l'acte ; « en retard » seulement une fois
// la date passée.
describe('la vie du mandat', () => {
  const kinds = (over: Partial<SuiviTaskInput>) =>
    dossierTasks(input(over)).map((task) => task.kind);
  const life = (over: Partial<NonNullable<SuiviTaskInput['life']>>) => ({
    ...NO_MANDATE_LIFE,
    ...over,
  });

  it('retouche 3 : le Point marché au stade « Mandat signé » seulement', () => {
    expect(kinds({ stage: 'signed' })).toContain('market_update');
    for (const stage of [
      'offer_accepted',
      'under_compromise',
      'sold',
      'ended',
      'unknown',
    ] as const) {
      expect(kinds({ stage }), stage).not.toContain('market_update');
    }
  });

  it('la fin du mandat : 30 jours avant, le renouvellement ou le point avant la reconduction', () => {
    const renewal = dossierTasks(
      input({ stage: 'signed', life: life({ endsOn: '2027-01-28' }) }),
    ).find((task) => task.kind === 'mandate_renewal');
    expect(renewal).toMatchObject({ dueOn: '2026-12-29', endsOn: '2027-01-28', tacit: false });
    const tacit = dossierTasks(
      input({ stage: 'offer_accepted', life: life({ endsOn: '2027-01-28', tacitRenewal: true }) }),
    ).find((task) => task.kind === 'mandate_renewal');
    expect(tacit).toMatchObject({ tacit: true });
    // Question 19 : aucune tâche de renouvellement sous compromis, vendu ou terminé.
    for (const stage of ['under_compromise', 'sold', 'ended'] as const) {
      expect(kinds({ stage, life: life({ endsOn: '2027-01-28' }) })).not.toContain(
        'mandate_renewal',
      );
    }
  });

  it('l’acte : préparé 15 jours avant, puis la vente à noter le jour de l’acte', () => {
    const under = (today: string) =>
      dossierTasks(
        input({
          stage: 'under_compromise',
          today,
          life: life({ compromiseSignedOn: '2026-12-05', deedPlannedOn: '2027-01-15' }),
        }),
      ).filter((task) => task.kind === 'deed_prepare' || task.kind === 'sale_record');
    expect(under('2026-12-20')).toMatchObject([
      { kind: 'deed_prepare', dueOn: '2026-12-31', deedPlannedOn: '2027-01-15' },
    ]);
    expect(under('2027-01-15')).toMatchObject([{ kind: 'sale_record', dueOn: '2027-01-15' }]);
    expect(under('2027-01-20')).toMatchObject([{ kind: 'sale_record', dueOn: '2027-01-15' }]);
  });

  it('« en retard » seulement une fois la date passée', () => {
    const [renewal] = dossierTasks(
      input({ stage: 'signed', competitorCount: 0, life: life({ endsOn: '2027-01-28' }) }),
    );
    expect(taskLateDays(renewal, '2027-01-10')).toBe(0);
    expect(taskLateDays(renewal, '2027-01-28')).toBe(0);
    expect(taskLateDays(renewal, '2027-01-31')).toBe(3);
    const [prepare] = dossierTasks(
      input({
        stage: 'under_compromise',
        competitorCount: 0,
        today: '2027-01-10',
        life: life({ compromiseSignedOn: '2026-12-05', deedPlannedOn: '2027-01-15' }),
      }),
    );
    expect(taskLateDays(prepare, '2027-01-14')).toBe(0);
    const [record] = dossierTasks(
      input({
        stage: 'under_compromise',
        competitorCount: 0,
        today: '2027-01-17',
        life: life({ compromiseSignedOn: '2026-12-05', deedPlannedOn: '2027-01-15' }),
      }),
    );
    expect(taskLateDays(record, '2027-01-15')).toBe(0);
    expect(taskLateDays(record, '2027-01-17')).toBe(2);
  });

  it('l’ordre : l’acte, puis le renouvellement, puis la relance d’un vendeur', () => {
    const list = buildSuiviTaskList(
      [
        input({
          projectId: 'relance',
          outcome: 'follow_up',
          competitorCount: 0,
          firstFollowUpOn: '2026-11-01',
        }),
        input({
          projectId: 'fin',
          stage: 'signed',
          competitorCount: 0,
          life: life({ endsOn: '2026-11-20' }),
        }),
        input({
          projectId: 'acte',
          stage: 'under_compromise',
          competitorCount: 0,
          today: '2026-11-05',
          life: life({ compromiseSignedOn: '2026-10-20', deedPlannedOn: '2026-11-15' }),
        }),
      ],
      NOW,
    );
    expect(list.dues.map((task) => task.kind)).toEqual([
      'deed_prepare',
      'mandate_renewal',
      'follow_up',
    ]);
  });
});

// Lot D (Jean-Guy, 03/12) — sous compromis, vendu ou terminé sans vente : ni « Organiser la visite »
// pour un nouvel acquéreur, ni démarchage de ses concurrents ; le mandat qui vit garde les deux.
describe('un mandat clos', () => {
  const visit = { requestedAt: '2026-12-01T10:00:00Z', buyerName: 'Famille Keller', buyerId: 'b1' };
  const kinds = (over: Partial<SuiviTaskInput>) =>
    dossierTasks(input({ readyCount: 2, visits: [visit], ...over })).map((task) => task.kind);

  it('un mandat qui vit : la visite et le démarchage', () => {
    expect(kinds({})).toEqual(expect.arrayContaining(['visit', 'prospect']));
  });

  it('un mandat clos : ni visite d’un nouvel acquéreur à organiser, ni démarchage', () => {
    const tasks = kinds({ mandateClosed: true });
    expect(tasks).not.toContain('visit');
    expect(tasks).not.toContain('prospect');
  });

  it('un mandat clos : la visite de l’acquéreur du compromis reste à organiser', () => {
    const saleBuyer = {
      ...visit,
      buyerName: 'Famille Keller',
      buyerId: 'keller',
      ofSaleBuyer: true,
    };
    const task = dossierTasks(input({ mandateClosed: true, visits: [saleBuyer] })).find(
      (entry) => entry.kind === 'visit',
    );
    expect(task?.buyerName).toBe('Famille Keller');
  });

  it('un mandat clos : une visite déjà confirmée garde sa ligne, avec la mention (lot F)', () => {
    const confirmed = { ...visit, buyerName: 'La famille Moreau', buyerId: 'b2', confirmed: true };
    const tasks = dossierTasks(
      input({
        mandateClosed: true,
        stage: 'under_compromise',
        visits: [visit, confirmed],
        readyCount: 2,
      }),
    );
    const visitTasks = tasks.filter((entry) => entry.kind === 'visit');
    expect(visitTasks).toHaveLength(1);
    expect(visitTasks[0]!.count).toBe(1);
    expect(visitTasks[0]!.buyerName).toBe('La famille Moreau');
    expect(visitTasks[0]!.closedStage).toBe('Sous compromis');
    expect(tasks.map((entry) => entry.kind)).not.toContain('prospect');
  });

  it('une visite confirmée n’est plus « à organiser » ; les autres le restent (lot F)', () => {
    const confirmed = { ...visit, buyerName: 'La famille Moreau', buyerId: 'b2', confirmed: true };
    const only = dossierTasks(input({ visits: [confirmed] })).filter(
      (entry) => entry.kind === 'visit',
    );
    expect(only).toEqual([]);
    const both = dossierTasks(input({ visits: [visit, confirmed] })).filter(
      (entry) => entry.kind === 'visit',
    );
    expect(both).toHaveLength(1);
    expect(both[0]!.count).toBe(1);
    expect(both[0]!.closedStage).toBeUndefined();
  });
});
