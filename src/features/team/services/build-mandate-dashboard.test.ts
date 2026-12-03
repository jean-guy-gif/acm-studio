import { describe, expect, it } from 'vitest';

import {
  buildMandateDashboard,
  type DashboardConclusion,
} from '@/features/team/services/build-mandate-dashboard';

// Mission 110 — le tableau de la prise de mandat, à l'intérieur de l'agence.
const T0 = '2026-10-01T10:00:00.000Z';
const at = (days: number) => new Date(Date.parse(T0) + days * 86_400_000).toISOString();

const projects = [
  { id: 'a1', advisorId: 'anne', isExample: false },
  { id: 'a2', advisorId: 'anne', isExample: false },
  { id: 'b1', advisorId: 'bruno', isExample: false },
  { id: 'b2', advisorId: 'bruno', isExample: false },
  { id: 'b3', advisorId: 'bruno', isExample: false },
  { id: 'b4', advisorId: 'bruno', isExample: false },
  // Le dossier d'exemple : jamais compté, même conclu « signé ».
  { id: 'ex', advisorId: 'anne', isExample: true },
];
const conclusions = [
  {
    projectId: 'a1',
    outcome: 'signed',
    mandateType: 'exclusive',
    concludedAt: T0,
    signedAt: T0,
    firstOutcome: 'signed',
    objections: [],
  },
  {
    projectId: 'a2',
    outcome: 'signed',
    mandateType: 'simple',
    concludedAt: T0,
    signedAt: at(10),
    firstOutcome: 'follow_up',
    objections: ['price'],
  },
  {
    projectId: 'b1',
    outcome: 'follow_up',
    mandateType: null,
    concludedAt: T0,
    signedAt: null,
    firstOutcome: 'follow_up',
    objections: ['price', 'timing'],
  },
  // Première issue « vendu ailleurs », puis signé : après relance (tout sauf « signé »).
  {
    projectId: 'b2',
    outcome: 'signed',
    mandateType: null,
    concludedAt: T0,
    signedAt: at(20),
    firstOutcome: 'sold_elsewhere',
    objections: ['nimporte'],
  },
  // Signé quelques heures après une première issue « à relancer » : après relance.
  {
    projectId: 'b3',
    outcome: 'signed',
    mandateType: 'exclusive',
    concludedAt: T0,
    signedAt: at(0.1),
    firstOutcome: 'follow_up',
    objections: [],
  },
  // Parcours inconnu : compté à part.
  {
    projectId: 'b4',
    outcome: 'signed',
    mandateType: null,
    concludedAt: T0,
    signedAt: T0,
    firstOutcome: null,
    objections: [],
  },
  {
    projectId: 'ex',
    outcome: 'signed',
    mandateType: 'exclusive',
    concludedAt: T0,
    signedAt: T0,
    firstOutcome: 'signed',
    objections: ['exclusivity'],
  },
  // Une conclusion d'un dossier inconnu (autre agence, archivé) : ignorée.
  {
    projectId: 'autre',
    outcome: 'signed',
    mandateType: 'exclusive',
    concludedAt: T0,
    signedAt: T0,
    firstOutcome: 'signed',
    objections: [],
  },
];
const advisors = [
  { id: 'anne', name: 'Anne' },
  { id: 'bruno', name: 'Bruno' },
  { id: 'claire', name: 'Claire' },
];

describe('le tableau de la prise de mandat', () => {
  const dashboard = buildMandateDashboard({ projects, conclusions, advisors });

  it('pour l’agence : sans l’exemple, ni un dossier qui n’est pas le sien', () => {
    expect(dashboard.agency).toMatchObject({
      meetings: 6,
      signed: 5,
      signedAtMeeting: 1,
      signedAfterFollowUp: 3,
      signedUnknownPath: 1,
      // 2 exclusifs sur 3 mandats typés.
      exclusiveShare: 2 / 3,
      // 0,1, 10 et 20 jours après le rendez-vous : médiane 10.
      medianDaysToSignature: 10,
    });
    expect(dashboard.agency.objections).toEqual([
      { objection: 'price', label: 'Le prix', count: 2 },
      { objection: 'timing', label: 'Le délai', count: 1 },
    ]);
  });

  it('par conseiller, sans celui qui n’a mené aucun rendez-vous', () => {
    expect(
      dashboard.advisors.map((advisor) => [advisor.name, advisor.meetings, advisor.signed]),
    ).toEqual([
      ['Bruno', 4, 3],
      ['Anne', 2, 2],
    ]);
    expect(dashboard.advisors[1].exclusiveShare).toBe(0.5);
  });
});

// Mission 111 — une ligne créée par la seule saisie du prix au Live n'est pas un rendez-vous mené.
describe('les rendez-vous menés (mission 111)', () => {
  it('ne comptent que les conclusions qui ont une issue', () => {
    const dashboard = buildMandateDashboard({
      projects: [
        { id: 'live', advisorId: 'anne', isExample: false },
        { id: 'done', advisorId: 'anne', isExample: false },
      ],
      conclusions: [
        {
          projectId: 'live',
          outcome: null,
          mandateType: null,
          concludedAt: null,
          signedAt: null,
          firstOutcome: null,
          objections: [],
        },
        {
          projectId: 'done',
          outcome: 'signed',
          mandateType: 'exclusive',
          concludedAt: T0,
          signedAt: T0,
          firstOutcome: 'signed',
          objections: [],
        },
      ],
      advisors: [{ id: 'anne', name: 'Anne' }],
    });
    expect(dashboard.agency.meetings).toBe(1);
    expect(dashboard.agency.signedAtMeeting).toBe(1);
    expect(dashboard.agency.signedUnknownPath).toBe(0);
    expect(dashboard.advisors[0].meetings).toBe(1);
  });
});

