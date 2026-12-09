import { describe, expect, it } from 'vitest';

import { buildPilotageCsv, PILOTAGE_CSV_HEADER } from '@/features/pilotage/services/build-csv';
import {
  BELOW_THRESHOLD,
  buildPilotageTable,
  formatValue,
  NOTHING,
} from '@/features/pilotage/services/build-table';
import {
  chosenMonth,
  nextMonth,
  parisMonthOf,
  pilotageMonths,
  previousMonth,
} from '@/features/pilotage/services/months';
import type { PilotageAgency, PilotageCount } from '@/features/pilotage/types';
import { formatEuro } from '@/lib/format';

// Lot L — le pilotage des opérateurs : les mois, la page et l'export, sur des compteurs déjà
// comptés par la base.

const A = 'agence-a';
const B = 'agence-b';
const agencies: PilotageAgency[] = [
  { id: A, name: 'Agence du Port', searchCapCents: 5000, aiCapCents: 2000 },
  { id: B, name: 'Start Academy', searchCapCents: null, aiCapCents: null },
];
const count = (
  section: string,
  indicator: string,
  agencyId: string | null,
  value: number | null,
  sample: number,
  month = '2026-12',
): PilotageCount => ({ section, indicator, agencyId, month, value, sample });

const counts: PilotageCount[] = [
  count('vendeur', 'dossiers', null, 9, 9),
  count('vendeur', 'dossiers', A, 6, 6),
  count('vendeur', 'dossiers', B, 3, 3),
  count('vendeur', 'mandats_signes', null, 4, 4),
  count('vendeur', 'mandats_signes', A, 4, 4),
  count('vendeur', 'part_exclusifs', A, 75, 4),
  count('vendeur', 'part_exclusifs', null, 75, 4),
  count('vendeur', 'prix_mandat', A, 569000, 4),
  // Sous le seuil chez B ; le total aussi (la base l'a masqué).
  count('vendeur', 'prix_depart', B, null, 1),
  count('vendeur', 'prix_depart', null, null, 5),
  count('vendeur', 'prix_depart', A, 612000, 4),
  count('vendeur', 'depart_au_mandat', A, -5.44, 4),
  count('vendeur', 'ecart_conseiller', A, 3.06, 4),
  count('vendeur', 'delai_compromis', A, 17.4, 3),
  count('refus', 'price', null, 3, 3),
  count('refus', 'price', A, 3, 3),
  count('plateforme', 'comptes', A, 5, 5),
  count('plateforme', 'comptes_actifs', A, 4, 4),
  count('plateforme', 'comptes', null, 5, 5),
  count('plateforme', 'comptes_actifs', null, 4, 4),
  count('plateforme', 'cout_recherche_cents', A, 1960, 3),
  count('plateforme', 'cout_recherche_cents', null, 1960, 3),
  count('plateforme', 'cout_ia_millicents', A, 240500, 2),
  count('plateforme', 'cout_ia_millicents', null, 240500, 2),
];

