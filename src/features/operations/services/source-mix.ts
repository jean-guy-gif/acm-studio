// Lot I (Jean-Guy, 04/12) — « D'où viennent les biens proposés », en bas de /erreurs, pour les
// opérateurs seuls : par agence puis par sorte de recherche, sur les 30 derniers jours, les biens
// proposés venus de Stream Estate seul, des portails seuls ou des deux, et ce que les recherches
// ont coûté. C'est ce qui dira si l'on peut réduire Stream Estate. « Stream Estate seul » compte
// aussi les ratés des portails : les recherches où au moins deux portails ont été lus le disent à
// part, ce sont celles qui se lisent pour décider.

export const SOURCE_MIX_WINDOW_DAYS = 30;
// Une recherche où au moins deux portails ont rendu une carte : la mesure se lit sur elles.
export const SOURCE_MIX_PORTALS_FOR_DECISION = 2;

export type SourceMixKind = 'competitors' | 'ideal' | 'newcomers';
export const SOURCE_MIX_KINDS: readonly SourceMixKind[] = ['competitors', 'ideal', 'newcomers'];
export const SOURCE_MIX_KIND_LABELS: Record<SourceMixKind, string> = {
  competitors: 'Concurrents',
  ideal: 'Biens idéaux',
  newcomers: 'Nouveaux venus',
};

export type SourceMixRow = {
  agencyId: string;
  kind: SourceMixKind;
  streamCalled: boolean;
  costCents: number;
  streamOnly: number;
  portalsOnly: number;
  both: number;
  portalsRead: number;
};

export type SourceMixCounts = {
  searches: number;
  streamSearches: number;
  costCents: number;
  streamOnly: number;
  portalsOnly: number;
  both: number;
};

export type SourceMixLine = SourceMixCounts & {
  kind: SourceMixKind;
  // Les seules recherches où au moins deux portails ont été lus.
  withPortals: SourceMixCounts;
};

export type SourceMixAgency = { agencyId: string; agencyName: string; lines: SourceMixLine[] };

const empty = (): SourceMixCounts => ({
  searches: 0,
  streamSearches: 0,
  costCents: 0,
  streamOnly: 0,
  portalsOnly: 0,
  both: 0,
});

// Une recherche qui n'a pas appelé Stream Estate (forfait atteint, refus, panne) montre encore le
// résultat payé d'une recherche précédente (M107) : ces biens-là ne sont pas les siens. Elle ne
// compte que ce que les portails ont apporté, « les deux » compris.
function add(into: SourceMixCounts, row: SourceMixRow): void {
  into.searches += 1;
  into.costCents += row.costCents;
  if (row.streamCalled) {
    into.streamSearches += 1;
    into.streamOnly += row.streamOnly;
    into.portalsOnly += row.portalsOnly;
    into.both += row.both;
  } else {
    into.portalsOnly += row.portalsOnly + row.both;
  }
}

export function summarizeSourceMix(
  rows: readonly SourceMixRow[],
  agencyNames: ReadonlyMap<string, string>,
): SourceMixAgency[] {
  const byAgency = new Map<string, Map<SourceMixKind, SourceMixLine>>();
  for (const row of rows) {
    const lines = byAgency.get(row.agencyId) ?? new Map<SourceMixKind, SourceMixLine>();
    byAgency.set(row.agencyId, lines);
    const line = lines.get(row.kind) ?? { kind: row.kind, ...empty(), withPortals: empty() };
    lines.set(row.kind, line);
    add(line, row);
    if (row.portalsRead >= SOURCE_MIX_PORTALS_FOR_DECISION) add(line.withPortals, row);
  }
  return [...byAgency.entries()]
    .map(([agencyId, lines]) => ({
      agencyId,
      agencyName: agencyNames.get(agencyId) ?? 'Agence supprimée',
      lines: SOURCE_MIX_KINDS.flatMap((kind) => {
        const line = lines.get(kind);
        return line ? [line] : [];
      }),
    }))
    .sort((a, b) => a.agencyName.localeCompare(b.agencyName, 'fr'));
}

// La part de chaque source parmi les biens proposés, en pourcentage entier ; null sans bien.
export function sourceShares(
  counts: Pick<SourceMixCounts, 'streamOnly' | 'portalsOnly' | 'both'>,
): { streamOnly: number; portalsOnly: number; both: number } | null {
  const total = counts.streamOnly + counts.portalsOnly + counts.both;
  if (total === 0) return null;
  const share = (value: number) => Math.round((value / total) * 100);
  return {
    streamOnly: share(counts.streamOnly),
    portalsOnly: share(counts.portalsOnly),
    both: share(counts.both),
  };
}

// Ce qu'a coûté chaque bien que Stream Estate est seul à avoir apporté, en centimes ; null sans.
export function costPerStreamOnlyCents(
  counts: Pick<SourceMixCounts, 'costCents' | 'streamOnly'>,
): number | null {
  return counts.streamOnly > 0 ? Math.round(counts.costCents / counts.streamOnly) : null;
}
