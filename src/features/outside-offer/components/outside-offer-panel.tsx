'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  chipNeutral,
  chipSelected,
  fieldLabel,
  hintText,
  inputBase,
  socleBtnFilled,
  socleBtnOutline,
  socleCardBordered,
  socleKicker,
} from '@/components/ui/styles';
import { PriceInput } from '@/features/live-seller/components/price-input';
import {
  answerOutsideOffer,
  correctOutsideOffer,
  noteOutsideOffer,
} from '@/features/outside-offer/actions/outside-offer-actions';
import {
  NOTE_OUTSIDE_OFFER_LABEL,
  OUTSIDE_OFFER_ANSWER_LABELS,
  type OutsideOfferAnswer,
  correctOutsideOfferHref,
  type OutsideOfferCandidate,
  type OutsideOfferCorrection,
} from '@/features/outside-offer/types';

// Lot E (Jean-Guy, 03/12, maquette E0 et ses deux retouches) — « Noter une offre déjà faite », sur
// la fiche de l'acquéreur : le bien (un bien de sa sélection), le prix, la date de l'offre, la
// réponse du vendeur et sa date. Une offre « En attente » reçoit ici sa réponse. Ouverte, la saisie
// porte le seul bouton plein de l'écran (M146) : la prochaine étape passe en contour.

export type PendingOutsideOffer = {
  id: string;
  label: string;
  // « Offre de 372 000 € faite le 03/12 »
  summary: string;
  offeredOn: string;
};

const ANSWER_DATE_LABELS: Record<Exclude<OutsideOfferAnswer, 'pending'>, string> = {
  accepted: 'Acceptée le',
  refused: 'Refusée le',
};

function AnswerChips({
  choices,
  value,
  onChange,
}: {
  choices: readonly OutsideOfferAnswer[];
  value: OutsideOfferAnswer;
  onChange: (answer: OutsideOfferAnswer) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Réponse du vendeur">
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={value === choice}
          onClick={() => onChange(choice)}
          className={value === choice ? chipSelected : chipNeutral}
        >
          {OUTSIDE_OFFER_ANSWER_LABELS[choice]}
        </button>
      ))}
    </div>
  );
}

function PendingAnswer({
  buyerId,
  offer,
  today,
  primary,
}: {
  buyerId: string;
  offer: PendingOutsideOffer;
  today: string;
  primary: boolean;
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState<OutsideOfferAnswer>('accepted');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-3 border-t border-[#E3E6F0] pt-3 first:border-0 first:pt-0 stage:border-white/10"
      data-testid="outside-offer-pending"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await answerOutsideOffer(offer.id, data);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.replace(`${window.location.pathname}#la-vente`);
          router.refresh();
        });
      }}
    >
      <p className="text-[15px] text-brand-darker stage:text-white">
        <span className="font-bold">{offer.label}</span> · {offer.summary} · en attente du vendeur
      </p>
      <input type="hidden" name="answer" value={answer} />
      <AnswerChips choices={['accepted', 'refused']} value={answer} onChange={setAnswer} />
      <label className="flex flex-col gap-1">
        <span className={fieldLabel}>
          {answer === 'refused' ? ANSWER_DATE_LABELS.refused : ANSWER_DATE_LABELS.accepted}
        </span>
        <input
          type="date"
          name="answeredOn"
          defaultValue={today}
          min={offer.offeredOn}
          max={today}
          required
          className={`${inputBase} max-w-[220px]`}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700 stage:text-red-300">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className={primary ? socleBtnFilled : socleBtnOutline}
        >
          {pending ? 'Enregistrement…' : 'Enregistrer la réponse'}
        </button>
        <Link
          href={correctOutsideOfferHref(buyerId, offer.id)}
          className="text-[15px] font-bold text-brand-deep underline underline-offset-4 stage:text-brand"
          data-testid="outside-offer-correct"
        >
          Corriger
        </Link>
      </div>
    </form>
  );
}