describe('les mois du pilotage', () => {
  it('le mois de Paris, pas celui d’UTC', () => {
    expect(parisMonthOf(new Date('2026-11-30T23:30:00Z'))).toBe('2026-12');
    expect(parisMonthOf(new Date('2026-12-09T08:00:00Z'))).toBe('2026-12');
  });

  it('les mois d’août 2026 au mois en cours ; le mois choisi doit en être', () => {
    const now = new Date('2026-12-09T08:00:00Z');
    expect(pilotageMonths(now)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(chosenMonth('2026-10', now)).toBe('2026-10');
    expect(chosenMonth(undefined, now)).toBe('2026-12');
    expect(chosenMonth('2027-01', now)).toBe('2026-12');
    expect(chosenMonth('2026-7', now)).toBe('2026-12');
    expect(chosenMonth('../x', now)).toBe('2026-12');
    expect(nextMonth('2026-12')).toBe('2027-01');
    expect(previousMonth('2027-01')).toBe('2026-12');
  });
});

describe('la page du pilotage', () => {
  const table = buildPilotageTable({ agencies, counts, month: '2026-12', currentMonth: '2026-12' });
  const row = (section: string, key: string) =>
    table.sections.find((s) => s.key === section)!.rows.find((r) => r.key === key)!;
  const texts = (section: string, key: string) => row(section, key).cells.map((c) => c.text);

  it('« Total » puis une colonne par agence, dans l’ordre rendu par la base', () => {
    expect(table.columns).toEqual(['Total', 'Agence du Port', 'Start Academy']);
    expect(table.sections.map((s) => s.key)).toEqual([
      'vendeur',
      'acquereur',
      'refus',
      'prospection',
      'plateforme',
    ]);
  });

  it('un compte sans ligne vaut 0', () => {
    expect(texts('vendeur', 'dossiers')).toEqual(['9', '6', '3']);
    expect(texts('vendeur', 'mandats_signes')).toEqual(['4', '4', '0']);
    expect(texts('acquereur', 'fiches')).toEqual(['0', '0', '0']);
  });

  it('sous le seuil « < 3 », rien à compter « — », jamais un chiffre inventé', () => {
    expect(texts('vendeur', 'prix_depart')).toEqual([
      BELOW_THRESHOLD,
      formatEuro(612000),
      BELOW_THRESHOLD,
    ]);
    expect(texts('vendeur', 'prix_mandat')).toEqual([NOTHING, formatEuro(569000), NOTHING]);
    expect(row('vendeur', 'prix_depart').cells.map((c) => c.muted)).toEqual([true, false, true]);
  });

  it('les formats : part, écart signé, délai', () => {
    expect(texts('vendeur', 'part_exclusifs')[1]).toBe('75\u00a0%');
    expect(texts('vendeur', 'depart_au_mandat')[1]).toBe('−5,4\u00a0%');
    expect(texts('vendeur', 'ecart_conseiller')[1]).toBe('+3,1\u00a0%');
    expect(formatValue(0, 'signed-percent')).toBe('0\u00a0%');
    expect(texts('vendeur', 'delai_compromis')[1]).toBe('17\u00a0j');
  });

  it('les raisons de refus : seulement celles données dans le mois', () => {
    expect(row('refus', 'price').label).toBe('Le prix');
    expect(table.sections.find((s) => s.key === 'refus')!.rows.map((r) => r.key)).toEqual([
      'price',
    ]);
  });

  it('la plateforme : les comptes actifs, le coût, le coût par mandat, la part du forfait', () => {
    expect(texts('plateforme', 'comptes_actifs')).toEqual(['4 sur 5', '4 sur 5', '0 sur 0']);
    // 19,60 € de recherche et 2,405 € d'IA, arrondis au centime supérieur : 22,01 €.
    expect(texts('plateforme', 'cout')[1]).toBe('22,01\u00a0€');
    expect(texts('plateforme', 'cout_par_mandat')).toEqual(['5,50\u00a0€', '5,50\u00a0€', NOTHING]);
    // 1960 sur 5000 = 39 % ; 241 sur 2000 = 12 % ; B : 0 sur 30 € par défaut, IA non ouverte.
    expect(texts('plateforme', 'part_forfait')).toEqual([
      NOTHING,
      '39\u00a0% · 12\u00a0%',
      '0\u00a0% · —',
    ]);
  });

  it('un mois passé : pas de comptes actifs (la base n’en garde pas l’historique)', () => {
    const past = buildPilotageTable({
      agencies,
      counts,
      month: '2026-11',
      currentMonth: '2026-12',
    });
    const actifs = past.sections
      .find((s) => s.key === 'plateforme')!
      .rows.find((r) => r.key === 'comptes_actifs')!;
    expect(actifs.cells.map((c) => c.text)).toEqual([NOTHING, NOTHING, NOTHING]);
  });
});

describe('l’export du pilotage', () => {
  const csv = buildPilotageCsv({
    agencies: [
      ...agencies,
      { id: 'c', name: '=HYPERLIEN("x")', searchCapCents: null, aiCapCents: null },
    ],
    counts,
    months: ['2026-11', '2026-12'],
    currentMonth: '2026-12',
  });
  const lines = csv
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .split('\r\n');
  const cell = (line: string, header: string) =>
    line.split(';')[PILOTAGE_CSV_HEADER.indexOf(header)];

  it('un BOM, un en-tête, une ligne par mois et par agence, « Total » d’abord', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(lines).toHaveLength(1 + 2 * 4);
    expect(lines[0].split(';').slice(0, 3)).toEqual(['Mois', 'Agence', 'Dossiers vendeur créés']);
    expect(lines.slice(1).map((line) => line.split(';').slice(0, 2).join(' '))).toEqual([
      '2026-11 Total',
      '2026-11 Agence du Port',
      '2026-11 Start Academy',
      `2026-11 "'=HYPERLIEN(""x"")"`,
      '2026-12 Total',
      '2026-12 Agence du Port',
      '2026-12 Start Academy',
      `2026-12 "'=HYPERLIEN(""x"")"`,
    ]);
  });

  it('des nombres en virgule décimale ; un écart négatif reste un nombre ; sous le seuil, vide', () => {
    const port = lines[6];
    expect(cell(port, 'Dossiers vendeur créés')).toBe('6');
    expect(cell(port, 'Mandats signés dont exclusifs (%)')).toBe('75');
    expect(cell(port, 'Du départ au mandat (%)')).toBe('-5,4');
    expect(cell(port, 'Prix du vendeur au départ (€)')).toBe('612000');
    expect(cell(lines[5], 'Prix du vendeur au départ (€)')).toBe('');
    expect(cell(port, 'Coût par mandat signé (€)')).toBe('5,5');
    expect(cell(port, 'Part du forfait recherche (%)')).toBe('39,2');
  });

  it('les comptes ne valent que pour le mois en cours', () => {
    expect(cell(lines[2], 'Comptes actifs sur 30 jours (aujourd’hui)')).toBe('');
    expect(cell(lines[6], 'Comptes actifs sur 30 jours (aujourd’hui)')).toBe('4');
  });
});

