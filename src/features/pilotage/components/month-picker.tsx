'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { formatMonth } from '@/lib/format';

// Lot L — le mois du pilotage : les flèches passent au mois d'avant ou d'après, la liste remonte
// au premier mois (maquette L0). L'adresse porte le mois (`?mois=2026-11`) : un lien envoyé à un
// autre opérateur ouvre le même mois.
export function MonthPicker({
  months,
  month,
  currentMonth,
}: {
  months: string[];
  month: string;
  currentMonth: string;
}) {
  const router = useRouter();
  const index = months.indexOf(month);
  const previous = index > 0 ? months[index - 1] : null;
  const next = index >= 0 && index < months.length - 1 ? months[index + 1] : null;
  const label = (value: string) => {
    const text = formatMonth(value);
    const capitalized = text.charAt(0).toUpperCase() + text.slice(1);
    return value === currentMonth ? `${capitalized} · en cours` : capitalized;
  };
  const arrow =
    'inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-zinc-300 bg-white px-3 text-lg font-bold text-brand-deep hover:border-brand stage:border-white/15 stage:bg-white/5 stage:text-white';
  const disabled =
    'inline-flex h-10 min-w-10 items-center justify-center rounded-xl border border-zinc-200 px-3 text-lg font-bold text-zinc-300 stage:border-white/10 stage:text-white/20';
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {previous ? (
        <Link href={`/pilotage?mois=${previous}`} className={arrow} aria-label="Mois précédent">
          ‹
        </Link>
      ) : (
        <span className={disabled} aria-hidden="true">
          ‹
        </span>
      )}
      <label className="sr-only" htmlFor="pilotage-mois">
        Mois
      </label>
      <select
        id="pilotage-mois"
        data-testid="pilotage-month"
        value={month}
        onChange={(event) => router.push(`/pilotage?mois=${event.target.value}`)}
        className="h-10 rounded-xl border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-900 stage:border-white/15 stage:bg-white/5 stage:text-white"
      >
        {[...months].reverse().map((value) => (
          <option key={value} value={value}>
            {label(value)}
          </option>
        ))}
      </select>
      {next ? (
        <Link href={`/pilotage?mois=${next}`} className={arrow} aria-label="Mois suivant">
          ›
        </Link>
      ) : (
        <span className={disabled} aria-hidden="true">
          ›
        </span>
      )}
      <span className="text-xs text-zinc-500 stage:text-white/50">
        Un mois civil, à l’heure de Paris.
      </span>
    </div>
  );
}