// Mission 115 — les collaborations obtenues avec un confrère, comptées à part, agence et conseiller,
// jamais celles du dossier d'exemple ni d'un dossier qui n'est pas le sien.
describe('les collaborations obtenues (mission 115)', () => {
  it('comptées à part, sans l’exemple ni un dossier étranger', () => {
    const dashboard = buildMandateDashboard({
      projects,
      conclusions,
      advisors,
      collaborations: [
        { projectId: 'a1' },
        { projectId: 'b1' },
        { projectId: 'b1' },
        { projectId: 'ex' },
        { projectId: 'autre' },
      ],
    });
    expect(dashboard.agency.collaborations).toBe(3);
    expect(dashboard.advisors.find((a) => a.advisorId === 'anne')?.collaborations).toBe(1);
    expect(dashboard.advisors.find((a) => a.advisorId === 'bruno')?.collaborations).toBe(2);
  });

  it('zéro sans collaboration', () => {
    expect(buildMandateDashboard({ projects, conclusions, advisors }).agency.collaborations).toBe(
      0,
    );
  });
});

describe('l’écart moyen des mandats signés (mission 130)', () => {
  it('moyenne des écarts des mandats dont les deux prix sont connus, sans l’exemple', () => {
    const dashboard = buildMandateDashboard({
      projects,
      conclusions: [
        { ...conclusions[0], sellerPerceivedPrice: 400_000, commercializationPrice: 360_000 },
        { ...conclusions[1], sellerPerceivedPrice: 300_000, commercializationPrice: 300_000 },
        {
          projectId: 'ex',
          outcome: 'signed',
          mandateType: 'exclusive',
          concludedAt: T0,
          signedAt: T0,
          firstOutcome: 'signed',
          objections: [],
          sellerPerceivedPrice: 100_000,
          commercializationPrice: 10_000,
        },
      ],
      advisors,
    });
    expect(dashboard.agency.averagePriceGap).toBe(-5);
  });

  it('sans prix connus, rien à moyenner', () => {
    expect(buildMandateDashboard({ projects, conclusions, advisors }).agency.averagePriceGap).toBe(
      null,
    );
  });
});

// Lot C (question 20) — les mandats vendus, le délai du mandat au compromis (sur tous les
// compromis notés), l'écart entre le dernier prix du mandat et le prix de vente.
describe('la vie du mandat (lot C)', () => {
  const sale = (
    over: Partial<DashboardConclusion> & { projectId: string },
  ): DashboardConclusion => ({
    outcome: 'signed',
    mandateType: 'exclusive',
    concludedAt: '2026-09-01T10:00:00.000Z',
    signedAt: '2026-09-01T10:00:00.000Z',
    firstOutcome: 'signed',
    objections: [],
    ...over,
  });
  const dashboard = buildMandateDashboard({
    projects: [
      { id: 's1', advisorId: 'anne', isExample: false },
      { id: 's2', advisorId: 'anne', isExample: false },
      { id: 's3', advisorId: 'anne', isExample: false },
      { id: 'ex', advisorId: 'anne', isExample: true },
    ],
    conclusions: [
      // Vendu 1 560 000 € sur un mandat baissé à 1 590 000 € ; compromis 24 jours après.
      sale({
        projectId: 's1',
        compromiseSignedOn: '2026-09-25',
        deedSignedOn: '2026-11-20',
        salePrice: 1_560_000,
        mandatePrice: 1_590_000,
      }),
      // Sous compromis, 40 jours après : il compte dans le délai, pas dans les ventes.
      sale({ projectId: 's2', compromiseSignedOn: '2026-10-11', mandatePrice: 700_000 }),
      // Vendu au prix du mandat ; compromis 10 jours après.
      sale({
        projectId: 's3',
        compromiseSignedOn: '2026-09-11',
        deedSignedOn: '2026-11-01',
        salePrice: 500_000,
        mandatePrice: 500_000,
      }),
      // L'exemple ne compte jamais.
      sale({
        projectId: 'ex',
        compromiseSignedOn: '2026-09-02',
        deedSignedOn: '2026-10-01',
        salePrice: 1,
        mandatePrice: 2,
      }),
    ],
    advisors: [{ id: 'anne', name: 'Anne' }],
  });

  it('vendus, délai médian au compromis, écart au prix du mandat', () => {
    expect(dashboard.agency.sold).toBe(2);
    expect(dashboard.agency.medianDaysToCompromise).toBe(24);
    // (−1,887 % + 0 %) / 2.
    expect(dashboard.agency.averageSaleGap).toBeCloseTo(-0.94, 2);
    expect(dashboard.advisors[0]).toMatchObject({ sold: 2, medianDaysToCompromise: 24 });
  });

  it('sans vente ni compromis : rien à dire', () => {
    const empty = buildMandateDashboard({
      projects: [{ id: 'x', advisorId: 'anne', isExample: false }],
      conclusions: [sale({ projectId: 'x' })],
      advisors: [{ id: 'anne', name: 'Anne' }],
    });
    expect(empty.agency).toMatchObject({
      sold: 0,
      medianDaysToCompromise: null,
      averageSaleGap: null,
    });
  });
});
