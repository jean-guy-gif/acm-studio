import {
  COUNTED_SECTIONS,
  DEFAULT_SEARCH_CAP_CENTS,
  REFUSAL_KEYS,
  REFUSAL_HELP,
  REFUSAL_LABELS,
  type PilotageFormat,
} from '@/features/pilotage/services/indicators';
import type { PilotageAgency, PilotageCount } from '@/features/pilotage/types';
import { formatEuro, formatNumber, formatPercent } from '@/lib/format';

// Lot L — la page du pilotage pour un mois : une section par espace, une ligne par compteur, la
// colonne « Total » puis une colonne par agence (maquette L0). Pur.
//
//   • un compte sans ligne vaut 0 ;
//   • une médiane, une moyenne, une part ou un délai sans fait : « — » ; sous le seuil (la base l'a
//     rendu nul, sur moins de trois faits) : « < 3 » ;
//   • les comptes actifs ne valent que pour le mois en cours : la base ne garde pas l'historique
//     des connexions ;
//   • la part du forfait se lit sur les plafonds d'aujourd'hui, par agence (pas de total).

export const BELOW_THRESHOLD = '<\u00a03';
export const NOTHING = '—';

export type PilotageCell = { text: string; muted: boolean };
export type PilotageTableRow = {
  key: string;
  label: string;
  help?: string;
  sub?: boolean;
  // [Total, puis une cellule par agence, dans l'ordre des colonnes].
  cells: PilotageCell[];
};
export type PilotageTableSection = {
  key: string;
  title: string;
  kicker: string;
  rows: PilotageTableRow[];
};
export type PilotageTable = {
  month: string;
  // « Total », puis le nom de chaque agence.
  columns: string[];
  sections: PilotageTableSection[];
};

export type CountIndex = (
  section: string,
  indicator: string,
  agencyId: string | null,
  month: string,
) => PilotageCount | undefined;

export function indexCounts(counts: PilotageCount[]): CountIndex {
  const byKey = new Map<string, PilotageCount>();
  for (const count of counts) {
    byKey.set(`${count.section}|${count.indicator}|${count.agencyId ?? ''}|${count.month}`, count);
  }
  return (section, indicator, agencyId, month) =>
    byKey.get(`${section}|${indicator}|${agencyId ?? ''}|${month}`);
}

// Un compte : la valeur, 0 sans ligne.
export function countOf(count: PilotageCount | undefined): number {
  return count?.value ?? 0;
}

function shown(text: string): PilotageCell {
  return { text, muted: false };
}
function muted(text: string): PilotageCell {
  return { text, muted: true };
}

export function formatValue(value: number, format: PilotageFormat): string {
  switch (format) {
    case 'count':
      return formatNumber(value, { maxDecimals: 0 });
    case 'euros':
      return formatEuro(Math.round(value));
    case 'percent':
      return formatPercent(value, { maxDecimals: 0 });
    case 'signed-percent': {
      const rounded = Math.round(value * 10) / 10;
      // Un écart nul s'écrit sans signe (M97) ; un écart négatif porte déjà le vrai signe moins.
      return rounded > 0
        ? `+${formatPercent(rounded, { maxDecimals: 1 })}`
        : formatPercent(rounded, { maxDecimals: 1 });
    }
    case 'days':
      return `${formatNumber(Math.round(value), { maxDecimals: 0 })}\u00a0j`;
  }
}

// Lot L3 — un taux sur les comptes du mois : le numérateur sur le dénominateur, en % ; rien sans
// dénominateur.
export function rateOf(
  at: CountIndex,
  section: string,
  rate: { numerator: string; denominator: string },
  agencyId: string | null,
  month: string,
): number | null {
  const denominator = countOf(at(section, rate.denominator, agencyId, month));
  return denominator > 0
    ? (countOf(at(section, rate.numerator, agencyId, month)) / denominator) * 100
    : null;
}

function cellOf(count: PilotageCount | undefined, format: PilotageFormat): PilotageCell {
  if (format === 'count') return shown(formatValue(countOf(count), 'count'));
  if (!count || count.sample === 0) return muted(NOTHING);
  if (count.value == null) return muted(BELOW_THRESHOLD);
  return shown(formatValue(count.value, format));
}

// Le coût du mois, en centimes : la recherche (veille comprise) et l'IA, arrondie au centime
// supérieur comme le budget d'IA (M151).
export function costCents(at: CountIndex, agencyId: string | null, month: string): number {
  return (
    countOf(at('plateforme', 'cout_recherche_cents', agencyId, month)) +
    Math.ceil(countOf(at('plateforme', 'cout_ia_millicents', agencyId, month)) / 1000)
  );
}

