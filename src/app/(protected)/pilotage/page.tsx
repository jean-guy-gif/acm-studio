import { notFound } from 'next/navigation';

import { btnPrimary, hintText, kickerLabel, pageSubtitle, pageTitle } from '@/components/ui/styles';
import { requireOperator } from '@/features/operations/services/require-operator';
import { MonthPicker } from '@/features/pilotage/components/month-picker';
import { PilotageSection } from '@/features/pilotage/components/pilotage-section';
import { getPilotage } from '@/features/pilotage/queries/get-pilotage';
import { BELOW_THRESHOLD, buildPilotageTable } from '@/features/pilotage/services/build-table';
import { chosenMonth, pilotageMonths } from '@/features/pilotage/services/months';

// Lot L — « Pilotage », réservée aux comptes de ACM_OPERATOR_EMAILS, écran ET adresse : pour tout
// autre compte, elle n'existe pas (404), comme « Erreurs » (M100). Le garde précède toute lecture.
// La page ne lit que des compteurs : la base les compte (`pilotage_counts`) et ne rend que des
// nombres, jamais un dossier ni un nom de client (Jean-Guy, 09/12).
export default async function PilotagePage({
  searchParams,
}: {
  searchParams: Promise<{ mois?: string | string[] }>;
}) {
  const guard = await requireOperator();
  if (!guard.ok) {
    notFound();
  }
  const { mois } = await searchParams;
  const now = new Date();
  const months = pilotageMonths(now);
  const currentMonth = months[months.length - 1];
  const month = chosenMonth(typeof mois === 'string' ? mois : undefined, now);
  const read = await getPilotage(month, month);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-3xl flex-col gap-1.5">
          <span className={kickerLabel}>Exploitation</span>
          <h1 className={pageTitle}>Pilotage</h1>
          <p className={pageSubtitle}>
            Des compteurs par agence et au total, pour les opérateurs. Jamais un nom de client ni un
            dossier. Ne comptent jamais&nbsp;: l’agence de démonstration, l’agence des tests, les
            dossiers d’exemple, les dossiers et fiches archivés.
          </p>
        </div>
        <a href="/pilotage/export" className={btnPrimary} data-testid="pilotage-export" download>
          Exporter en CSV
        </a>
      </div>

      <MonthPicker months={months} month={month} currentMonth={currentMonth} />

      {read == null ? (
        <p className={hintText} role="alert">
          Les compteurs n’ont pas pu être lus&nbsp;: rechargez la page.
        </p>
      ) : (
        <PilotageTables read={read} month={month} currentMonth={currentMonth} />
      )}
    </div>
  );
}

function PilotageTables({
  read,
  month,
  currentMonth,
}: {
  read: NonNullable<Awaited<ReturnType<typeof getPilotage>>>;
  month: string;
  currentMonth: string;
}) {
  const table = buildPilotageTable({ ...read, month, currentMonth });
  return (
    <>
      {read.agencies.length === 0 ? (
        <p className={hintText}>
          Aucune agence à compter ici&nbsp;: l’agence de démonstration et celle des tests ne
          comptent jamais.
        </p>
      ) : null}
      {table.sections.map((section) => (
        <PilotageSection
          key={section.key}
          section={section}
          columns={table.columns}
          empty="Aucun refus ce mois-ci."
        />
      ))}
      <p className="text-xs text-zinc-500 stage:text-white/50">
        «&nbsp;{BELOW_THRESHOLD}&nbsp;»&nbsp;: moins de trois faits dans le mois pour une agence, le
        prix, l’écart, la part ou le délai n’est pas montré, pour qu’il ne désigne pas un dossier ni
        une fiche&#x202f;; le total ne l’est pas non plus, sinon il la trahirait.
        «&nbsp;—&nbsp;»&nbsp;: rien à compter.
      </p>
    </>
  );
}
