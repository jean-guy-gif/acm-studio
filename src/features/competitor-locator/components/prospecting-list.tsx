import { ConfirmAddressActions } from '@/features/competitor-locator/components/confirm-address-actions';
import { CompetitorMandateLine } from '@/features/competitor-mandate/components/competitor-mandate-line';
import { PROSPECTING_STEP_LABELS } from '@/features/competitor-mandate/services/mandate-columns';
import type { ProspectingRow } from '@/features/competitor-locator/services/build-prospecting-rows';
import { PrepareFileLinks } from '@/features/prospecting-file/components/prepare-file-links';
import { oppositionBadge } from '@/features/prospecting/services/opposition';
import { formatEuro, formatSquareMeters } from '@/lib/format';

// Mission 75 — une ligne par concurrent à prospecter : l'adresse et l'étiquette du Localisateur,
// puis ce que dit l'annonce. Écran CONSEILLER, jamais montré au vendeur. Sobre : la même liste
// sert à l'écran et à l'impression A4.
//
// Mission 84 — `filesProjectId` : sur la page du dossier, chaque ligne propose « Préparer le
// dossier » dès le mandat signé ; absent (liste de tournée imprimable), rien.
//
// Mission 98 — une adresse de la liste « Ne plus solliciter » le dit, et ne propose plus de
// dossier. `notes` ajoute une ligne par concurrent (« Pour : … » sur la tournée) ; `start`
// poursuit la numérotation d'une liste découpée par commune.
export function ProspectingList({
  rows,
  filesProjectId = null,
  notes = {},
  start = 1,
  filesClosed = false,
}: {
  rows: ProspectingRow[];
  filesProjectId?: string | null;
  // Lot D — notre mandat est sous compromis, vendu ou terminé : le dossier ne se prépare plus pour
  // un concurrent pas encore remis (le serveur le refuse aussi) ; un courrier remis se relit.
  filesClosed?: boolean;
  notes?: Record<string, string>;
  start?: number;
}) {
  return (
    <ol className="flex flex-col divide-y divide-zinc-200 stage:divide-white/10 print:divide-zinc-300">
      {rows.map((row, index) => {
        const facts = [
          row.price != null ? formatEuro(row.price) : null,
          row.surfaceArea != null ? formatSquareMeters(row.surfaceArea) : null,
          row.roomsCount != null ? `${row.roomsCount} pièce${row.roomsCount > 1 ? 's' : ''}` : null,
        ].filter((fact): fact is string => fact !== null);

        return (
          <li key={row.id} className="flex break-inside-avoid gap-3 py-3 text-sm">
            <span className="w-6 shrink-0 font-semibold text-zinc-500 stage:text-white/40 print:text-zinc-500">
              {index + start}.
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold text-zinc-900 stage:text-white print:text-black">
                {row.address ?? 'Adresse non localisée'}
              </span>
              {row.label ? (
                <span className="text-zinc-500 stage:text-white/60 print:text-zinc-700">
                  {row.label}
                </span>
              ) : null}
              {row.opposedOn != null ? (
                <span className="font-semibold text-red-700 stage:text-red-300 print:text-black">
                  {oppositionBadge(row.opposedOn)}
                </span>
              ) : null}
              {/* Mission 83 — à qui s'adresser. La correction d'un clic ne s'imprime pas. */}
              <span className="font-medium text-zinc-800 stage:text-white/90 print:text-black">
                {PROSPECTING_STEP_LABELS[row.step]}
              </span>
              <div className="py-0.5 print:hidden">
                <CompetitorMandateLine competitor={row.mandate} />
              </div>
              {/* Mission 102 — un bien « Ne plus solliciter » ne se corrige plus : son adresse reste. */}
              {filesProjectId && row.opposedOn == null ? (
                <ConfirmAddressActions
                  projectId={filesProjectId}
                  competitorId={row.id}
                  listingUrl={row.listingUrl}
                  canAccept={row.canAcceptAddress}
                  confirmed={row.confirmed && row.address != null}
                />
              ) : null}
              {filesProjectId &&
              row.opposedOn == null &&
              !(filesClosed && (row.status === 'to_confirm' || row.status === 'ready')) ? (
                <PrepareFileLinks
                  projectId={filesProjectId}
                  competitorId={row.id}
                  step={row.step}
                  addressConfirmed={row.confirmed && row.address != null}
                />
              ) : null}
              {row.title ? (
                <span className="text-zinc-600 stage:text-white/70 print:text-zinc-800">
                  {row.title}
                </span>
              ) : null}
              {facts.length > 0 ? (
                <span className="text-zinc-700 stage:text-white/80 print:text-black">
                  {facts.join(' · ')}
                </span>
              ) : null}
              {row.onlineSince ? (
                <span className="text-zinc-500 stage:text-white/60 print:text-zinc-700">
                  {row.onlineSince}
                </span>
              ) : null}
              {row.priceDrop ? (
                <span className="text-zinc-500 stage:text-white/60 print:text-zinc-700">
                  {row.priceDrop}
                </span>
              ) : null}
              {notes[row.id] ? (
                <span className="text-zinc-500 stage:text-white/60 print:text-zinc-700">
                  {notes[row.id]}
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
