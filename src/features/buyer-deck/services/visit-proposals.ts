import { clientTexts, type TextLanguage } from '@/lib/client-texts';
import { formatClockTime, formatDay } from '@/lib/format';
import { parisOffsetMinutes } from '@/lib/paris-time';

// Lot K (Jean-Guy, 07/12) — en plus des cinq créneaux larges, l'acquéreur propose jusqu'à trois
// jours et heures de visite : un jour (AAAA-MM-JJ) et une heure de la liste (au quart d'heure, de
// 8 h à 20 h 45), à l'heure de Paris, d'une heure après maintenant à trois mois ; sans doublon,
// triés. Service pur : l'écran le suit, le serveur le relit, la base en garde la forme
// (`proposed_moments_ok`, `clean_proposed_moments`).

export const PROPOSAL_MAX = 3;

export const PROPOSAL_TIMES: readonly string[] = Array.from({ length: 52 }, (_, index) => {
  const minutes = 8 * 60 + index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

export type ProposalInput = { day: string; time: string };
export type ProposalsResult = { ok: true; moments: string[] } | { ok: false; error: 'refused' };

const HOUR_MS = 3_600_000;

// L'instant d'un jour et d'une heure de la liste, à Paris ; null s'ils ne sont pas valables.
export function proposalMoment(day: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !PROPOSAL_TIMES.includes(time)) return null;
  const naive = new Date(`${day}T${time}:00Z`);
  if (Number.isNaN(naive.getTime()) || naive.toISOString().slice(0, 10) !== day) return null;
  return new Date(naive.getTime() - parisOffsetMinutes(naive) * 60_000);
}

// Trois mois après maintenant (le même jour du mois, à la même heure).
function threeMonthsAfter(now: Date): Date {
  const limit = new Date(now);
  limit.setUTCMonth(limit.getUTCMonth() + 3);
  return limit;
}

// L'état d'une ligne de l'écran : vide, à moitié remplie, hors des bornes, ou bonne.
export type ProposalRowStatus = 'empty' | 'incomplete' | 'outOfRange' | 'ok';

export function proposalRowStatus(row: ProposalInput, now: Date): ProposalRowStatus {
  const day = row.day.trim();
  const time = row.time.trim();
  if (day === '' && time === '') return 'empty';
  if (day === '' || time === '') return 'incomplete';
  const at = proposalMoment(day, time);
  if (!at) return 'incomplete';
  return at.getTime() < now.getTime() + HOUR_MS || at.getTime() > threeMonthsAfter(now).getTime()
    ? 'outOfRange'
    : 'ok';
}

// Ce que l'écran envoie : les seules lignes bonnes ; une ligne à moitié remplie ou hors des bornes
// le dit sous elle et ne part pas.
export function sendableProposals(rows: readonly ProposalInput[], now: Date): ProposalInput[] {
  return rows
    .filter((row) => proposalRowStatus(row, now) === 'ok')
    .map((row) => ({ day: row.day.trim(), time: row.time.trim() }));
}

// Les bornes du champ du jour : aujourd'hui et trois mois après, jours de Paris (AAAA-MM-JJ).
export function proposalDayBounds(now: Date): { min: string; max: string } {
  const parisDay = (date: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  return { min: parisDay(now), max: parisDay(threeMonthsAfter(now)) };
}

// Pour l'acquéreur, dans sa langue : « jeudi 10 décembre à 18 h », « Thursday 10 December at
// 6:00 pm ».
export function clientProposalMoment(iso: string, language: TextLanguage): string {
  return clientTexts(language).buyer.screens.proposedMoment(
    formatDay(iso, language, 'weekday'),
    formatClockTime(iso, language),
  );
}

// Ce que relit le serveur : chaque ligne entière et valable, dans les bornes ; rien de plus de
// trois. Une ligne à moitié remplie n'arrive jamais du navigateur, qui ne l'envoie pas : relue ici,
// elle refuse l'envoi plutôt que d'être devinée.
export function cleanProposals(raw: unknown, now: Date): ProposalsResult {
  if (raw == null) return { ok: true, moments: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'refused' };
  const earliest = now.getTime() + HOUR_MS;
  const latest = threeMonthsAfter(now).getTime();
  const moments = new Set<number>();
  for (const entry of raw) {
    if (entry == null || typeof entry !== 'object') return { ok: false, error: 'refused' };
    const { day, time } = entry as Record<string, unknown>;
    if (typeof day !== 'string' || typeof time !== 'string') return { ok: false, error: 'refused' };
    const at = proposalMoment(day.trim(), time.trim());
    if (!at || at.getTime() < earliest || at.getTime() > latest) {
      return { ok: false, error: 'refused' };
    }
    moments.add(at.getTime());
  }
  if (moments.size > PROPOSAL_MAX) return { ok: false, error: 'refused' };
  return {
    ok: true,
    moments: [...moments].sort((a, b) => a - b).map((time) => new Date(time).toISOString()),
  };
}

// Pour le conseiller : chaque proposition, et si elle est déjà passée (écrite en gris).
export function proposalsAsOf(
  moments: readonly string[],
  now: Date = new Date(),
): { at: string; past: boolean }[] {
  return moments.map((at) => ({ at, past: Date.parse(at) < now.getTime() }));
}

// Lot K (07/12) — celles qui ne sont pas passées (pour « Confirmer la visite » et le message au
// vendeur).
export function upcomingProposals(moments: readonly string[], now: Date = new Date()): string[] {
  return moments.filter((at) => Date.parse(at) >= now.getTime());
}

// Le jour (AAAA-MM-JJ) et l'heure (HH:MM) d'un instant, à Paris : de quoi remplir « Confirmer la
// visite ».
export function parisDayAndTime(iso: string): { day: string; time: string } | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
  const time = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return { day, time };
}

// Les lignes bonnes, comme le serveur les relit : triées, sans doublon (le merci du lien, juste après
// l'envoi, dit ce que la base gardera).
export function cleanProposalMoments(rows: readonly ProposalInput[]): string[] {
  const moments = rows
    .map((row) => proposalMoment(row.day, row.time))
    .filter((at): at is Date => at != null)
    .map((at) => at.getTime());
  return [...new Set(moments)].sort((a, b) => a - b).map((time) => new Date(time).toISOString());
}
