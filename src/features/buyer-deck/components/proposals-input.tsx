'use client';

import {
  PROPOSAL_MAX,
  PROPOSAL_TIMES,
  proposalDayBounds,
  proposalRowStatus,
  type ProposalInput,
} from '@/features/buyer-deck/services/visit-proposals';
import { clientTexts, type TextLanguage } from '@/lib/client-texts';

// Lot K (Jean-Guy, 07/12 ; maquette `missions/maquettes/lot-k/K0-proposer-un-jour.png`) — sous les
// cinq créneaux, « Ou proposez un jour et une heure » : une ligne par proposition, le jour au
// calendrier de l'appareil, l'heure dans une liste (au quart d'heure, de 8 h à 20 h 45 : un champ
// d'heure ignore son pas sur iPhone) ; la première ligne est là, vide ; « + Une autre proposition »
// en ajoute une, trois au plus ; « × » la retire. Une ligne à moitié remplie, ou hors des bornes,
// le dit sous elle et ne part pas (`sendableProposals`). Le même bloc sur le lien et dans la
// présentation, d'où les variantes `stage:` (la scène sombre).

export const EMPTY_PROPOSAL: ProposalInput = { day: '', time: '' };

const field =
  'min-h-12 rounded-xl border border-zinc-300 bg-white px-3 text-base text-zinc-900 stage:border-white/25 stage:bg-white/5 stage:text-white';

export function ProposalsInput({
  rows,
  onChange,
  language,
}: {
  rows: readonly ProposalInput[];
  onChange: (rows: ProposalInput[]) => void;
  language: TextLanguage;
}) {
  const t = clientTexts(language).buyer.screens;
  const now = new Date();
  const bounds = proposalDayBounds(now);
  const update = (index: number, patch: Partial<ProposalInput>) =>
    onChange(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  // La seule ligne se vide plutôt que de disparaître : le bloc garde toujours une ligne.
  const remove = (index: number) =>
    onChange(rows.length > 1 ? rows.filter((_, at) => at !== index) : [EMPTY_PROPOSAL]);
  return (
    <div className="flex flex-col gap-2" data-testid="proposals">
      <p className="text-base font-semibold text-zinc-900 stage:text-white">{t.proposeTitle}</p>
      <p className="text-sm text-zinc-500 stage:text-white/60">{t.proposeHint}</p>
      {rows.map((row, index) => {
        const status = proposalRowStatus(row, now);
        return (
          <div key={index} className="flex flex-col gap-1" data-testid="proposal-row">
            <div className="flex items-center gap-2">
              <input
                type="date"
                className={`${field} min-w-0 flex-1`}
                value={row.day}
                min={bounds.min}
                max={bounds.max}
                aria-label={t.proposalDay}
                onChange={(event) => update(index, { day: event.target.value })}
                data-testid="proposal-day"
              />
              <select
                className={`${field} w-28`}
                value={row.time}
                aria-label={t.proposalTime}
                onChange={(event) => update(index, { time: event.target.value })}
                data-testid="proposal-time"
              >
                <option value="">--:--</option>
                {PROPOSAL_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-xl text-zinc-500 hover:bg-zinc-100 stage:text-white/60 stage:hover:bg-white/10"
                aria-label={t.removeProposal}
                onClick={() => remove(index)}
                data-testid="proposal-remove"
              >
                ×
              </button>
            </div>
            {status === 'incomplete' || status === 'outOfRange' ? (
              <p
                className="text-sm font-medium text-amber-700 stage:text-amber-300"
                data-testid="proposal-hint"
              >
                {status === 'incomplete' ? t.proposalIncomplete : t.proposalOutOfRange}
              </p>
            ) : null}
          </div>
        );
      })}
      {rows.length < PROPOSAL_MAX ? (
        <button
          type="button"
          className="self-start text-sm font-semibold text-brand-deep underline underline-offset-4 stage:text-white"
          onClick={() => onChange([...rows, EMPTY_PROPOSAL])}
          data-testid="proposal-add"
        >
          {t.addProposal}
        </button>
      ) : null}
    </div>
  );
}