// Lot L3 (Jean-Guy, 09/12) — quatre taux, calculés sur les comptes affichés du même mois.
describe('les taux du pilotage', () => {
  const rated: PilotageCount[] = [
    count('vendeur', 'rdv_conclus', null, 8, 8),
    count('vendeur', 'rdv_conclus', A, 8, 8),
    count('vendeur', 'mandats_signes', null, 2, 2),
    count('vendeur', 'mandats_signes', A, 2, 2),
    count('acquereur', 'biens_envoyes', A, 40, 40),
    count('acquereur', 'biens_envoyes', null, 40, 40),
    count('acquereur', 'visites_faites', A, 6, 6),
    count('acquereur', 'visites_faites', null, 6, 6),
    count('acquereur', 'bons_de_visite', A, 4, 4),
    count('acquereur', 'bons_de_visite', null, 4, 4),
    count('acquereur', 'offres', A, 1, 1),
    count('acquereur', 'offres', null, 1, 1),
    count('prospection', 'demarches', A, 12, 12),
    count('prospection', 'demarches', null, 12, 12),
    count('prospection', 'mandats_rentres', A, 1, 1),
    count('prospection', 'mandats_rentres', null, 1, 1),
  ];
  const table = buildPilotageTable({
    agencies,
    counts: rated,
    month: '2026-12',
    currentMonth: '2026-12',
  });
  const texts = (section: string, key: string) =>
    table.sections
      .find((s) => s.key === section)!
      .rows.find((r) => r.key === key)!
      .cells.map((c) => c.text);

  it('le taux de chaque agence et du total, « — » sans dénominateur', () => {
    expect(texts('vendeur', 'taux_signature')).toEqual(['25\u00a0%', '25\u00a0%', NOTHING]);
    expect(texts('acquereur', 'taux_visite')).toEqual(['15\u00a0%', '15\u00a0%', NOTHING]);
    expect(texts('acquereur', 'taux_offre')).toEqual(['25\u00a0%', '25\u00a0%', NOTHING]);
    expect(texts('prospection', 'taux_mandat_rentre')).toEqual(['8\u00a0%', '8\u00a0%', NOTHING]);
  });

  it('chaque taux suit son compte', () => {
    const keys = (section: string) =>
      table.sections.find((s) => s.key === section)!.rows.map((r) => r.key);
    const after = (section: string, rate: string, count: string) =>
      keys(section).indexOf(rate) > keys(section).indexOf(count);
    expect(after('vendeur', 'taux_signature', 'mandats_signes')).toBe(true);
    expect(after('acquereur', 'taux_visite', 'visites_faites')).toBe(true);
    expect(after('acquereur', 'taux_offre', 'offres')).toBe(true);
    expect(after('prospection', 'taux_mandat_rentre', 'mandats_rentres')).toBe(true);
  });

  it('l’export : le taux au dixième, vide sans dénominateur', () => {
    const lines = buildPilotageCsv({
      agencies,
      counts: rated,
      months: ['2026-12'],
      currentMonth: '2026-12',
    })
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split('\r\n');
    const cell = (line: string, header: string) => {
      const index = PILOTAGE_CSV_HEADER.indexOf(header);
      expect(index, header).toBeGreaterThan(-1);
      return line.split(';')[index];
    };
    expect(cell(lines[2], 'Rendez-vous conclus → mandats signés (%)')).toBe('25');
    expect(cell(lines[2], 'Biens envoyés → visites faites (%)')).toBe('15');
    expect(cell(lines[2], 'Bons de visite → offres (%)')).toBe('25');
    expect(cell(lines[2], 'Démarchés → mandats rentrés (%)')).toBe('8,3');
    expect(cell(lines[3], 'Rendez-vous conclus → mandats signés (%)')).toBe('');
  });
});
