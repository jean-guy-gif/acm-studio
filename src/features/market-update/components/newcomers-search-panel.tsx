'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { btnPrimary, btnSecondary, hintText, link as linkStyle } from '@/components/ui/styles';
import { pingExtension } from '@/features/browser-extension/client';
import { NO_EXTENSION_FOR_REFRESH } from '@/features/competitor-refresh/components/refresh-prices-button';
import { recordCompetitorDecision } from '@/features/competitor-search/actions/record-competitor-decision';
import { CandidatePhotos } from '@/features/competitor-search/components/ranked-candidate-card';
import { registerPendingImports } from '@/features/competitor-search/actions/pending-imports';
import {
  importListing,
  READ_FAILURE_LABELS,
} from '@/features/competitor-search/services/import-listing';
import {
  DECISION_REASON_LABELS,
  DECISION_REASONS,
  type DecisionReason,
} from '@/features/competitor-search/services/learn-from-decisions';
import { listingImportDeps } from '@/features/competitor-search/services/listing-import-deps';
import { useDemoMode } from '@/features/demo/components/demo-mode-provider';
import { DpeLetter } from '@/features/dpe/components/dpe-letter';
import { dpeClass } from '@/features/dpe/services/dpe';
import { recordMarketUpdate } from '@/features/market-update/actions/record-market-update';
import {
  searchNewcomers,
  type SearchNewcomersResult,
} from '@/features/market-update/actions/search-newcomers';
import type { NewcomersSearch } from '@/features/market-update/services/market-update-summary';
import { shortDay } from '@/features/market-update/components/market-update-panel';
import { newcomerPriceRanges } from '@/features/market-update/services/newcomer-price-ranges';
import { newcomerPhotoUrls } from '@/features/market-update/services/newcomer-photos';
import type { NewcomerCandidate } from '@/features/market-update/services/newcomers-filter';
import { formatEuro, formatEuroPerSquareMeter, formatNumber } from '@/lib/format';

export const NEWCOMERS_SEARCH_LABEL = 'Chercher les nouveaux venus';
// Mission 129 — annoncé avant (une passe à −5 %, une seconde à −10 % s'il le faut). Lancement,
// mission 5 — sans montant : la recherche compte dans le forfait de l'agence.
export const NEWCOMERS_COST_LABEL =
  'Recherche comptée dans le forfait du mois, deux fois si elle s’élargit.';
export const NEWCOMERS_LIMITED_LABEL = 'Recherche limitée à la fourchette cherchée';

type Found = Extract<SearchNewcomersResult, { ok: true }>;
type CardState = 'open' | 'importing' | 'retained' | 'pending' | 'rejected';

