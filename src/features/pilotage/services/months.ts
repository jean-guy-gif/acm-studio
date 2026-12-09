// Lot L — les mois du pilotage : des mois civils de Paris, « 2026-12 ». Le premier est celui où
// l'outil a reçu ses premiers dossiers (août 2026) ; le dernier, le mois en cours. Pur.

export const PILOTAGE_FIRST_MONTH = '2026-08';

const MONTH = /^(\d{4})-(\d{2})$/;

// Le mois en cours, à Paris.
export function parisMonthOf(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const read = (type: 'year' | 'month') => parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}`;
}

// Le mois d'après (« 2026-12 » → « 2027-01 »).
export function nextMonth(month: string): string {
  const found = MONTH.exec(month);
  if (!found) throw new Error(`Mois illisible\u00a0: ${month}`);
  const year = Number(found[1]);
  const index = Number(found[2]);
  return index === 12 ? `${year + 1}-01` : `${year}-${String(index + 1).padStart(2, '0')}`;
}

export function previousMonth(month: string): string {
  const found = MONTH.exec(month);
  if (!found) throw new Error(`Mois illisible\u00a0: ${month}`);
  const year = Number(found[1]);
  const index = Number(found[2]);
  return index === 1 ? `${year - 1}-12` : `${year}-${String(index - 1).padStart(2, '0')}`;
}

// Tous les mois du premier au mois en cours, du plus ancien au plus récent.
export function pilotageMonths(now: Date): string[] {
  const last = parisMonthOf(now);
  const months: string[] = [];
  for (let month = PILOTAGE_FIRST_MONTH; month <= last; month = nextMonth(month)) {
    months.push(month);
  }
  return months;
}

// Le mois demandé par l'adresse (`?mois=2026-11`), s'il est dans la liste ; sinon le mois en cours.
export function chosenMonth(requested: string | undefined, now: Date): string {
  const months = pilotageMonths(now);
  return requested && MONTH.test(requested) && months.includes(requested)
    ? requested
    : months[months.length - 1];
}

// Le premier jour d'un mois, pour la base (« 2026-12 » → « 2026-12-01 »).
export function monthStart(month: string): string {
  return `${month}-01`;
}