export function costPerMandateCents(
  at: CountIndex,
  agencyId: string | null,
  month: string,
): number | null {
  const signed = countOf(at('vendeur', 'mandats_signes', agencyId, month));
  return signed > 0 ? costCents(at, agencyId, month) / signed : null;
}

// La part du forfait d'une agence, en % : la recherche sur son plafond (30 € s'il n'est pas
// posé), l'IA sur le sien (rien s'il n'est pas posé : l'IA est fermée).
export function budgetShares(
  at: CountIndex,
  agency: PilotageAgency,
  month: string,
): { search: number; ai: number | null } {
  const searchCap = agency.searchCapCents ?? DEFAULT_SEARCH_CAP_CENTS;
  const searchSpent = countOf(at('plateforme', 'cout_recherche_cents', agency.id, month));
  const aiSpent = Math.ceil(
    countOf(at('plateforme', 'cout_ia_millicents', agency.id, month)) / 1000,
  );
  return {
    search: searchCap > 0 ? (searchSpent / searchCap) * 100 : 0,
    ai: agency.aiCapCents && agency.aiCapCents > 0 ? (aiSpent / agency.aiCapCents) * 100 : null,
  };
}

function euroCents(cents: number): string {
  return formatEuro(cents / 100, { minDecimals: 2, maxDecimals: 2 });
}

export function buildPilotageTable(input: {
  agencies: PilotageAgency[];
  counts: PilotageCount[];
  month: string;
  currentMonth: string;
}): PilotageTable {
  const { agencies, month } = input;
  const at = indexCounts(input.counts);
  const columns: (string | null)[] = [null, ...agencies.map((agency) => agency.id)];

  const countedSections: PilotageTableSection[] = COUNTED_SECTIONS.map((section) => ({
    key: section.key,
    title: section.title,
    kicker: section.kicker,
    rows: section.indicators.map((indicator) => ({
      key: indicator.key,
      label: indicator.label,
      help: indicator.help,
      sub: indicator.sub,
      cells: columns.map((agencyId) => {
        if (indicator.rate) {
          const rate = rateOf(at, section.key, indicator.rate, agencyId, month);
          return rate == null ? muted(NOTHING) : shown(formatValue(rate, 'percent'));
        }
        return cellOf(at(section.key, indicator.key, agencyId, month), indicator.format);
      }),
    })),
  }));

  // Les raisons de refus : une ligne par raison donnée dans le mois.
  const refusal: PilotageTableSection = {
    key: 'refus',
    title: 'Raisons de refus',
    kicker: '«\u00a0Pas pour moi\u00a0», en présentation, sur le lien et après la visite',
    rows: REFUSAL_KEYS.filter((reason) => countOf(at('refus', reason, null, month)) > 0).map(
      (reason) => ({
        key: reason,
        label: REFUSAL_LABELS[reason],
        help: REFUSAL_HELP[reason],
        cells: columns.map((agencyId) => cellOf(at('refus', reason, agencyId, month), 'count')),
      }),
    ),
  };

  const current = month === input.currentMonth;
  const platform: PilotageTableSection = {
    key: 'plateforme',
    title: 'Plateforme',
    kicker: 'Les coûts\u00a0: recherche, veille des acquéreurs, IA',
    rows: [
      {
        key: 'comptes_actifs',
        label: 'Comptes actifs sur 30 jours',
        help: 'aujourd’hui\u00a0: une connexion dans les 30 derniers jours',
        cells: columns.map((agencyId) =>
          current
            ? shown(
                `${countOf(at('plateforme', 'comptes_actifs', agencyId, month))} sur ${countOf(
                  at('plateforme', 'comptes', agencyId, month),
                )}`,
              )
            : muted(NOTHING),
        ),
      },
      {
        key: 'cout',
        label: 'Coût du mois',
        help: 'recherche et veille + IA',
        cells: columns.map((agencyId) => shown(euroCents(costCents(at, agencyId, month)))),
      },
      {
        key: 'cout_par_mandat',
        label: 'Coût par mandat signé',
        cells: columns.map((agencyId) => {
          const cents = costPerMandateCents(at, agencyId, month);
          return cents == null ? muted(NOTHING) : shown(euroCents(cents));
        }),
      },
      {
        key: 'part_forfait',
        label: 'Part du forfait consommée',
        help: 'recherche et veille · IA, plafonds d’aujourd’hui',
        cells: [
          muted(NOTHING),
          ...agencies.map((agency) => {
            const shares = budgetShares(at, agency, month);
            const ai = shares.ai == null ? NOTHING : formatValue(shares.ai, 'percent');
            return shown(`${formatValue(shares.search, 'percent')} · ${ai}`);
          }),
        ],
      },
    ],
  };

  return {
    month,
    columns: ['Total', ...agencies.map((agency) => agency.name)],
    sections: [countedSections[0], countedSections[1], refusal, countedSections[2], platform],
  };
}