// Mission 127 B — après le point, l'étape (c) : « Chercher les nouveaux venus sur le marché ? »
// (appel payant, jamais sans le clic, M50), puis la liste « Nouveaux sur le marché depuis le
// rendez-vous » : seuls les biens à votre prix ou moins, vus sur le marché après le rendez-vous.
// « Retenir » enregistre d'abord le bien en attente (M101), le lit par l'extension et le crée dans
// le dossier (le même enchaînement que la préparation), puis réécrit le point du jour ; « Écarter »
// écrit la décision avec son motif (M50). En démo, aucun appel : la recherche simulée (M114).
export function NewcomersSearchPanel({
  projectId,
  meetingDate,
  searched,
  stored = null,
  priceCeiling = null,
  onPointRewritten,
}: {
  projectId: string;
  meetingDate: string | null;
  // Une recherche a déjà été faite pour le point du jour : seul le lien texte reste.
  searched: boolean;
  // Mission 127 B — la recherche gardée sur le point du jour, avec ses propositions encore à
  // trancher : le panneau repart d'elles après un rechargement (Jean-Guy, 30/10).
  stored?: NewcomersSearch | null;
  // Le prix de commercialisation, pour redire le plafond après un rechargement.
  priceCeiling?: number | null;
  onPointRewritten?: (line: string) => void;
}) {
  const router = useRouter();
  const demo = useDemoMode();
  // Ouvert en carte ; « Pas maintenant » le replie en lien texte (décision de Jean-Guy, 29/10).
  const [shown, setShown] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(() =>
    stored && stored.proposed.length > 0
      ? {
          ok: true,
          newcomers: stored.proposed.map((item) => ({
            ...item,
            snapshot: (item.snapshot ?? {}) as NewcomerCandidate['snapshot'],
          })),
          found: stored.found,
          billed: stored.billed,
          excludedNoDate: stored.excludedNoDate,
          excludedKnown: 0,
          concludedAt: meetingDate ?? '',
          priceCeiling: priceCeiling != null ? Math.round(priceCeiling) : 0,
          priceRange: stored.priceRange ?? {
            min: 0,
            max: priceCeiling != null ? Math.round(priceCeiling) : 0,
          },
          widened: stored.widened,
          widenRefused: null,
          updateId: null,
          line: null,
        }
      : null,
  );
  const [states, setStates] = useState<Record<string, CardState>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const since = meetingDate ? shortDay(meetingDate) : null;
  // Mission 129 — la fourchette dite avant la recherche, du prix de commercialisation.
  const ranges = newcomerPriceRanges(priceCeiling ?? 0);
  // Une recherche par point, pas de « Chercher encore » : recherche faite, plus rien à proposer.
  if (searched && !found) return null;

  const search = async () => {
    setBusy(true);
    setError(null);
    try {
      if (!demo) {
        const ping = await pingExtension();
        if (!ping.available) {
          setError(`${NO_EXTENSION_FOR_REFRESH} La recherche passe par elle.`);
          return;
        }
      }
      const result = await searchNewcomers(projectId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFound(result);
      if (result.line) onPointRewritten?.(result.line);
      router.refresh();
    } catch {
      setError('La recherche des nouveaux venus a échoué. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const retain = async (candidate: NewcomerCandidate) => {
    setStates((current) => ({ ...current, [candidate.url]: 'importing' }));
    setNotes((current) => ({ ...current, [candidate.url]: '' }));
    try {
      const registered = await registerPendingImports(projectId, [
        { url: candidate.url, snapshot: candidate.snapshot },
      ]);
      if (!registered.ok) {
        setStates((current) => ({ ...current, [candidate.url]: 'open' }));
        setNotes((current) => ({ ...current, [candidate.url]: registered.error }));
        return;
      }
      if (!demo) {
        const ping = await pingExtension();
        if (!ping.available) {
          setStates((current) => ({ ...current, [candidate.url]: 'pending' }));
          setNotes((current) => ({
            ...current,
            [candidate.url]:
              'Retenu, en attente d’import\u00a0: installez ou activez l’extension ACM, puis «\u00a0Réessayer\u00a0» sur la page des concurrents.',
          }));
          return;
        }
      }
      const outcome = await importListing(
        candidate.url,
        listingImportDeps({
          projectId,
          propertyType: candidate.propertyType,
          fromStreamEstate: true,
          robotsCache: new Map(),
          demo,
        }),
      );
      if (outcome.status === 'pending') {
        setStates((current) => ({ ...current, [candidate.url]: 'pending' }));
        setNotes((current) => ({
          ...current,
          [candidate.url]: `Retenu, en attente d’import\u00a0: ${READ_FAILURE_LABELS[outcome.cause]}.`,
        }));
        return;
      }
      if (outcome.status === 'imported_withdrawn') {
        setStates((current) => ({ ...current, [candidate.url]: 'rejected' }));
        setNotes((current) => ({
          ...current,
          [candidate.url]:
            'Cette annonce n’est plus en ligne\u00a0: entrée dans le dossier, non retenue.',
        }));
        return;
      }
      const decision = new FormData();
      decision.set('listing_url', candidate.url);
      decision.set('decision', 'accepted');
      decision.set('price', String(candidate.price));
      if (candidate.surfaceArea != null)
        decision.set('surface_area', String(candidate.surfaceArea));
      if (candidate.roomsCount != null) decision.set('rooms_count', String(candidate.roomsCount));
      if (candidate.city) decision.set('city', candidate.city);
      if (candidate.propertyType) decision.set('property_type', candidate.propertyType);
      await recordCompetitorDecision(projectId, decision);
      const rewritten = await recordMarketUpdate(projectId);
      setStates((current) => ({ ...current, [candidate.url]: 'retained' }));
      setNotes((current) => ({
        ...current,
        [candidate.url]:
          outcome.status === 'imported_from_search'
            ? 'Retenu ✓\u00a0: ajouté au dossier et à Prospection (annonce illisible\u00a0: chiffres de la recherche, à vérifier)'
            : 'Retenu ✓\u00a0: ajouté au dossier et à Prospection',
      }));
      if (rewritten.ok) onPointRewritten?.(rewritten.line);
      router.refresh();
    } catch {
      setStates((current) => ({ ...current, [candidate.url]: 'open' }));
      setNotes((current) => ({ ...current, [candidate.url]: 'La retenue a échoué. Réessayez.' }));
    }
  };

  const reject = async (candidate: NewcomerCandidate, reason: DecisionReason, comment: string) => {
    const decision = new FormData();
    decision.set('listing_url', candidate.url);
    decision.set('decision', 'rejected');
    decision.set('reason', reason);
    if (comment.trim()) decision.set('comment', comment.trim().slice(0, 500));
    decision.set('price', String(candidate.price));
    if (candidate.surfaceArea != null) decision.set('surface_area', String(candidate.surfaceArea));
    if (candidate.roomsCount != null) decision.set('rooms_count', String(candidate.roomsCount));
    if (candidate.city) decision.set('city', candidate.city);
    if (candidate.propertyType) decision.set('property_type', candidate.propertyType);
    try {
      const result = await recordCompetitorDecision(projectId, decision);
      if (result.ok) {
        setStates((current) => ({ ...current, [candidate.url]: 'rejected' }));
        setNotes((current) => ({
          ...current,
          [candidate.url]: `Écarté · ${DECISION_REASON_LABELS[reason]}`,
        }));
        const rewritten = await recordMarketUpdate(projectId, {
          settledProposalUrl: candidate.url,
        });
        if (rewritten.ok) onPointRewritten?.(rewritten.line);
      } else {
        setNotes((current) => ({ ...current, [candidate.url]: result.error }));
      }
    } catch {
      setNotes((current) => ({
        ...current,
        [candidate.url]: 'L’écart n’a pas pu être enregistré.',
      }));
    }
  };

  if (found) {
    const parts = [
      `${found.found} trouvé${found.found > 1 ? 's' : ''}`,
      demo
        ? '0 annonce comptée'
        : `${formatNumber(found.billed)} annonce${found.billed > 1 ? 's' : ''} comptée${found.billed > 1 ? 's' : ''}`,
      'critères du dossier',
      since ? `vus sur le marché après le ${since}` : null,
      found.priceRange.max > 0
        ? `cherchés de ${formatEuro(found.priceRange.min)} à ${formatEuro(found.priceRange.max)}`
        : NEWCOMERS_LIMITED_LABEL,
      found.widened ? 'recherche élargie à 10 % sous le prix de commercialisation' : null,
      found.widenRefused === 'budget'
        ? 'recherche non élargie\u00a0: forfait du mois atteint'
        : found.widenRefused === 'unreadable'
          ? 'recherche non élargie\u00a0: forfait du mois illisible, réessayez plus tard'
          : found.widenRefused === 'failed'
            ? 'recherche non élargie pour l’instant, réessayez plus tard'
            : null,
    ].filter(Boolean);
    return (
      <div
        className="mt-1 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 stage:border-white/10 stage:bg-white/5"
        data-testid="newcomers-results"
      >
        <span className="font-title text-sm font-bold text-zinc-900 stage:text-white">
          Nouveaux sur le marché depuis le rendez-vous
        </span>
        <span className="text-xs text-zinc-600 stage:text-white/70">{parts.join(' · ')}</span>
        {found.excludedNoDate > 0 ? (
          <span className="text-xs text-zinc-500 stage:text-white/60">
            {found.excludedNoDate} annonce{found.excludedNoDate > 1 ? 's' : ''} écartée
            {found.excludedNoDate > 1 ? 's' : ''}&nbsp;: on ne sait pas depuis quand{' '}
            {found.excludedNoDate > 1 ? 'elles sont' : 'elle est'} en ligne.
          </span>
        ) : null}
        {found.newcomers.length === 0 ? (
          <p className="text-sm text-zinc-600 stage:text-white/70" data-testid="newcomers-none">
            Aucun nouveau venu{since ? ` depuis le ${since}` : ''} avec les critères du dossier, de{' '}
            {formatEuro(found.priceRange.min)} à {formatEuro(found.priceRange.max)}.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="newcomers-list">
            {found.newcomers.map((candidate) => {
              const state = states[candidate.url] ?? 'open';
              return (
                <NewcomerCard
                  key={candidate.url}
                  candidate={candidate}
                  state={state}
                  note={notes[candidate.url] ?? null}
                  listingLink={!demo}
                  onRetain={() => void retain(candidate)}
                  onReject={(reason, comment) => void reject(candidate, reason, comment)}
                />
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  if (!shown) {
    return (
      <button
        type="button"
        className={`${linkStyle} self-start text-xs`}
        disabled={busy}
        onClick={() => setShown(true)}
        data-testid="newcomers-search-link"
      >
        Chercher les nouveaux venus
      </button>
    );
  }

  return (
    <div
      className="mt-1 flex flex-col gap-2 rounded-xl border border-brand/40 bg-brand-soft/40 p-3 stage:border-white/10 stage:bg-white/5"
      data-testid="newcomers-proposal"
    >
      <span className="font-title text-sm font-bold text-zinc-900 stage:text-white">
        Chercher les nouveaux venus sur le marché&#x202f;?
      </span>
      <p className={hintText}>
        Les biens vus sur le marché{since ? ` depuis le ${since}` : ' depuis le rendez-vous'}, avec
        les critères du dossier, de {formatEuro(ranges.first.min)} à {formatEuro(ranges.first.max)}{' '}
        (jusqu’à 5 % sous le prix de commercialisation). S’il y en a moins de 3, la recherche
        s’élargit à partir de {formatEuro(ranges.widened.min)} (jusqu’à 10 % sous). Sans ceux déjà
        retenus ou écartés.
      </p>
      <p className={hintText}>{NEWCOMERS_COST_LABEL}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={btnPrimary}
          disabled={busy}
          onClick={() => void search()}
          data-testid="newcomers-search"
        >
          {busy ? 'Recherche en cours…' : NEWCOMERS_SEARCH_LABEL}
        </button>
        {busy ? (
          <span className={hintText}>
            {/* Rien ne dit « démonstration » à l'écran (décision du 23/10). */}
            La recherche compte dans le forfait du mois&#x202f;; seules les annonces reçues sont
            comptées.
          </span>
        ) : (
          <button
            type="button"
            className={`${linkStyle} text-xs`}
            onClick={() => setShown(false)}
            data-testid="newcomers-later"
          >
            Pas maintenant
          </button>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function NewcomerCard({
  candidate,
  state,
  note,
  listingLink,
  onRetain,
  onReject,
}: {
  candidate: NewcomerCandidate;
  state: CardState;
  note: string | null;
  // Lot « Point marché » (09/12) — « Voir l'annonce », jamais pour une annonce de démonstration, qui
  // ne mène à aucun portail (M114, M152 B).
  listingLink: boolean;
  onRetain: () => void;
  onReject: (reason: DecisionReason, comment: string) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<DecisionReason>('price_too_high');
  const [comment, setComment] = useState('');
  const facts = [
    candidate.surfaceArea != null ? `${formatNumber(candidate.surfaceArea)} m²` : null,
    candidate.roomsCount != null
      ? `${candidate.roomsCount} pièce${candidate.roomsCount > 1 ? 's' : ''}`
      : null,
  ].filter(Boolean);
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3 stage:border-white/10 stage:bg-white/5"
      data-testid="newcomer-card"
      data-state={state}
    >
      {/* Lot « Point marché » (Jean-Guy, 09/12) — toutes les photos, à faire défiler, la galerie de
          la carte de la recherche de concurrents. */}
      <div className="overflow-hidden rounded-lg">
        <CandidatePhotos photos={newcomerPhotoUrls(candidate)} alt={candidate.label} />
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-title text-sm font-bold text-zinc-900 stage:text-white">
          {candidate.label}
        </span>
        <span className="font-title text-lg font-bold text-brand-deep stage:text-white">
          {formatEuro(candidate.price)}
          {candidate.pricePerSqm != null ? (
            <span className="ml-2 text-xs font-semibold text-zinc-500 stage:text-white/60">
              {formatEuroPerSquareMeter(candidate.pricePerSqm)}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-600 stage:text-white/70">
          {facts.join(' · ')}
          {dpeClass(candidate.energyClass) ? (
            <DpeLetter letter={dpeClass(candidate.energyClass)!} />
          ) : null}
        </span>
        <span className="text-xs text-zinc-500 stage:text-white/60">
          Vu par la recherche le {shortDay(candidate.seenSince)}, après le rendez-vous
        </span>
      </div>
      {state === 'open' ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={onRetain}
            data-testid="newcomer-retain"
          >
            Retenir
          </button>
          {listingLink ? (
            <a
              href={candidate.url}
              target="_blank"
              rel="noreferrer noopener"
              className={`${btnSecondary} px-3 py-1.5`}
              data-testid="newcomer-listing"
            >
              Voir l’annonce
            </a>
          ) : null}
          {rejecting ? (
            <>
              <select
                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs"
                value={reason}
                onChange={(event) => setReason(event.target.value as DecisionReason)}
                aria-label="Motif"
              >
                {DECISION_REASONS.map((value) => (
                  <option key={value} value={value}>
                    {DECISION_REASON_LABELS[value]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs"
                placeholder="Précision (facultatif)"
                aria-label="Précision (facultatif)"
                maxLength={500}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
              <button
                type="button"
                className={`${linkStyle} text-xs`}
                onClick={() => onReject(reason, comment)}
                data-testid="newcomer-reject-confirm"
              >
                Écarter avec ce motif
              </button>
              <button
                type="button"
                className={`${linkStyle} text-xs`}
                onClick={() => setRejecting(false)}
              >
                Annuler
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`${linkStyle} text-xs`}
              onClick={() => setRejecting(true)}
              data-testid="newcomer-reject"
            >
              Écarter
            </button>
          )}
        </div>
      ) : state === 'importing' ? (
        <span className="text-xs text-zinc-500 stage:text-white/60">Import…</span>
      ) : (
        <span
          className={`text-xs font-semibold ${state === 'retained' ? 'text-emerald-700 stage:text-emerald-300' : 'text-zinc-600 stage:text-white/70'}`}
          data-testid="newcomer-note"
        >
          {note}
        </span>
      )}
      {state === 'open' && note ? <span className="text-xs text-red-700">{note}</span> : null}
    </li>
  );
}
