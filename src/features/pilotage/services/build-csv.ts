import { csvCell } from '@/features/expert-mode/services/comparison-csv';
import {
  budgetShares,
  costPerMandateCents,
  countOf,
  indexCounts,
  rateOf,
} from '@/features/pilotage/services/build-table';
import {
  COUNTED_SECTIONS,
  REFUSAL_KEYS,
  REFUSAL_LABELS,
  type PilotageFormat,
} from '@/features/pilotage/services/indicators';
import type { PilotageAgency, PilotageCount } from '@/features/pilotage/types';

// Lot L — l'export du pilotage : tous les mois, au format large — une ligne par mois et par
// agence (« Total » d'abord), une colonne par compteur. Point-virgule, virgule décimale, BOM UTF-8
// (Excel en français l'ouvre tel quel, comme l'export du comparatif, M110). Une valeur que la page
// ne montre pas (sous le seuil, ou rien à compter) reste vide. Pur.

const UNITS: Record<PilotageFormat, string> = {
  count: '',
  euros: ' (€)',
  percent: ' (%)',
  'signed-percent': ' (%)',
  days: ' (jours)',
};

// Un nombre, jamais du texte : pas de garde de formule (un « -2,8 » reste un nombre).
function numberCell(value: number | null, decimals: number): string {
  if (value == null || !Number.isFinite(value)) return '';
  const factor = 10 ** decimals;
  return String(Math.round(value * factor) / factor).replace('.', ',');
}

const DECIMALS: Record<PilotageFormat, number> = {
  count: 0,
  euros: 0,
  percent: 1,
  'signed-percent': 1,
  days: 0,
};

export const PILOTAGE_CSV_HEADER = [
  'Mois',
  'Agence',
  ...COUNTED_SECTIONS.flatMap((section) =>
    section.indicators.map(
      (indicator) => `${indicator.csvLabel ?? indicator.label}${UNITS[indicator.format]}`,
    ),
  ),
  ...REFUSAL_KEYS.map((reason) => `Refus\u00a0: ${REFUSAL_LABELS[reason].toLowerCase()}`),
  'Comptes (aujourd’hui)',
  'Comptes actifs sur 30 jours (aujourd’hui)',
  'Coût recherche et veille (€)',
  'Coût IA (€)',
  'Coût par mandat signé (€)',
  'Part du forfait recherche (%)',
  'Part du forfait IA (%)',
];

export function buildPilotageCsv(input: {
  agencies: PilotageAgency[];
  counts: PilotageCount[];
  months: string[];
  currentMonth: string;
}): string {
  const at = indexCounts(input.counts);
  const lines = [PILOTAGE_CSV_HEADER.map(csvCell).join(';')];
  for (const month of input.months) {
    const columns: (PilotageAgency | null)[] = [null, ...input.agencies];
    for (const agency of columns) {
      const agencyId = agency?.id ?? null;
      const current = month === input.currentMonth;
      const shares = agency ? budgetShares(at, agency, month) : null;
      const cells = [
        month,
        csvCell(agency?.name ?? 'Total'),
        ...COUNTED_SECTIONS.flatMap((section) =>
          section.indicators.map((indicator) => {
            if (indicator.rate) {
              return numberCell(rateOf(at, section.key, indicator.rate, agencyId, month), 1);
            }
            const count = at(section.key, indicator.key, agencyId, month);
            return indicator.format === 'count'
              ? numberCell(countOf(count), 0)
              : numberCell(count?.value ?? null, DECIMALS[indicator.format]);
          }),
        ),
        ...REFUSAL_KEYS.map((reason) =>
          numberCell(countOf(at('refus', reason, agencyId, month)), 0),
        ),
        current ? numberCell(countOf(at('plateforme', 'comptes', agencyId, month)), 0) : '',
        current ? numberCell(countOf(at('plateforme', 'comptes_actifs', agencyId, month)), 0) : '',
        numberCell(countOf(at('plateforme', 'cout_recherche_cents', agencyId, month)) / 100, 2),
        numberCell(
          Math.ceil(countOf(at('plateforme', 'cout_ia_millicents', agencyId, month)) / 1000) / 100,
          2,
        ),
        numberCell(
          (() => {
            const cents = costPerMandateCents(at, agencyId, month);
            return cents == null ? null : cents / 100;
          })(),
          2,
        ),
        numberCell(shares?.search ?? null, 1),
        numberCell(shares?.ai ?? null, 1),
      ];
      lines.push(cells.join(';'));
    }
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
