import { card, hintText, kickerLabel, sectionTitle } from '@/components/ui/styles';
import type { PilotageTableSection } from '@/features/pilotage/services/build-table';

// Lot L — une section du pilotage : une ligne par compteur, la colonne « Total » puis une colonne
// par agence. Le tableau glisse de côté quand les agences ne tiennent pas ; la colonne des
// libellés reste (maquette L0).
export function PilotageSection({
  section,
  columns,
  empty,
}: {
  section: PilotageTableSection;
  columns: string[];
  empty?: string;
}) {
  return (
    <section
      className={`${card} flex flex-col gap-3 p-4 md:p-5`}
      aria-labelledby={`pilotage-${section.key}-title`}
      data-testid={`pilotage-${section.key}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`pilotage-${section.key}-title`} className={sectionTitle}>
          {section.title}
        </h2>
        <span className={kickerLabel}>{section.kicker}</span>
      </div>
      {section.rows.length === 0 ? (
        <p className={hintText}>{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 bg-white px-0 py-1.5 stage:bg-[#122331]">
                  <span className="sr-only">Compteur</span>
                </th>
                {columns.map((column, index) => (
                  <th
                    key={`${index}-${column}`}
                    scope="col"
                    className={`border-b border-zinc-200 px-3 py-1.5 text-right text-xs font-semibold whitespace-nowrap text-zinc-600 stage:border-white/10 stage:text-white/60 ${
                      index === 0 ? 'bg-zinc-50 stage:bg-white/5' : ''
                    }`}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.rows.map((row) => (
                <tr
                  key={row.key}
                  data-testid={`pilotage-${section.key}-${row.key}`}
                  className="border-t border-zinc-100 first:border-t-0 stage:border-white/5"
                >
                  <th
                    scope="row"
                    className={`sticky left-0 min-w-52 bg-white py-2 pr-3 text-left font-semibold text-zinc-800 stage:bg-[#122331] stage:text-white ${
                      row.sub ? 'pl-4 font-medium text-zinc-600 stage:text-white/70' : 'pl-0'
                    }`}
                  >
                    {row.label}
                    {row.help ? (
                      <span className="block text-xs font-normal text-zinc-500 stage:text-white/50">
                        {row.help}
                      </span>
                    ) : null}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td
                      key={index}
                      className={`px-3 py-2 text-right whitespace-nowrap tabular-nums ${
                        index === 0 ? 'bg-zinc-50 font-bold stage:bg-white/5' : ''
                      } ${
                        cell.muted
                          ? 'text-xs text-zinc-500 stage:text-white/45'
                          : 'text-zinc-800 stage:text-white'
                      }`}
                    >
                      {cell.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
