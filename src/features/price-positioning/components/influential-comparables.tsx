import { RemoteImage } from '@/components/ui/remote-image';
import { card, hintText, sectionTitle, softPanel } from '@/components/ui/styles';
import { formatEuro, formatPercent, formatSquareMeters } from '@/lib/format';

export type InfluentialComparableDisplay = {
  comparableId: string;
  title: string | null;
  city: string | null;
  district: string | null;
  price: number;
  surfaceArea: number;
  pricePerSquareMeter: number | null;
  photoUrl: string | null;
  surfaceDeviationPercentage: number;
  proximityScore: number;
};

function euro(value: number | null): string {
  return value != null ? formatEuro(value) : '—';
}

export function InfluentialComparablesView({
  comparables,
}: {
  comparables: InfluentialComparableDisplay[];
}) {
  return (
    <section className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
      <h2 className={sectionTitle}>Concurrents influents</h2>
      {comparables.length === 0 ? (
        <p className={hintText}>Aucun concurrent influent disponible.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comparables.map((comparable) => (
            <li
              key={comparable.comparableId}
              className={`${softPanel} flex flex-col gap-3 p-3 sm:flex-row`}
            >
              <div className="h-24 w-full shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-32 stage:bg-white/10">
                {comparable.photoUrl ? (
                  <RemoteImage
                    src={comparable.photoUrl}
                    alt={comparable.title ?? 'Bien concurrent'}
                    className="h-full w-full object-cover"
                    fallbackClassName="h-full w-full"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-zinc-500 stage:text-white/40">
                    Pas de photo
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 text-sm text-zinc-600 stage:text-white/65">
                <span className="font-title text-base font-semibold text-zinc-900 stage:text-white">
                  {comparable.title?.trim() || 'Bien concurrent'}
                </span>
                <span>
                  {comparable.city?.trim() || 'Ville inconnue'}
                  {comparable.district?.trim() ? ` · ${comparable.district.trim()}` : ''}
                </span>
                <span>
                  {euro(comparable.price)} · {formatSquareMeters(comparable.surfaceArea)} ·{' '}
                  {euro(comparable.pricePerSquareMeter)}/m²
                </span>
                <span>
                  Écart de surface&nbsp;: {formatPercent(comparable.surfaceDeviationPercentage)}
                  &nbsp;· Score de proximité&nbsp;: {comparable.proximityScore}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
