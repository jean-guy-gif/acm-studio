'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  errorText,
  fieldLabel,
  hintText,
  inputBase,
  socleBtnFilled,
  socleBtnOutline,
  socleBtnQuiet,
} from '@/components/ui/styles';
import { AGE_WARN_CLASS } from '@/features/academia/components/living-here-field';
import type { LivingHereAgeLine } from '@/features/academia/services/living-here-age';
import { confirmVisit } from '@/features/buyer-presentation/actions/confirm-visit';
import {
  LIVING_HERE_RETRY,
  LIVING_HERE_SKIP,
} from '@/features/buyer-presentation/services/confirm-visit-texts';
import { followUpShareHrefs } from '@/features/meeting-conclusion/services/follow-up-share';
import { parisDayAndTime, upcomingProposals } from '@/features/buyer-deck/services/visit-proposals';
import { formatProposedMoment } from '@/lib/format';

const LOST = 'Connexion perdue — réessayez.';

// Mission 142 — « Confirmer la visite » : le jour et l'heure, un message dans la langue de
// l'acquéreur avec un lien vers sa sélection. L'outil n'envoie rien. Mission 146 (partie B) —
// l'étape ou le lien de la carte l'ouvre (`VisitActions`). Mission 147 (partie A) — et le lien
// « Vivre ici » d'Academia du bien, s'il est collé sur le mandat.
// Lot K (07/12) — le jour et l'heure qu'il a proposés : la première proposition à venir remplit le
// formulaire ; ses autres propositions, en pastilles, le remplissent d'un toucher ; tout se change à
// la main. Sans proposition, le formulaire est vide, comme avant.
export function VisitConfirmForm({
  visitId,
  proposals = [],
}: {
  visitId: string;
  proposals?: readonly string[];
}) {
  const router = useRouter();
  // Sur la fiche acquéreur, la prochaine étape porte déjà le seul bouton plein de l'écran (M146,
  // Lancement 10) : « Préparer le message » y est en contour, comme « Enregistrer le compte rendu »
  // (Lancement 7). Sur Visites, le formulaire ouvert porte le plein (M147 A).
  const onBuyerPage = /^\/acquereurs\/[^/]+$/.test(usePathname());
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [upcoming] = useState(() => upcomingProposals(proposals));
  const [day, setDay] = useState(
    () => (upcoming[0] ? parisDayAndTime(upcoming[0])?.day : '') ?? '',
  );
  const [time, setTime] = useState(
    () => (upcoming[0] ? parisDayAndTime(upcoming[0])?.time : '') ?? '',
  );
  const [prepared, setPrepared] = useState<{
    message: string;
    phone: string | null;
    email: string | null;
    subject: string;
    livingHereAge: LivingHereAgeLine | null;
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // Mission 147 (partie A) — le lien « Vivre ici » du mandat n'a pas pu être lu : le conseiller
  // choisit de réessayer ou de préparer le message sans lui.
  const [livingHereUnread, setLivingHereUnread] = useState(false);

  const confirm = (withoutLivingHere = false) =>
    startTransition(async () => {
      setError(null);
      setLivingHereUnread(false);
      const result: Awaited<ReturnType<typeof confirmVisit>> = await confirmVisit(
        visitId,
        day,
        time,
        withoutLivingHere,
      ).catch(() => ({ ok: false as const, error: LOST }));
      if (!result.ok) {
        setError(result.error);
        setLivingHereUnread(result.livingHereUnread === true);
        return;
      }
      setPrepared(result);
      router.refresh();
    });

  const hrefs = prepared
    ? followUpShareHrefs(prepared.message, prepared.phone, prepared.email, prepared.subject)
    : null;

  return (
    <div className="flex flex-col gap-2" data-testid="visit-confirm">
      {upcoming.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className={fieldLabel}>Ses propositions</span>
          <div className="flex flex-wrap gap-2">
            {upcoming.map((at) => {
              const moment = parisDayAndTime(at);
              const on = moment != null && moment.day === day && moment.time === time;
              return (
                <button
                  key={at}
                  type="button"
                  aria-pressed={on}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold ${
                    on
                      ? 'border-brand bg-brand-deep text-white'
                      : 'border-zinc-300 bg-white text-zinc-700 hover:border-brand'
                  }`}
                  onClick={() => {
                    if (!moment) return;
                    setDay(moment.day);
                    setTime(moment.time);
                  }}
                  data-testid="visit-confirm-proposal"
                >
                  {formatProposedMoment(at)}
                </button>
              );
            })}
          </div>
          <span className={hintText}>
            Un toucher remplit le jour et l’heure&#x202f;; vous pouvez les changer.
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Jour</span>
          <input
            type="date"
            className={inputBase}
            value={day}
            onChange={(event) => setDay(event.target.value)}
            data-testid="visit-confirm-day"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={fieldLabel}>Heure</span>
          <input
            type="time"
            className={inputBase}
            value={time}
            onChange={(event) => setTime(event.target.value)}
            data-testid="visit-confirm-time"
          />
        </label>
        <button
          type="button"
          className={onBuyerPage ? socleBtnOutline : socleBtnFilled}
          disabled={pending}
          onClick={() => confirm()}
          data-testid="visit-confirm-prepare"
        >
          Préparer le message
        </button>
      </div>
      {prepared ? (
        <div className="flex flex-col gap-2">
          <p
            className="rounded-xl bg-zinc-50 px-3 py-2 text-sm whitespace-pre-line text-zinc-700"
            data-testid="visit-confirm-message"
          >
            {prepared.message}
          </p>
          {/* Mission 156 — le lien du mandat collé il y a 25 jours ou plus : l'âge, en orange. */}
          {prepared.livingHereAge?.tone === 'warn' ? (
            <p className={AGE_WARN_CLASS} data-testid="visit-confirm-living-age">
              Lien «&nbsp;Vivre ici&nbsp;» {prepared.livingHereAge.text.replace(/^Collé/, 'collé')}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={socleBtnQuiet}
              onClick={() => {
                navigator.clipboard
                  ?.writeText(prepared.message)
                  .then(() => setNote('Message copié.'))
                  .catch(() =>
                    setError('La copie a échoué\u00a0: sélectionnez le message ci-dessus.'),
                  );
              }}
            >
              Copier
            </button>
            {hrefs?.sms ? (
              <a className={socleBtnQuiet} href={hrefs.sms}>
                SMS
              </a>
            ) : null}
            {hrefs?.whatsapp ? (
              <a
                className={socleBtnQuiet}
                href={hrefs.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
            ) : null}
            {hrefs ? (
              <a className={socleBtnQuiet} href={hrefs.email}>
                E-mail
              </a>
            ) : null}
          </div>
          <p className={hintText}>
            Un lien neuf vers sa sélection, valable 30 jours, et le lien «&nbsp;Vivre ici&nbsp;» du
            bien s’il est collé sur le mandat. L’outil n’envoie rien.
          </p>
        </div>
      ) : null}
      {note ? (
        <p role="status" className={hintText}>
          {note}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={errorText} data-testid="visit-confirm-error">
          {error}
        </p>
      ) : null}
      {livingHereUnread ? (
        <div className="flex flex-wrap gap-2" data-testid="visit-confirm-living-here-unread">
          <button
            type="button"
            className={socleBtnQuiet}
            disabled={pending}
            onClick={() => confirm()}
            data-testid="visit-confirm-retry"
          >
            {LIVING_HERE_RETRY}
          </button>
          <button
            type="button"
            className={socleBtnQuiet}
            disabled={pending}
            onClick={() => confirm(true)}
            data-testid="visit-confirm-without-link"
          >
            {LIVING_HERE_SKIP}
          </button>
        </div>
      ) : null}
    </div>
  );
}