export function OutsideOfferPanel({
  buyerId,
  candidates,
  pending,
  today,
  idealHref,
  open,
  correcting = null,
  answering = false,
  candidatesFailed = false,
}: {
  buyerId: string;
  candidates: readonly OutsideOfferCandidate[];
  pending: readonly PendingOutsideOffer[];
  today: string;
  idealHref: string;
  // La saisie est ouverte (« Noter une offre déjà faite », `?offre-deja-faite=1`).
  open: boolean;
  // « Corriger » (`?corriger-offre=<id>`) : la saisie, remplie de l'offre notée.
  correcting?: OutsideOfferCorrection | null;
  // « Noter la réponse du vendeur » (`?reponse-offre=1`) : la réponse porte le bouton plein.
  answering?: boolean;
  // « Son suivi » n'a pas pu être lu : la liste n'est pas « aucun bien » (M98).
  candidatesFailed?: boolean;
}) {
  const router = useRouter();
  const [itemId, setItemId] = useState<string | null>(() => {
    if (correcting && candidates.some((candidate) => candidate.itemId === correcting.itemId)) {
      return correcting.itemId;
    }
    return candidates.length === 1 ? candidates[0].itemId : null;
  });
  const [answer, setAnswer] = useState<OutsideOfferAnswer>(correcting?.answer ?? 'accepted');
  const [error, setError] = useState<string | null>(null);
  const [saving, startTransition] = useTransition();
  const formOpen = open || correcting != null;
  // L'offre en cours de correction ne demande pas en même temps sa réponse.
  const waiting = pending.filter((offer) => offer.id !== correcting?.id);
  if (!formOpen && waiting.length === 0) return null;
  return (
    <section
      id="offre-deja-faite"
      className={`${socleCardBordered} flex scroll-mt-6 flex-col gap-4 p-[18px]`}
      data-testid="outside-offer-panel"
    >
      {waiting.length > 0 ? (
        <div className="flex flex-col gap-3">
          <span className={socleKicker}>Offre en attente du vendeur</span>
          {waiting.map((offer, index) => (
            <PendingAnswer
              key={offer.id}
              buyerId={buyerId}
              offer={offer}
              today={today}
              primary={index === 0 && answering && !formOpen}
            />
          ))}
        </div>
      ) : null}

      {formOpen ? (
        <form
          className="flex flex-col gap-4"
          data-testid="outside-offer-form"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            startTransition(async () => {
              const result = correcting
                ? await correctOutsideOffer(correcting.id, data)
                : await noteOutsideOffer(buyerId, data);
              if (!result.ok) {
                setError(result.error);
                return;
              }
              router.replace(`/acquereurs/${buyerId}`);
              router.refresh();
            });
          }}
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-bold text-brand-darker stage:text-white">
              {correcting ? 'Corriger l’offre notée' : NOTE_OUTSIDE_OFFER_LABEL}
            </h2>
            <p className={hintText}>
              {correcting
                ? 'Reprenez ce qui a été noté par erreur\u00a0: l’offre notée est remplacée par celle-ci.'
                : 'Une offre faite avec le modèle de l’agence\u00a0: aucun document n’est produit, ACM note les faits pour suivre la vente.'}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className={`${fieldLabel} mb-1`}>Le bien</legend>
            <input type="hidden" name="itemId" value={itemId ?? ''} />
            {candidatesFailed ? (
              <p
                role="alert"
                className="text-sm font-semibold text-red-700 stage:text-red-300"
                data-testid="outside-offer-candidates-failed"
              >
                Les biens de son suivi n’ont pas pu être lus&nbsp;: rechargez la page.
              </p>
            ) : null}
            {candidates.length === 0 && !candidatesFailed ? (
              <p className={hintText} data-testid="outside-offer-no-candidate">
                Aucun bien dans sa sélection.
              </p>
            ) : (
              candidates.map((candidate) => (
                <label
                  key={candidate.itemId}
                  className={`flex cursor-pointer items-start gap-3 rounded-[14px] border p-3 ${
                    itemId === candidate.itemId
                      ? 'border-brand-deep bg-brand-soft stage:border-white stage:bg-white/10'
                      : 'border-[#E3E6F0] bg-white stage:border-white/10 stage:bg-white/5'
                  }`}
                >
                  <input
                    type="radio"
                    name="outside-offer-item"
                    checked={itemId === candidate.itemId}
                    onChange={() => setItemId(candidate.itemId)}
                    className="mt-1"
                  />
                  <span className="flex flex-col">
                    <span className="text-[15px] font-bold text-brand-darker stage:text-white">
                      {candidate.label}
                    </span>
                    <span className="text-sm text-[#5B6380] stage:text-white/60">
                      {candidate.hint}
                    </span>
                  </span>
                </label>
              ))
            )}
            <p className={hintText}>
              Le bien n’est pas dans la liste&#x202f;?{' '}
              <Link
                href={idealHref}
                className="font-bold text-brand-deep underline underline-offset-4 stage:text-brand"
                data-testid="outside-offer-add-item"
              >
                Ajouter ce bien à sa sélection
              </Link>
            </p>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>Prix de l’offre (€)</span>
              <PriceInput
                name="price"
                language="fr"
                required
                className={inputBase}
                defaultValue={correcting?.price ?? null}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>Date de l’offre</span>
              <input
                type="date"
                name="offeredOn"
                defaultValue={correcting?.offeredOn ?? today}
                max={today}
                required
                className={inputBase}
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className={fieldLabel}>Réponse du vendeur</span>
            <input type="hidden" name="answer" value={answer} />
            <AnswerChips
              choices={['accepted', 'pending', 'refused']}
              value={answer}
              onChange={setAnswer}
            />
          </div>
          {answer !== 'pending' ? (
            <label className="flex flex-col gap-1">
              <span className={fieldLabel}>{ANSWER_DATE_LABELS[answer]}</span>
              <input
                type="date"
                name="answeredOn"
                defaultValue={correcting?.answeredOn ?? today}
                max={today}
                required
                className={`${inputBase} max-w-[220px]`}
              />
            </label>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm font-semibold text-red-700 stage:text-red-300">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={saving || itemId == null}
              className={socleBtnFilled}
              data-testid="outside-offer-submit"
            >
              {saving
                ? 'Enregistrement…'
                : correcting
                  ? 'Enregistrer la correction'
                  : 'Enregistrer l’offre'}
            </button>
            <Link
              href={`/acquereurs/${buyerId}`}
              className="text-[15px] font-bold text-brand-deep underline underline-offset-4 stage:text-brand"
            >
              Annuler
            </Link>
          </div>
        </form>
      ) : null}
    </section>
  );
}
