'use client';

import type {
  ApplySavedSearchResult,
  SavedSearchesResult,
} from '@/features/competitor-search/actions/saved-searches';
import type { SavedSearch } from '@/features/competitor-search/services/saved-searches';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';

import { RemoteImage } from '@/components/ui/remote-image';
import {
  alertError,
  btnPrimary,
  btnSecondary,
  card,
  formSectionTitle,
  hintText,
  link as linkCls,
  softPanel,
} from '@/components/ui/styles';
import {
  BUDGET_REACHED_HINT,
  BUDGET_REACHED_LABEL,
} from '@/features/search-budget/services/budget';

import { recallStreamEstateResult } from '@/features/competitor-search/actions/kept-result';
import { registerPendingImports } from '@/features/competitor-search/actions/pending-imports';
import {
  batchProgressLabel,
  runBatchImport,
  type BatchProgress,
} from '@/features/competitor-search/services/batch-import';
import {
  importListing,
  isRetained,
  READ_FAILURE_LABELS,
  type ImportListingOutcome,
} from '@/features/competitor-search/services/import-listing';
import { listingImportDeps } from '@/features/competitor-search/services/listing-import-deps';
import {
  LISTING_WITHDRAWN_LABEL,
  PENDING_IMPORTS_HINT,
  pendingImportsTitle,
} from '@/features/competitor-search/services/pending-import-labels';
import { candidateSnapshot } from '@/features/competitor-search/services/search-snapshot';
import { pendingImportLabel } from '@/features/competitor-search/services/pending-import-labels';
import {
  DismissedDuplicates,
  type DismissedDuplicate,
} from '@/features/comparables/components/dismissed-duplicates';
import type { PrepareSearchResult } from '@/features/competitor-search/actions/prepare-competitor-search';
import type { PrepareOpenSearchesResult } from '@/features/competitor-search/actions/prepare-open-searches';
import type {
  RememberPortalPlacesInput,
  RememberPortalPlacesResult,
} from '@/features/competitor-search/actions/remember-portal-places';
import type { RankSearchResult } from '@/features/competitor-search/actions/rank-competitor-candidates';
import type { BatchDecision } from '@/features/competitor-search/actions/record-competitor-decisions';
import type {
  StreamEstateResume,
  StreamEstateSearchResult,
} from '@/features/competitor-search/actions/search-stream-estate';
import {
  closeSearchWindowViaExtension,
  listSearchTabUrlsViaExtension,
  openSearchTabsViaExtension,
  openSearchWindowViaExtension,
  pingExtension,
  readSearchTabsViaExtension,
} from '@/features/browser-extension/client';
import {
  ExtensionRequiredNotice,
  type ExtensionIssue,
} from '@/features/browser-extension/extension-required-notice';
import { missingExtensionIssue } from '@/features/browser-extension/extension-issue';
import { useCompetitorLocator } from '@/features/competitor-locator/use-competitor-locator';
import {
  RankedCandidateCard,
  StreamEstateFactsLine,
  type DecisionPayload,
} from '@/features/competitor-search/components/ranked-candidate-card';
import { type PortalRobotsCache } from '@/features/competitor-search/services/read-page-via-extension';
import type { SaveSearchSettingsResult } from '@/features/competitor-search/actions/save-search-settings';
import {
  SEARCH_DEFAULTS_SAVED,
  SearchSettingsBlock,
} from '@/features/competitor-search/components/search-settings-block';
import type { SaveSearchDefaultsResult } from '@/features/competitor-search/actions/save-search-defaults';
import { batchDecisions, decisionOf } from '@/features/competitor-search/services/batch-decisions';
import {
  applySavedSearch,
  settingsChangeKind,
  settingsToInput,
  type SearchDefaults,
  type SearchSettings,
  type SearchSettingsInput,
  type SettingRange,
} from '@/features/competitor-search/services/search-settings';
import { readSearchSettingsInput } from '@/features/competitor-search/services/search-settings-schema';
import { sortReceived } from '@/features/competitor-search/services/search-filters';
import { showBatchImport } from '@/features/competitor-search/services/batch-import-visibility';
import {
  canSearchMore,
  describeStreamEstateSearch,
  afterSettingsChange,
  mergeStreamEstateNote,
  PAID_CHANGE_WARNING,
  MORE_LABEL,
  resumeMemory,
  type StreamEstateSearchNote,
} from '@/features/competitor-search/services/stream-estate-summary';
import { runPaidSearch } from '@/features/competitor-search/services/paid-search-guard';
import { RELAUNCH_CONFIRM_TEXT } from '@/features/competitor-search/services/kept-result';
import { surfaceToleranceLabel } from '@/features/competitor-search/services/describe-loosening';
import { SECTOR_NEUTRAL_MESSAGES } from '@/features/competitor-search/services/geocode-subject';
import { splitVisible, VISIBLE_CANDIDATES } from '@/features/competitor-search/services/proximity';
import { showsNotFoundPage } from '@/features/competitor-search/services/withdrawn-proof';
import {
  awaitOpenedTabs,
  countOurTabs,
} from '@/features/competitor-search/services/await-opened-tabs';
import {
  inSearchScope,
  NO_PORTAL_TAB,
  openingNotes,
  PORTAL_NAMES,
  POSTAL_CODE_MISSING,
  readingNotes,
  searchHeadline,
  TABS_NOT_OPENED,
  TABS_NOT_READ,
  type SearchScope,
} from '@/features/competitor-search/services/portal-notes';
import {
  describeReadCounts,
  readSearchPages,
} from '@/features/competitor-search/services/read-search-pages';
import { formatEuro, formatSquareMeters } from '@/lib/format';
import {
  STREAM_ESTATE_LABEL,
  STREAM_ESTATE_SEARCH_BUTTON,
  STREAM_ESTATE_SOURCE,
  type CompetitorCandidate,
  type ExcludedForMissing,
  type Loosening,
  type PortalSearchResult,
  type RankedCandidate,
  type RecordDecisionResult,
  type SectorStatus,
} from '@/features/competitor-search/types';

// Mission 61 — l'état d'admissibilité renvoyé par le classement, pour le bandeau.
type Admissibility = {
  loosening: Loosening;
  excludedForMissing: ExcludedForMissing;
  belowMinimum: boolean;
  target: number;
  minimum: number;
  rankedCount: number;
  // Le neuf : ajouté en complément (sous 3 dans l'ancien) ou tenu en réserve.
  newBuildAdded: number;
  newBuildHeld: number;
  // Lot H — les biens vus par deux sources, gardés une fois.
  duplicates: number;
};

const plural = (count: number, one: string, many: string): string =>
  `${count} ${count > 1 ? many : one}`;

const euro = (value: number | null): string => (value != null ? formatEuro(value) : '—');

type Props = {
  projectId: string;
  criteriaLabel: string;
  // Le serveur prépare les critères et classe (avec l'apprentissage) ; la LECTURE des onglets
  // de recherche se fait par l'extension, dans le navigateur.
  prepareAction: () => Promise<PrepareSearchResult>;
  // Lot I — `mixId` : les étapes d'un clic « Chercher les concurrents » écrivent d'où viennent les
  // biens proposés (`search_source_mix`) ; sans lui, rien n'est écrit.
  rankAction: (portals: PortalSearchResult[], mixId?: string | null) => Promise<RankSearchResult>;
  recordDecisionAction: (formData: FormData) => Promise<RecordDecisionResult>;
  // §8 — import d'un concurrent depuis le HTML lu par l'extension, et écriture des
  // décisions du lot (retenues + écartées) en un appel.
  recordDecisionsAction: (decisions: BatchDecision[]) => Promise<RecordDecisionResult>;
  // Mission 69 — « Ouvrir mes recherches » (adresses déjà filtrées) et l'apprentissage des
  // identifiants de commune relevés dans les onglets lus.
  prepareOpenAction: () => Promise<PrepareOpenSearchesResult>;
  rememberPlacesAction: (pages: RememberPortalPlacesInput) => Promise<RememberPortalPlacesResult>;
  // Essai Stream Estate — fourni par la page SEULEMENT si la clé est définie côté serveur ;
  // absent, le bouton n'existe pas.
  // Mission 71 — `resume` : « Chercher encore », reprise au plafond.
  streamEstateAction?: (
    resume?: StreamEstateResume | null,
    mixId?: string | null,
  ) => Promise<StreamEstateSearchResult>;
  // Mission 100 — le budget de recherche du mois est atteint : le bouton est remplacé.
  budgetReached?: boolean;
  // Mission 107 — la recherche Stream Estate existe pour ce dossier (clé définie, pas un
  // exemple), même quand le budget du mois est atteint : le résultat gardé se rouvre.
  keptResultAvailable?: boolean;
  // Mission 100 — « 80 % du budget de recherche du mois utilisé », pour le manager seulement.
  budgetNotice?: string | null;
  // Mission 99 — « Réglages de la recherche » : ce qui est enregistré sur le dossier, ce que
  // l'outil utiliserait seul, et l'action qui enregistre. Fourni avec la recherche Stream Estate.
  searchSettings?: {
    saved: SearchSettings;
    defaults: SearchDefaults;
    saveAction: (input: SearchSettingsInput) => Promise<SaveSearchSettingsResult>;
    // Mission 108 — les réglages gardés par défaut par le conseiller, et l'action qui les garde.
    advisorDefaults: SearchSettings;
    saveDefaultsAction: (input: SearchSettingsInput) => Promise<SaveSearchDefaultsResult>;
    // Mission 110 — les recherches nommées du conseiller, et leurs actions.
    savedSearches: SavedSearch[];
    saveNamedAction: (name: string, input: SearchSettingsInput) => Promise<SavedSearchesResult>;
    applyNamedAction: (searchId: string) => Promise<ApplySavedSearchResult>;
    deleteNamedAction: (searchId: string) => Promise<SavedSearchesResult>;
  };
  // Mission 110 — le mode expert du conseiller : aides masquées.
  expertMode?: boolean;
  // Mission 114 — l'agence de démonstration : l'écran ne sonde pas l'extension, n'ouvre aucune
  // fenêtre de portail, ne parle ni de coût ni de portails ; les données viennent du serveur.
  demo?: boolean;
  // Lot H — le bien vendeur n'a pas de code postal : les portails ne s'ouvrent pas, et l'écran le
  // dit avant la recherche.
  postalCodeMissing?: boolean;
};

// Seuil de ressemblance : sans fourchette saisie, une annonce en dessous n'est pas cochée d'office.
// L'affichage, lui, suit l'ordre « les plus proches » (étape 2) : les 10 premiers, puis le reste
// derrière « Voir les N autres ». On ne masque rien (mission 36) — un clic révèle tout.
const SIMILARITY_THRESHOLD = 60;

function CandidateCard({
  candidate,
  onImport,
  onDiscard,
  pending,
}: {
  candidate: CompetitorCandidate;
  // §3 — import EN PLACE : renvoie null si le concurrent a bien été créé (la carte est
  // alors retirée par le parent), sinon la CAUSE réelle de l'échec (affichée).
  onImport: () => Promise<string | null>;
  onDiscard: () => void;
  pending: boolean;
}) {
  const [importing, setImporting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const photos = candidate.photoUrls;
  const shown = photos.length > 0 ? Math.min(photoIndex, photos.length - 1) : 0;
  const step = (delta: number) =>
    setPhotoIndex((index) => (index + delta + photos.length) % photos.length);
  return (
    <div
      className={`${card} group flex flex-col gap-2.5 overflow-hidden transition-colors hover:border-brand/60 stage:hover:border-brand/60`}
    >
      <div className="relative h-36 w-full">
        {photos.length > 0 ? (
          <RemoteImage
            src={photos[shown]}
            alt={candidate.title ?? 'Bien concurrent'}
            className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            fallbackClassName="h-36 w-full"
          />
        ) : (
          <div className="flex h-36 w-full items-center justify-center bg-zinc-50 text-xs text-zinc-500 stage:bg-white/5 stage:text-white/40">
            Photo indisponible
          </div>
        )}
        {/* Défiler SUR PLACE, dans la carte : flèches + compteur, pas de lightbox. Une
            seule photo → pas de flèches (plutôt que des flèches inertes). */}
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Photo précédente"
              onClick={() => step(-1)}
              className="absolute top-1/2 left-1 -translate-y-1/2 rounded-full bg-black/45 px-2 py-1 text-sm leading-none text-white hover:bg-black/65"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Photo suivante"
              onClick={() => step(1)}
              className="absolute top-1/2 right-1 -translate-y-1/2 rounded-full bg-black/45 px-2 py-1 text-sm leading-none text-white hover:bg-black/65"
            >
              ›
            </button>
            <span className="absolute right-1 bottom-1 rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white">
              {shown + 1}/{photos.length}
            </span>
          </>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-3.5 pb-3.5">
        <div className="font-title text-base leading-snug font-semibold capitalize text-zinc-900 stage:text-white">
          {candidate.title ?? 'Annonce détectée'}
        </div>
        <div className="text-sm text-zinc-500 stage:text-white/60">
          <span className="font-semibold text-brand-deep stage:text-white">
            {euro(candidate.price)}
          </span>
          {candidate.surfaceArea != null ? ` · ${formatSquareMeters(candidate.surfaceArea)}` : ''}
          {candidate.roomsCount != null ? ` · ${candidate.roomsCount} pièces` : ''}
        </div>
        {candidate.streamEstate ? <StreamEstateFactsLine facts={candidate.streamEstate} /> : null}
        <div className="mt-auto flex flex-col gap-2 pt-2 text-sm">
          {failed ? (
            // La cause réelle, visible sur la carte (pas seulement dans la console).
            <p className="text-xs font-medium text-amber-700 stage:text-amber-300">
              L’import a échoué — cause&nbsp;: {failed}. Réessayez, ou ouvrez l’annonce.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 text-xs">
            {/* §3 — en place : on clique, ça se fait, la carte quitte la liste. */}
            <button
              type="button"
              disabled={pending || importing}
              onClick={async () => {
                setFailed(null);
                setImporting(true);
                const reason = await onImport();
                if (reason != null) {
                  setImporting(false);
                  setFailed(reason);
                }
                // Si null, le parent retire la carte ; pas besoin de remettre l'état.
              }}
              className={`${btnPrimary} px-3 py-1.5`}
            >
              {importing ? 'Import en cours…' : 'Retenir et importer'}
            </button>
            <a
              href={candidate.url}
              target="_blank"
              rel="noreferrer noopener"
              className={`${btnSecondary} px-3 py-1.5`}
            >
              Voir l’annonce
            </a>
            <button
              type="button"
              onClick={onDiscard}
              disabled={pending || importing}
              className={`${btnSecondary} px-3 py-1.5`}
            >
              Écarter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PortalBlock({
  portal,
  onImport,
  pending,
}: {
  portal: PortalSearchResult;
  onImport: (candidate: CompetitorCandidate) => Promise<string | null>;
  pending: boolean;
}) {
  const [discarded, setDiscarded] = useState<Set<string>>(new Set());

  const visible = portal.candidates.filter((candidate) => !discarded.has(candidate.url));

  return (
    <section className={`${card} flex flex-col gap-3 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={formSectionTitle}>{portal.label}</h2>
        {/* Essai Stream Estate : pas de page de recherche publique, donc pas de lien. */}
        {portal.searchUrl !== '' ? (
          <a
            href={portal.searchUrl}
            target="_blank"
            rel="noreferrer noopener"
            className={`${linkCls} text-sm hover:underline`}
          >
            Ouvrir la recherche {portal.label}
          </a>
        ) : null}
      </div>

      {portal.status === 'ok' ? (
        <>
          <p className={hintText}>
            {visible.length} annonce{visible.length > 1 ? 's' : ''} détectée
            {visible.length > 1 ? 's' : ''} — retenez ou écartez chaque suggestion.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((candidate) => (
              <CandidateCard
                key={candidate.url}
                candidate={candidate}
                onImport={() => onImport(candidate)}
                pending={pending}
                onDiscard={() =>
                  setDiscarded((current) => {
                    const next = new Set(current);
                    next.add(candidate.url);
                    return next;
                  })
                }
              />
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm font-medium text-amber-700 stage:text-amber-300">{portal.message}</p>
      )}
    </section>
  );
}

// Mission 101 — une fiche du lot : trois lectures de 30 s, leurs pauses, puis la création depuis
// la recherche. Au-delà, le lot passe à la suivante ; le bien, lui, reste enregistré en attente.
const BATCH_ITEM_SAFETY_MS = 200_000;
const RETAINED_NOT_SAVED_MESSAGE =
  'Les concurrents retenus n’ont pas pu être enregistrés\u00a0: rien n’a été lancé. Réessayez.';
const RETAINED_SAVED_WITHOUT_EXTENSION_MESSAGE =
  'Vos concurrents retenus sont enregistrés, en attente d’import\u00a0: ils sont listés sur la page des concurrents, où «\u00a0Réessayer\u00a0» les importera';
const pendingReason = (cause: keyof typeof READ_FAILURE_LABELS): string =>
  `en attente d’import — ${READ_FAILURE_LABELS[cause]}`;

export function CompetitorSearchPanel({
  projectId,
  criteriaLabel,
  prepareAction,
  rankAction,
  recordDecisionAction,
  recordDecisionsAction,
  prepareOpenAction,
  rememberPlacesAction,
  streamEstateAction,
  budgetReached = false,
  keptResultAvailable = false,
  budgetNotice = null,
  searchSettings,
  expertMode = false,
  demo = false,
  postalCodeMissing = false,
}: Props) {
  const [pending, startTransition] = useTransition();
  // Mission 114 — en démonstration, l'extension est tenue pour présente sans être sondée : la
  // lecture des pages est simulée côté serveur, où le repère de l'agence est revérifié.
  const detect = (options?: { force?: boolean }) =>
    demo ? Promise.resolve({ available: true as const }) : pingExtension(options);
  // Mission 75 — après chaque import, ACM demande l'adresse du concurrent au Localisateur.
  const { refresh: refreshLocator } = useCompetitorLocator(projectId, false);
  const [error, setError] = useState<string | null>(null);
  // Mission 74 — l'extension manque ou est trop ancienne : un seul message, sans repli.
  const [extensionIssue, setExtensionIssue] = useState<ExtensionIssue | null>(null);
  const [portals, setPortals] = useState<PortalSearchResult[] | null>(null);
  // §1 (revue) — la fourchette du bien vendeur : la liste principale n'en sort pas.
  const [advisorRange, setAdvisorRange] = useState<{ min: number | null; max: number | null }>({
    min: null,
    max: null,
  });
  const [ranked, setRanked] = useState<RankedCandidate[]>([]);
  const [admissibility, setAdmissibility] = useState<Admissibility | null>(null);
  const [learnedNotes, setLearnedNotes] = useState<string[]>([]);
  // Étape 2 — le secteur : distances mesurées depuis l'adresse du bien, ou neutre (et pourquoi).
  const [sector, setSector] = useState<SectorStatus | null>(null);
  const [decided, setDecided] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [showLessRelevant, setShowLessRelevant] = useState(false);
  // §8 — sélection du lot. On stocke les CHOIX EXPLICITES (url → coché ?) ; une carte
  // absente suit son défaut : cochée d'office au-dessus du seuil ET de type connu,
  // décochée sinon (en dessous du seuil, ou type non précisé quel que soit le score).
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<BatchProgress | null>(null);
  // Mission 101 — annonces trouvées retirées, entrées dans le dossier sans être retenues.
  const [withdrawnImported, setWithdrawnImported] = useState(0);
  // Mission 108 — « Réessayer » sous le message d'installation : la détection complète.
  const retryExtension = async () => {
    const ping = await detect({ force: true });
    setExtensionIssue(ping.available ? null : missingExtensionIssue());
    if (ping.available) setError(null);
  };
  // Mission 108 — annonces déjà dans le dossier, écartées : « la retenir ? ».
  const [dismissedDuplicates, setDismissedDuplicates] = useState<DismissedDuplicate[]>([]);
  const noteDismissedDuplicate = (candidate: CompetitorCandidate, comparableId: string) =>
    setDismissedDuplicates((current) =>
      current.some((item) => item.id === comparableId)
        ? current
        : [
            ...current,
            { id: comparableId, label: pendingImportLabel(candidateSnapshot(candidate)) },
          ],
    );
  // La fiche en échec ET sa cause réelle (robots ? prix ? fenêtre ?), affichée.
  const [importFailures, setImportFailures] = useState<
    { entry: RankedCandidate; reason: string }[]
  >([]);
  // Mission 69 — la lecture des onglets des portails. Lot H (Jean-Guy, 04/12) — un seul bouton
  // lance Stream Estate et les portails : `searchingAll` couvre toute la recherche ; les portails
  // disent en une ligne ce qu'ils n'ont pas pu faire, sans retenir le reste.
  const [reading, setReading] = useState(false);
  const [searchingAll, setSearchingAll] = useState(false);
  const [portalsSearched, setPortalsSearched] = useState(false);
  const [readSummary, setReadSummary] = useState<string[]>([]);
  const [portalNotes, setPortalNotes] = useState<string[]>([]);
  // La liste des portails la plus récente, lue sans attendre un nouveau rendu : la recherche
  // enchaîne Stream Estate puis la lecture des onglets dans le même geste.
  const portalsRef = useRef<PortalSearchResult[] | null>(null);
  // Lot I — l'identifiant du clic « Chercher les concurrents » en cours : « Chercher encore » et
  // « Relire les portails » complètent sa ligne de la mesure des sources (le serveur exclut la
  // démonstration et le dossier d'exemple).
  const mixRef = useRef<string | null>(null);
  // Essai Stream Estate — recherche en cours, et ce qu'elle a coûté / rapporté.
  const [streamSearching, setStreamSearching] = useState(false);
  const [streamNote, setStreamNote] = useState<StreamEstateSearchNote | null>(null);
  // Mission 111 — le résultat payé tel que reçu, TOUS ses biens : l'écran le trie selon les
  // critères en vigueur, et un critère desserré fait revenir ce qu'il écartait, sans repayer.
  const [streamRaw, setStreamRaw] = useState<PortalSearchResult | null>(null);
  // Mission 111 — un réglage qui demande une nouvelle recherche payante se confirme d'abord.
  const [confirmingPaidChange, setConfirmingPaidChange] = useState<
    { kind: 'save' } | { kind: 'named'; id: string } | null
  >(null);
  // Mission 99 — les réglages : ce qui est enregistré, ce qui est en cours de saisie.
  const [savedSettings, setSavedSettings] = useState<SearchSettings | null>(
    searchSettings?.saved ?? null,
  );
  const [settingsInput, setSettingsInput] = useState<SearchSettingsInput | null>(
    searchSettings ? settingsToInput(searchSettings.saved) : null,
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [advisorDefaults, setAdvisorDefaults] = useState<SearchSettings | null>(
    searchSettings?.advisorDefaults ?? null,
  );
  const [defaultsNote, setDefaultsNote] = useState<string | null>(null);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(
    searchSettings?.savedSearches ?? [],
  );
  const [namedNote, setNamedNote] = useState<string | null>(null);
  // Le prix réglé pour la recherche Stream Estate : c'est lui, pas la fourchette de la fiche, qui
  // dit si un bien Stream Estate est « dans la fourchette » de la liste principale.
  const [streamRange, setStreamRange] = useState<SettingRange | null>(null);
  const settingsDirty =
    savedSettings != null &&
    settingsInput != null &&
    JSON.stringify(settingsInput) !== JSON.stringify(settingsToInput(savedSettings));
  const busy = pending || importing || reading || searchingAll || streamSearching || savingSettings;

  // Les biens de Stream Estate restent à côté des portails quand on relit les onglets.
  const withStreamEstate = (next: PortalSearchResult[]): PortalSearchResult[] => [
    ...next.filter((portal) => portal.portal !== STREAM_ESTATE_SOURCE),
    ...(portalsRef.current ?? portals ?? []).filter(
      (portal) => portal.portal === STREAM_ESTATE_SOURCE,
    ),
  ];

  // §1 (revue) — décision de Laurent, qui prime sur « on classe, on ne filtre pas » :
  // la LISTE PRINCIPALE ne contient QUE des biens dans la fourchette du bien vendeur.
  // Ce qui est au-dessus/en dessous bascule dans le repli — rien n'est masqué, mais la
  // liste que le conseiller regarde reste dans sa fourchette. Sans fourchette saisie,
  // on retombe sur le seuil de ressemblance.
  const rangeFor = (entry: RankedCandidate): { min: number | null; max: number | null } =>
    entry.portal === STREAM_ESTATE_SOURCE && streamRange != null ? streamRange : advisorRange;
  const inRange = (entry: RankedCandidate): boolean => {
    const price = entry.candidate.price;
    if (price == null) {
      return false; // sans prix, on ne peut pas confirmer la fourchette → repli
    }
    const range = rangeFor(entry);
    return (range.min == null || price >= range.min) && (range.max == null || price <= range.max);
  };
  const inMainList = (entry: RankedCandidate): boolean => {
    const range = rangeFor(entry);
    return range.min != null || range.max != null
      ? inRange(entry)
      : entry.score >= SIMILARITY_THRESHOLD;
  };

  // Étape 2 — l'ordre « les plus proches » : les 10 premiers non tranchés sont montrés, le reste
  // attend derrière « Voir les N autres ». Seuls les 5 premiers sont cochés d'office ; on
  // n'importe jamais une annonce que le conseiller n'a pas eue sous les yeux.
  const undecided = ranked.filter((entry) => decided[entry.candidate.url] == null);
  const { shown, others, preselected } = splitVisible(undecided);
  const preselectedUrls = new Set(preselected.map((entry) => entry.candidate.url));

  const defaultChecked = (entry: RankedCandidate): boolean =>
    preselectedUrls.has(entry.candidate.url) &&
    inMainList(entry) &&
    entry.candidate.propertyType != null;
  const isChecked = (entry: RankedCandidate): boolean =>
    selection[entry.candidate.url] ?? defaultChecked(entry);
  const toggleSelect = (entry: RankedCandidate) =>
    setSelection((current) => ({ ...current, [entry.candidate.url]: !isChecked(entry) }));

  // Reclasse (serveur, avec l'apprentissage) après toute mise à jour de la liste des
  // portails. Le classement est la seule vue « du plus au moins ressemblant ».
  // Lot I — `measured` : une étape du clic (Stream Estate, lecture des portails), dont le classement
  // dit d'où viennent les biens proposés ; les autres reclassements n'écrivent rien.
  async function refreshRanking(next: PortalSearchResult[], measured = false) {
    portalsRef.current = next;
    setPortals(next);
    const mixId = measured ? mixRef.current : null;
    const rank = mixId ? await rankAction(next, mixId) : await rankAction(next);
    if (rank.ok) {
      setRanked(rank.ranked);
      setAdmissibility({
        loosening: rank.loosening,
        excludedForMissing: rank.excludedForMissing,
        belowMinimum: rank.belowMinimum,
        target: rank.target,
        minimum: rank.minimum,
        rankedCount: rank.ranked.length,
        newBuildAdded: rank.ranked.filter((entry) => entry.newBuildComplement).length,
        newBuildHeld: rank.newBuildHeld,
        duplicates: rank.duplicatesMerged,
      });
      setLearnedNotes(rank.learnedNotes);
      setSector(rank.sector);
    } else {
      setError(rank.error);
    }
    return rank;
  }

  // Essai Stream Estate — une recherche côté serveur (la clé n'arrive jamais ici), par crans. Ses
  // biens rejoignent les portails dans le MÊME classement. `more` : « Chercher encore » — reprend
  // exactement où la recherche s'est arrêtée au plafond, et ajoute ses biens aux précédents.
  // Mission 99 — enregistrer les réglages sur le dossier. Des réglages qui changent annulent le
  // résultat gardé (M93) et retirent les biens Stream Estate affichés : ils ont été cherchés avec
  // d'autres critères. Renvoie false si l'enregistrement a échoué (rien n'a changé).
  // Mission 108 — « Garder comme mes réglages par défaut » : pour les nouveaux dossiers du
  // conseiller ; ce dossier et les autres ne changent pas.
  async function saveDefaults(): Promise<void> {
    if (!searchSettings || settingsInput == null) {
      return;
    }
    setSettingsError(null);
    setDefaultsNote(null);
    setSavingSettings(true);
    try {
      const result = await searchSettings.saveDefaultsAction(settingsInput);
      if (!result.ok) {
        setSettingsError(result.error);
        return;
      }
      setAdvisorDefaults(result.defaults);
      setDefaultsNote(SEARCH_DEFAULTS_SAVED);
    } finally {
      setSavingSettings(false);
    }
  }

  // Mission 111 — un résultat payé affiché, et le nouveau réglage touche la requête : l'écran
  // prévient avant d'enregistrer (le résultat n'est remplacé qu'après une recherche réussie).
  const needsPaidWarning = (next: SearchSettings | null): boolean =>
    streamNote != null &&
    savedSettings != null &&
    next != null &&
    settingsChangeKind(savedSettings, next) === 'paid';

  async function saveSettings(confirmed = false): Promise<boolean> {
    if (!searchSettings || settingsInput == null) {
      return true;
    }
    const next = readSearchSettingsInput(settingsInput);
    if (!confirmed && next.ok && needsPaidWarning(next.settings)) {
      setConfirmingPaidChange({ kind: 'save' });
      return false;
    }
    setConfirmingPaidChange(null);
    setSettingsError(null);
    setSavingSettings(true);
    try {
      const result = await searchSettings.saveAction(settingsInput);
      if (!result.ok) {
        setSettingsError(result.error);
        return false;
      }
      await settingsSaved(result.settings);
      return true;
    } finally {
      setSavingSettings(false);
    }
  }

  // Mission 111 — après un réglage enregistré : le résultat payé n'est jamais oublié ici (M107).
  // Seuls des critères triés ont changé : les biens déjà reçus sont triés à nouveau, sans appel.
  // Un critère de la requête a changé : le résultat reste affiché, marqué « réglages
  // précédents », jusqu'à la prochaine recherche réussie.
  async function settingsSaved(settings: SearchSettings): Promise<void> {
    const previous = savedSettings;
    setSavedSettings(settings);
    setSettingsInput(settingsToInput(settings));
    if (streamNote == null || previous == null) {
      return;
    }
    const after = afterSettingsChange({
      previous,
      next: settings,
      received: streamRaw?.candidates ?? [],
      note: streamNote,
    });
    if (after.shown != null && streamRaw != null) {
      const others = (portalsRef.current ?? portals ?? []).filter(
        (portal) => portal.portal !== STREAM_ESTATE_SOURCE,
      );
      await refreshRanking([...others, { ...streamRaw, candidates: after.shown }]);
    }
    setStreamNote(after.note);
  }

  function applyNamed(id: string, confirmed = false) {
    const search = savedSearches.find((item) => item.id === id);
    if (
      !confirmed &&
      search != null &&
      savedSettings != null &&
      needsPaidWarning(applySavedSearch(savedSettings, search.settings))
    ) {
      setConfirmingPaidChange({ kind: 'named', id });
      return;
    }
    setConfirmingPaidChange(null);
    if (!searchSettings) return;
    void namedSearch(
      () => searchSettings.applyNamedAction(id),
      'Recherche appliquée et enregistrée sur ce dossier.',
    );
  }

  // Mission 110 — les recherches nommées : enregistrer, rappeler sur ce dossier, retirer.
  async function namedSearch(
    run: () => Promise<SavedSearchesResult | ApplySavedSearchResult>,
    done: string,
  ): Promise<void> {
    setSettingsError(null);
    setNamedNote(null);
    setSavingSettings(true);
    try {
      const result = await run();
      if (!result.ok) {
        setSettingsError(result.error);
        return;
      }
      if ('searches' in result) setSavedSearches(result.searches);
      else await settingsSaved(result.settings);
      setNamedNote(done);
    } finally {
      setSavingSettings(false);
    }
  }

  // Lot H — `withinSearch` : appelé par « Chercher les concurrents », qui a déjà enregistré les
  // réglages et préparé l'écran (ce que l'ouverture des portails a dit reste affiché).
  async function searchViaStreamEstate(more = false, withinSearch = false) {
    if (!streamEstateAction) {
      return;
    }
    // Mission 99 — des réglages saisis mais pas enregistrés le sont d'abord : la recherche lit les
    // réglages en base, jamais ceux de l'écran. Un réglage refusé retient la recherche.
    if (!more && !withinSearch && settingsDirty && !(await saveSettings(true))) {
      return;
    }
    // Mission 111 — reprendre part des biens REÇUS (tous), pas de ceux que l'écran montre.
    const previousPortal = more ? streamRaw : null;
    const previousNote = more ? streamNote : null;
    if (more && (previousNote?.cursor == null || previousPortal == null)) {
      return;
    }
    if (!withinSearch) {
      setError(null);
      setExtensionIssue(null);
    }
    setStreamSearching(true);
    try {
      // Mission 93 — seule l'extension permet d'importer ce que la recherche trouve : sans elle,
      // on ne paie pas. Le ping d'abord ; l'appel facturé ne part que s'il répond.
      const outcome = await runPaidSearch(detect, () =>
        streamEstateAction(
          more && previousNote?.cursor && previousPortal
            ? {
                cursor: previousNote.cursor,
                memory: resumeMemory(previousPortal.candidates, savedSettings?.filters ?? null),
              }
            : null,
          mixRef.current,
        ),
      );
      if (!outcome.ran) {
        setExtensionIssue(missingExtensionIssue());
        return;
      }
      const result = outcome.result;
      // Mission 107 — l'ancien résultat payé n'est remplacé qu'après une recherche RÉUSSIE :
      // budget atteint, service des communes en panne ou refus du fournisseur ne font rien perdre.
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const prep = await prepareAction();
      if (!prep.ok) {
        setError(prep.error);
        return;
      }
      setAdvisorRange({ min: prep.criteria.advisorPriceMin, max: prep.criteria.advisorPriceMax });
      setStreamRange(prep.settings.price);
      const others = (portalsRef.current ?? portals ?? []).filter(
        (portal) => portal.portal !== STREAM_ESTATE_SOURCE,
      );
      const candidates = [...(previousPortal?.candidates ?? []), ...result.portal.candidates];
      const streamPortal: PortalSearchResult = {
        ...result.portal,
        candidates,
        status: candidates.length > 0 ? 'ok' : 'empty',
        message: candidates.length > 0 ? null : result.portal.message,
      };
      // Mission 111 — tous les biens reçus sont gardés ; l'écran montre ceux que les critères en
      // vigueur admettent.
      const sorted = sortReceived(candidates, prep.settings.filters);
      setStreamRaw(streamPortal);
      await refreshRanking([...others, { ...streamPortal, candidates: sorted.candidates }], true);
      const merged = mergeStreamEstateNote(previousNote, {
        billed: result.billed,
        stop: result.stop,
        cursor: result.cursor,
        tiers: result.tiers,
        counts: result.counts,
        newBuild: result.newBuild,
        located: result.located,
        communeName: result.communeName,
        inseeCode: result.inseeCode,
        criteriaUsed: result.criteriaUsed,
        customSettings: result.customSettings,
        arrondissement: result.arrondissement,
      });
      const note: StreamEstateSearchNote = {
        ...merged,
        counts: { ...merged.counts, outsideCriteria: sorted.outsideCriteria },
        resorted: undefined,
        staleSettings: undefined,
      };
      setStreamNote(note);
      // Mission 93 — gardé pour ce dossier, le temps de la séance : actualiser ou revenir en
      // arrière le réaffiche sans repayer.
      // Mission 105 — gardé sur le dossier, côté serveur : il se rouvre sur un autre appareil ou
      // le lendemain, sans nouvel appel.
      // Mission 112 — déjà gardé par le serveur, dans la recherche qui a payé.
    } finally {
      setStreamSearching(false);
    }
  }

  // Mission 93 — à l'ouverture, le dernier résultat gardé pour ce dossier se réaffiche sans
  // nouvel appel — à condition que le bien vendeur et la fourchette n'aient pas changé (empreinte
  // relue en base, gratuitement). Sinon il est jeté.
  // Mission 105 — « Relancer la recherche » repaie : confirmé dans l'écran d'abord.
  const [confirmingRelaunch, setConfirmingRelaunch] = useState(false);
  const recalled = useRef(false);
  useEffect(() => {
    // Mission 107 — même budget atteint (plus de bouton de recherche), le résultat gardé se rouvre.
    if (recalled.current || !keptResultAvailable) {
      return;
    }
    recalled.current = true;
    void (async () => {
      const kept = (await recallStreamEstateResult(projectId)) as {
        portal: PortalSearchResult;
        note: StreamEstateSearchNote;
      } | null;
      if (!kept) {
        return;
      }
      const prep = await prepareAction();
      if (!prep.ok) {
        return;
      }
      setAdvisorRange({ min: prep.criteria.advisorPriceMin, max: prep.criteria.advisorPriceMax });
      setStreamRange(prep.settings.price);
      // Mission 111 — le résultat gardé contient tous les biens reçus : trié selon les critères
      // en vigueur, qui ont pu changer depuis (ils n'entrent pas dans l'empreinte).
      const sorted = sortReceived(kept.portal.candidates, prep.settings.filters);
      setStreamRaw(kept.portal);
      await refreshRanking([{ ...kept.portal, candidates: sorted.candidates }]);
      setStreamNote({
        ...kept.note,
        counts: { ...kept.note.counts, outsideCriteria: sorted.outsideCriteria },
      });
    })();
    // Une seule fois, à l'ouverture de l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mission 69 — les adresses filtrées depuis le bien vendeur, ouvertes par l'extension dans des
  // onglets VISIBLES, à côté d'ACM : c'est le conseiller qui navigue, comme s'il avait réglé les
  // filtres à la main (le robots.txt de SeLoger interdit qu'on lise ces recherches en arrière-plan,
  // M50). Un onglet déjà ouvert sur la même adresse n'est pas dupliqué. Lot H — dit en une ligne ce
  // qu'il n'ouvre pas ; ne retient jamais le reste.
  // Défaut du 07/12 — `before` : les onglets de cette recherche déjà ouverts ; `newTabs` : ceux que
  // l'extension vient d'ouvrir, que la lecture attend (`awaitOpenedTabs`).
  type Opening = {
    opened: boolean;
    notes: string[];
    scope: SearchScope | null;
    before?: number;
    newTabs?: number;
  };
  async function openPortalTabs(): Promise<Opening> {
    const prep = await prepareOpenAction();
    if (!prep.ok) {
      return { opened: false, notes: [prep.error], scope: null };
    }
    const scope: SearchScope = { cities: [prep.city], links: prep.links, skipped: prep.skipped };
    const notes = openingNotes(prep.city, prep.links, prep.skipped);
    if (prep.links.length === 0) {
      return { opened: false, notes, scope };
    }
    const before = await countOurTabs(listSearchTabUrlsViaExtension, (url) =>
      inSearchScope(url, scope),
    );
    const opened = await openSearchTabsViaExtension(prep.links.map((link) => link.url));
    if (!opened.ok) {
      if (opened.reason === 'outdated') {
        setExtensionIssue('outdated');
      }
      notes.push(TABS_NOT_OPENED);
      return { opened: false, notes, scope };
    }
    return { opened: true, notes, scope, before, newTabs: opened.opened };
  }

  // Défaut du 07/12 — rien n'a pu être lu : les biens d'une lecture précédente des portails ne
  // restent pas classés comme s'ils étaient à jour ; ceux de Stream Estate restent.
  async function forgetPortalReads() {
    const current = portalsRef.current ?? portals ?? [];
    if (current.some((portal) => portal.portal !== STREAM_ESTATE_SOURCE)) {
      await refreshRanking(current.filter((portal) => portal.portal === STREAM_ESTATE_SOURCE));
    }
  }

  // Mission 69 — les onglets de recherche, d'un coup. L'extension active chaque onglet le temps
  // qu'il se construise, puis revient à ACM ; un onglet resté sur l'écran d'attente est NOMMÉ,
  // jamais lu comme une page vide. Lot H — seuls les onglets de CETTE recherche sont lus
  // (`inSearchScope`) ; les biens lus rejoignent ceux de Stream Estate dans le même classement.
  async function readPortals(opening: Opening & { scope: SearchScope }): Promise<void> {
    const notes = [...opening.notes];
    setReadSummary([]);
    setReading(true);
    try {
      // Les onglets qu'on vient d'ouvrir ne sont lisibles qu'une fois leur adresse reçue.
      await awaitOpenedTabs({
        before: opening.before ?? 0,
        opened: opening.newTabs ?? 0,
        list: listSearchTabUrlsViaExtension,
        isOurs: (url) => inSearchScope(url, opening.scope),
      });
      const result = await readSearchTabsViaExtension();
      if (!result.ok) {
        if (result.reason === 'outdated') {
          setExtensionIssue('outdated');
        } else if (result.reason === 'none') {
          notes.push(NO_PORTAL_TAB);
        } else {
          notes.push(TABS_NOT_READ);
        }
        await forgetPortalReads();
        return;
      }
      const inScope = result.pages.filter((page) =>
        inSearchScope(page.ok ? page.finalUrl : page.url, opening.scope),
      );
      const pages = inScope.flatMap((page) =>
        page.ok ? [{ html: page.html, url: page.finalUrl }] : [],
      );
      const read = readSearchPages(pages);
      // Lot H — une page sans carte qui écrit une erreur : le portail n'a pas trouvé la recherche.
      const empty = new Set(read.emptyUrls);
      const errorUrls = pages
        .filter((page) => empty.has(page.url) && showsNotFoundPage(page.html))
        .map((page) => page.url);
      notes.push(
        ...readingNotes(inScope, read, {
          opened: opening.scope.links,
          outOfScope: result.pages.length - inScope.length,
          errorUrls,
        }),
      );
      const prep = await prepareAction();
      if (!prep.ok) {
        setError(prep.error);
        return;
      }
      setAdvisorRange({ min: prep.criteria.advisorPriceMin, max: prep.criteria.advisorPriceMax });
      setDecided({});
      setSelection({});
      setImportProgress(null);
      setImportFailures([]);
      const rank = await refreshRanking(withStreamEstate(read.portals), true);
      if (rank.ok) {
        setReadSummary(describeReadCounts(read.counts, rank.ranked));
      }
      await rememberPlacesAction(read.learnInput).catch(() => undefined);
    } finally {
      setPortalNotes(notes);
      setPortalsSearched(true);
      setReading(false);
    }
  }

  // Lot H — « Relire les portails » : rouvre les recherches qui manquent (l'extension ne duplique
  // pas un onglet ouvert), puis relit ; Stream Estate ne repart pas : rien n'est compté.
  async function rereadPortals() {
    setError(null);
    setExtensionIssue(null);
    setPortalNotes([]);
    setReading(true);
    try {
      const ping = await detect();
      if (!ping.available) {
        setExtensionIssue(missingExtensionIssue());
        return;
      }
      const opening = await openPortalTabs();
      if (opening.scope == null) {
        setPortalNotes(opening.notes);
        return;
      }
      await readPortals({ ...opening, scope: opening.scope });
    } finally {
      setReading(false);
    }
  }

  // Lot H (Jean-Guy, 04/12) — « Chercher les concurrents » : Stream Estate ET les portails, en un
  // clic. Les onglets s'ouvrent d'abord (ils se construisent pendant que Stream Estate répond),
  // puis ils sont lus ; tout est classé ensemble, chaque bien une fois. Sans Stream Estate
  // (forfait atteint, dossier d'exemple), les portails seuls ; en démonstration, Stream Estate
  // seul (simulé, M114). Un portail qui ne s'ouvre pas ou ne se lit pas ne retient rien.
  async function searchAll() {
    if (streamEstateAction && settingsDirty && !(await saveSettings(true))) {
      return;
    }
    setError(null);
    setExtensionIssue(null);
    setReadSummary([]);
    setPortalNotes([]);
    setPortalsSearched(false);
    setSearchingAll(true);
    mixRef.current = crypto.randomUUID();
    try {
      const ping = await detect();
      if (!ping.available) {
        setExtensionIssue(missingExtensionIssue());
        return;
      }
      // Une nouvelle recherche remplace les biens lus sur les portails, tout de suite : rien d'une
      // recherche précédente ne reste affiché. Le résultat payé de Stream Estate reste tant qu'une
      // nouvelle recherche Stream Estate n'a pas réussi (M107).
      await refreshRanking(
        (portalsRef.current ?? portals ?? []).filter(
          (portal) => portal.portal === STREAM_ESTATE_SOURCE,
        ),
      );
      const opening = demo ? null : await openPortalTabs();
      if (streamEstateAction) {
        await searchViaStreamEstate(false, true);
      }
      if (opening?.opened && opening.scope) {
        await readPortals({ ...opening, scope: opening.scope });
      } else if (opening) {
        setPortalNotes(opening.notes);
        setPortalsSearched(true);
      }
    } finally {
      setSearchingAll(false);
    }
  }

  // §8 — importe UNE fiche par l'extension : lit la page de l'annonce (robots respecté)
  // puis crée le concurrent. Renvoie l'ISSUE AVEC SA CAUSE, jamais un booléen nu : le
  // catch qui détruit l'information est la leçon de la mission 46 §2.4. La cause réelle
  // est journalisée ET rendue visible sur la fiche en échec. `windowId` réutilise la
  // fenêtre unique du lot ; absent = fenêtre one-off (relance d'une seule fiche).
  // Mission 101 — les biens que le conseiller retient sont ENREGISTRÉS côté serveur avant toute
  // lecture (« retenu, import en attente ») : ils survivent à un rechargement, à une fermeture
  // d'onglet, à une extension absente. Faux : rien n'a pu être enregistré.
  async function registerRetained(candidates: CompetitorCandidate[]): Promise<boolean> {
    try {
      const result = await registerPendingImports(
        projectId,
        candidates.map((candidate) => ({
          url: candidate.url,
          snapshot: candidateSnapshot(candidate),
        })),
      );
      return result.ok;
    } catch {
      return false;
    }
  }

  // L'import d'UNE annonce retenue, de bout en bout (services/import-listing.ts) : trois lectures
  // de la page, sinon le concurrent est créé depuis les données de la recherche, sinon le bien
  // reste en attente. Ne lève jamais ; ne rend jamais « rien ».
  async function importOne(
    candidate: CompetitorCandidate,
    robotsCache: PortalRobotsCache,
    windowId?: number,
  ): Promise<ImportListingOutcome> {
    const outcome = await importListing(
      candidate.url,
      listingImportDeps({
        projectId,
        propertyType: candidate.propertyType,
        fromStreamEstate: candidate.streamEstate != null,
        robotsCache,
        windowId,
        demo,
      }),
    );
    if (outcome.status === 'pending') {
      console.warn(`[import] ${candidate.url} — en attente (${outcome.cause})`);
    } else {
      refreshLocator();
    }
    return outcome;
  }

  // §8 — la validation en lot. Au clic (le geste humain), et pas avant : les cochées
  // sont importées UNE PAR UNE dans une seule fenêtre, une seconde entre deux, avec
  // l'avancement à l'écran ; une fiche qui échoue est NOMMÉE et relançable seule, les
  // autres entrent quand même. Puis on écrit les décisions : seules les importées, comme
  // retenues. Une annonce non cochée (montrée ou derrière « Voir les N autres ») n'est ni
  // retenue ni écartée : elle reste dans la liste, sans trace dans l'apprentissage.
  async function validateBatch() {
    const pending = ranked.filter((entry) => decided[entry.candidate.url] == null);
    const checked = pending.filter((entry) => isChecked(entry));
    if (checked.length === 0) {
      return;
    }
    setError(null);
    setExtensionIssue(null);
    setImportFailures([]);
    setWithdrawnImported(0);
    setDismissedDuplicates([]);

    // Mission 101 — enregistrés d'abord : quoi qu'il arrive ensuite, aucun bien retenu n'est perdu.
    if (!(await registerRetained(checked.map((entry) => entry.candidate)))) {
      setError(RETAINED_NOT_SAVED_MESSAGE);
      return;
    }
    const ping = await detect();
    if (!ping.available) {
      setExtensionIssue(missingExtensionIssue());
      setError(RETAINED_SAVED_WITHOUT_EXTENSION_MESSAGE);
      return;
    }
    // Mission 114 — en démonstration, aucune fenêtre de portail : rien à ouvrir ni à fermer.
    const win: { ok: boolean; windowId?: number } = demo
      ? { ok: true }
      : await openSearchWindowViaExtension();
    if (!win.ok || (!demo && win.windowId == null)) {
      setError('La fenêtre d’import n’a pas pu s’ouvrir. Réessayez.');
      return;
    }

    setImporting(true);
    setImportProgress({ done: 0, failed: 0, total: checked.length });
    const robotsCache: PortalRobotsCache = new Map();
    // Entrés dans le dossier (retenus, ou « Annonce retirée » non retenue) ; retenus seulement ;
    // restés en attente, avec leur cause.
    const entered: RankedCandidate[] = [];
    const retained: RankedCandidate[] = [];
    let withdrawn = 0;
    let failures: { entry: RankedCandidate; reason: string }[] = [];
    try {
      // Chaque fiche est isolée : le lot va au bout, et le compteur dit les fiches traitées.
      const result = await runBatchImport({
        items: checked,
        timeoutMs: BATCH_ITEM_SAFETY_MS,
        importItem: async (entry) => {
          const outcome = await importOne(entry.candidate, robotsCache, win.windowId);
          if (outcome.status === 'pending') {
            return { ok: false, reason: pendingReason(outcome.cause) };
          }
          if (outcome.status === 'already_dismissed') {
            noteDismissedDuplicate(entry.candidate, outcome.comparableId);
            return { ok: true };
          }
          entered.push(entry);
          if (isRetained(outcome)) retained.push(entry);
          else withdrawn += 1;
          return { ok: true };
        },
        onProgress: setImportProgress,
      });
      failures = result.failures.map(({ item, reason }) => ({ entry: item, reason }));
    } catch {
      setError('L’import a été interrompu. Les concurrents retenus restent enregistrés.');
    } finally {
      // Quoi qu'il arrive : la fenêtre se ferme, les décisions des biens RETENUS s'écrivent, et
      // l'écran rend la main. Une annonce retirée entre sans décision : c'est au conseiller.
      if (win.windowId != null) {
        await closeSearchWindowViaExtension(win.windowId).catch(() => undefined);
      }
      const decisions = batchDecisions(retained);
      if (decisions.length > 0) {
        await recordDecisionsAction(decisions).catch(() => undefined);
      }
      setDecided((current) => {
        const next = { ...current };
        for (const entry of entered) {
          next[entry.candidate.url] = 'accepted';
        }
        return next;
      });
      setWithdrawnImported(withdrawn);
      // Les biens en attente restent visibles ici, et sur la page des concurrents.
      setImportFailures(failures);
      setImporting(false);
    }
  }

  // §3 (revue) — « Retenir et importer » d'une carte de portail se fait EN PLACE,
  // comme le refus : un clic, l'import se fait (fenêtre one-off), la décision est
  // écrite, la carte quitte la liste. Aucune navigation, aucun formulaire à revalider.
  async function importFromPortal(candidate: CompetitorCandidate): Promise<string | null> {
    if (!(await registerRetained([candidate]))) {
      return RETAINED_NOT_SAVED_MESSAGE;
    }
    const ping = await detect();
    if (!ping.available) {
      setExtensionIssue(missingExtensionIssue());
      return RETAINED_SAVED_WITHOUT_EXTENSION_MESSAGE;
    }
    const outcome = await importOne(candidate, new Map());
    if (outcome.status === 'pending') {
      return pendingReason(outcome.cause);
    }
    // La carte quitte l'affichage du portail (comme un refus la retire).
    const leave = () =>
      setPortals((current) =>
        (current ?? []).map((portal) => ({
          ...portal,
          candidates: portal.candidates.filter((c) => c.url !== candidate.url),
        })),
      );
    if (outcome.status === 'already_dismissed') {
      noteDismissedDuplicate(candidate, outcome.comparableId);
      leave();
      return null;
    }
    if (!isRetained(outcome)) {
      // Annonce retirée : entrée dans le dossier, non retenue, sans décision.
      setDecided((current) => ({ ...current, [candidate.url]: 'accepted' }));
      setWithdrawnImported((count) => count + 1);
      leave();
      return null;
    }
    await recordDecisionsAction([
      {
        url: candidate.url,
        decision: 'accepted',
        price: candidate.price,
        surfaceArea: candidate.surfaceArea,
        roomsCount: candidate.roomsCount,
        city: candidate.city,
        propertyType: candidate.propertyType,
      },
    ]);
    setDecided((current) => ({ ...current, [candidate.url]: 'accepted' }));
    leave();
    return null;
  }

  // Relance d'UNE fiche en échec, seule (fenêtre one-off). Réussie → retenue.
  async function retryImportOne(entry: RankedCandidate) {
    setError(null);
    setImporting(true);
    try {
      // Sans l'extension, la page ne se lit pas : le concurrent est alors créé depuis la recherche.
      const outcome = await importOne(entry.candidate, new Map());
      if (outcome.status === 'pending') {
        setError(
          `«\u00a0${entry.candidate.title ?? entry.candidate.url}\u00a0»\u00a0: ${pendingReason(outcome.cause)}.`,
        );
        return;
      }
      if (outcome.status === 'already_dismissed') {
        noteDismissedDuplicate(entry.candidate, outcome.comparableId);
      } else if (isRetained(outcome)) {
        await recordDecisionsAction([decisionOf(entry, 'accepted')]);
      } else {
        setWithdrawnImported((count) => count + 1);
      }
      setDecided((current) => ({ ...current, [entry.candidate.url]: 'accepted' }));
      setImportFailures((current) =>
        current.filter((f) => f.entry.candidate.url !== entry.candidate.url),
      );
    } finally {
      setImporting(false);
    }
  }

  // « Oui, c'est un concurrent » / « Non, et voici pourquoi ». C'est cette trace
  // qui rend la recherche suivante meilleure.
  function handleDecision(entry: RankedCandidate, payload: DecisionPayload) {
    setDecided((current) => ({ ...current, [entry.candidate.url]: payload.decision }));
    const formData = new FormData();
    formData.set('listing_url', entry.candidate.url);
    formData.set('decision', payload.decision);
    if (payload.reason) {
      formData.set('reason', payload.reason);
    }
    formData.set('comment', payload.comment);
    if (entry.candidate.price != null) {
      formData.set('price', String(entry.candidate.price));
    }
    if (entry.candidate.surfaceArea != null) {
      formData.set('surface_area', String(entry.candidate.surfaceArea));
    }
    if (entry.candidate.roomsCount != null) {
      formData.set('rooms_count', String(entry.candidate.roomsCount));
    }
    startTransition(async () => {
      const result = await recordDecisionAction(formData);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  const checkedCount = undecided.filter((entry) => isChecked(entry)).length;

  const renderCard = (entry: RankedCandidate, position: number) => (
    <RankedCandidateCard
      key={entry.candidate.url}
      ranked={entry}
      position={position}
      selected={isChecked(entry)}
      onToggleSelect={() => toggleSelect(entry)}
      pending={busy}
      onDecision={(payload) => handleDecision(entry, payload)}
      hideHints={expertMode}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Mission 73 — la recherche Stream Estate est la recherche par défaut : bouton principal,
          en premier. Absent sans clé (décision Stream Estate), les portails restent alors seuls. */}
      {streamEstateAction && searchSettings && savedSettings && settingsInput ? (
        <SearchSettingsBlock
          saved={savedSettings}
          input={settingsInput}
          defaults={searchSettings.defaults}
          dirty={settingsDirty}
          saving={savingSettings}
          disabled={busy}
          error={settingsError}
          onChange={setSettingsInput}
          onSave={() => void saveSettings()}
          paidChangeConfirm={
            confirmingPaidChange ? (
              <div
                role="group"
                aria-label="Nouvelle recherche"
                data-testid="paid-change-confirm"
                className="flex w-full flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 stage:border-amber-300/40 stage:bg-amber-300/10 stage:text-amber-100"
              >
                <p>{PAID_CHANGE_WARNING}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={btnSecondary}
                    onClick={() => setConfirmingPaidChange(null)}
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    className={btnPrimary}
                    disabled={busy}
                    onClick={() => {
                      const pending = confirmingPaidChange;
                      setConfirmingPaidChange(null);
                      if (pending.kind === 'save') void saveSettings(true);
                      else applyNamed(pending.id, true);
                    }}
                  >
                    Enregistrer quand même
                  </button>
                </div>
              </div>
            ) : null
          }
          advisorDefaults={advisorDefaults}
          defaultsNote={defaultsNote}
          onSaveDefaults={() => void saveDefaults()}
          savedSearches={savedSearches}
          namedNote={namedNote}
          onSaveNamed={(name) =>
            settingsInput != null &&
            void namedSearch(
              () => searchSettings.saveNamedAction(name, settingsInput),
              'Recherche enregistrée\u00a0: vous la retrouverez sur vos autres dossiers.',
            )
          }
          onApplyNamed={(id) => applyNamed(id)}
          onDeleteNamed={(id) =>
            void namedSearch(() => searchSettings.deleteNamedAction(id), 'Recherche retirée.')
          }
        />
      ) : null}
      {/* Lot H — un seul bouton : Stream Estate et les portails (sans Stream Estate, les portails
          seuls ; en démonstration, Stream Estate seul). */}
      {streamEstateAction || !demo ? (
        <div className="flex flex-wrap items-center gap-3">
          {/* Mission 105 — relancer compte de nouveau : on le confirme dans l'écran. Lancement,
              mission 5 — sans montant. */}
          {confirmingRelaunch && streamNote ? (
            <div
              role="group"
              aria-label="Relancer la recherche"
              data-testid="relaunch-confirm"
              className="flex w-full flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 stage:border-amber-300/40 stage:bg-amber-300/10 stage:text-amber-100"
            >
              <p>{RELAUNCH_CONFIRM_TEXT}</p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => setConfirmingRelaunch(false)}
                >
                  Annuler
                </button>
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={busy}
                  onClick={() => {
                    setConfirmingRelaunch(false);
                    void searchAll();
                  }}
                >
                  Relancer
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                // Mission 114 — en démonstration, relancer ne coûte rien : pas de confirmation.
                // Lot H — sans Stream Estate, relancer ne lit que les portails : rien à confirmer.
                streamNote && streamEstateAction && !demo
                  ? setConfirmingRelaunch(true)
                  : void searchAll()
              }
              disabled={busy}
              className={btnPrimary}
            >
              {searchingAll || streamSearching
                ? 'Recherche en cours…'
                : streamNote || portalsSearched
                  ? 'Relancer la recherche'
                  : STREAM_ESTATE_SEARCH_BUTTON}
            </button>
          )}
          <p className={hintText}>Critères&nbsp;: {criteriaLabel}</p>
          {demo ? null : (
            <p className={`${hintText} w-full`}>
              {streamEstateAction ? 'Stream Estate, puis vos portails' : 'Vos portails'} (
              {PORTAL_NAMES}), que l’extension ouvre dans des onglets à côté d’ACM.
            </p>
          )}
          {demo || !postalCodeMissing ? null : (
            <p
              role="status"
              className="w-full text-sm font-medium text-amber-700 stage:text-amber-300"
              data-testid="postal-code-missing"
            >
              {POSTAL_CODE_MISSING}{' '}
              <Link href={`/builder/${projectId}/property`} className={`${linkCls} underline`}>
                Ouvrir le bien vendeur
              </Link>
            </p>
          )}
          {budgetNotice ? (
            <p
              role="status"
              className="w-full text-sm font-medium text-amber-700 stage:text-amber-300"
            >
              {budgetNotice}
            </p>
          ) : null}
        </div>
      ) : null}
      {/* Mission 100 — plafond mensuel atteint : plus de bouton, aucun appel ; les portails restent. */}
      {budgetReached ? (
        <div className={`${softPanel} flex flex-col gap-1 p-4`}>
          <p className="font-title text-base font-semibold text-zinc-900 stage:text-white">
            {BUDGET_REACHED_LABEL}
          </p>
          <p className={hintText}>{BUDGET_REACHED_HINT}</p>
        </div>
      ) : null}
      {streamNote
        ? (() => {
            // Mission 71 — la ligne de bilan : combien, à quel cran, et ce que la recherche a coûté
            // (l'API facture chaque annonce renvoyée, retenue ou non). Moins de 10 : pourquoi.
            const summary = describeStreamEstateSearch(ranked, streamNote);
            return (
              <div className={`${card} flex flex-col gap-1 p-3.5`}>
                <span className="font-title text-sm font-semibold text-zinc-800 stage:text-white">
                  {STREAM_ESTATE_LABEL} — {streamNote.communeName}
                </span>
                <p className="text-sm font-medium text-zinc-800 stage:text-white">
                  {summary.headline}
                </p>
                {summary.details.map((line) => (
                  <p key={line} className={hintText}>
                    {line}
                  </p>
                ))}
                {/* Au plafond avant 10 : le conseiller décide de payer 20 annonces de plus. */}
                {canSearchMore(ranked, streamNote) ? (
                  <button
                    type="button"
                    onClick={() => searchViaStreamEstate(true)}
                    disabled={busy}
                    className={`${btnSecondary} mt-1 self-start px-3 py-1.5 text-sm`}
                  >
                    {streamSearching ? 'Recherche Stream Estate…' : MORE_LABEL}
                  </button>
                ) : null}
              </div>
            );
          })()
        : null}
      {/* Lot H — les portails en une carte : le compte commun, ce qui a été lu par portail, une
          ligne par portail qui ne s'est pas ouvert ou pas lu, et la relecture des onglets. */}
      {portalsSearched ? (
        <div className={`${card} flex flex-col gap-1 p-3.5`} data-testid="portals-summary">
          <span className="font-title text-sm font-semibold text-zinc-800 stage:text-white">
            Vos portails
          </span>
          {ranked.length > 0 ? (
            <p
              className="text-sm font-medium text-zinc-800 stage:text-white"
              data-testid="portals-headline"
            >
              {searchHeadline(
                ranked,
                admissibility?.duplicates ?? 0,
                streamEstateAction != null || streamNote != null,
              )}
            </p>
          ) : null}
          {readSummary.map((line) => (
            <p key={line} className={hintText}>
              {line}
            </p>
          ))}
          {portalNotes.map((line) => (
            <p key={line} className="text-sm text-amber-700 stage:text-amber-300">
              {line}
            </p>
          ))}
          <p className={hintText}>
            <button
              type="button"
              onClick={() => void rereadPortals()}
              disabled={busy}
              className={`${linkCls} font-semibold underline`}
            >
              {reading ? 'Lecture en cours…' : 'Relire les portails'}
            </button>{' '}
            · ne compte pas dans le forfait · les onglets restent ouverts, fermez-les quand vous
            voulez
          </p>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className={alertError}>
          {error}
        </p>
      ) : null}
      {extensionIssue ? (
        <ExtensionRequiredNotice reason={extensionIssue} onRetry={retryExtension} />
      ) : null}
      {learnedNotes.length > 0 ? (
        <div className={`${card} flex flex-col gap-1 p-3.5`}>
          <span className="font-title text-sm font-semibold text-zinc-800 stage:text-white">
            Ce que l’outil a retenu de vos choix
          </span>
          {learnedNotes.map((note) => (
            <p key={note} className={hintText}>
              {note}
            </p>
          ))}
        </div>
      ) : null}

      {/* Mission 61 — le desserrage est VISIBLE, et les écartés pour donnée absente sont DITS. */}
      {admissibility
        ? (() => {
            const L = admissibility.loosening;
            const ex = admissibility.excludedForMissing;
            const loosenParts: string[] = [];
            // Mission 68 — la tolérance RÉELLEMENT appliquée : « ±3 m² » quand le plancher
            // l'emporte sur le pourcentage, le pourcentage du cran sinon.
            if (L.surfaceLoosened) loosenParts.push(`${surfaceToleranceLabel(L)} de surface`);
            if (L.roomsLoosened) loosenParts.push('±1 pièce');
            const excludedLines = [
              ex.surface > 0 ? `${ex.surface} sans surface indiquée` : null,
              ex.rooms > 0 ? `${ex.rooms} sans nombre de pièces indiqué` : null,
              ex.price > 0 ? `${ex.price} sans prix indiqué` : null,
            ].filter((line): line is string => line != null);
            if (
              loosenParts.length === 0 &&
              excludedLines.length === 0 &&
              !admissibility.belowMinimum &&
              admissibility.newBuildAdded === 0 &&
              admissibility.newBuildHeld === 0
            )
              return null;
            return (
              <div className="flex flex-col gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                {loosenParts.length > 0 ? (
                  <p>
                    Élargi à {loosenParts.join(' et ')}, faute de candidats dans les bornes serrées
                    (le prix et la commune ne bougent pas).
                  </p>
                ) : null}
                {admissibility.belowMinimum ? (
                  <p>
                    Trop peu de concurrents comparables ({admissibility.rankedCount}), même après le
                    dernier élargissement. On ne complète pas avec des biens hors bornes&nbsp;: une
                    liste courte et juste vaut mieux qu’une liste pleine et fausse.
                  </p>
                ) : null}
                {excludedLines.length > 0 ? (
                  <p>Écartées faute d’une donnée nécessaire&nbsp;: {excludedLines.join(' · ')}.</p>
                ) : null}
                {admissibility.newBuildAdded > 0 ? (
                  <p>
                    {plural(admissibility.newBuildAdded, 'bien neuf ajouté', 'biens neufs ajoutés')}{' '}
                    en fin de liste, faute de 3 concurrents dans l’ancien même après le dernier
                    élargissement.
                  </p>
                ) : null}
                {admissibility.newBuildHeld > 0 ? (
                  <p>
                    {plural(
                      admissibility.newBuildHeld,
                      'bien neuf non proposé',
                      'biens neufs non proposés',
                    )}
                    &nbsp;: le neuf ne vient qu’en complément, quand il reste moins de 3 concurrents
                    dans l’ancien.
                  </p>
                ) : null}
              </div>
            );
          })()
        : null}

      {/* Mission 71 §1 — le bouton d'import groupé est visible dès qu'un candidat est affiché,
          même quand le classement n'en garde aucun (il est alors désactivé). */}
      {showBatchImport(undecided, portals) ? (
        <div className="flex flex-col gap-2">
          {/* §8 — la validation en lot. Le bouton dit ce qu'il fait, avec le compte ;
              un lot qui écrit N fiches ne se déclenche pas derrière un libellé vague.
              L'avancement s'affiche pendant l'import (« 3 sur 8 »). */}
          <button
            type="button"
            onClick={validateBatch}
            disabled={busy || checkedCount === 0}
            className={btnPrimary}
          >
            {importing && importProgress
              ? `Import en cours… ${batchProgressLabel(importProgress)}`
              : `Retenir et importer les ${checkedCount} concurrent${checkedCount > 1 ? 's' : ''} coché${checkedCount > 1 ? 's' : ''}`}
          </button>
          <p className={hintText}>
            Les cochées sont importées dans le dossier&#x202f;; les autres restent dans la liste,
            sans être comptées comme écartées (pour écarter, «&nbsp;Écarter avec un motif&nbsp;»).
            Environ une seconde par fiche — rien n’est enregistré avant ce clic.
          </p>
        </div>
      ) : null}

      {undecided.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className={formSectionTitle}>
            Concurrents proposés, du plus proche au plus éloigné ({undecided.length})
          </h3>
          <p className={hintText}>
            Les portails ne proposent que les annonces de la commune, dans votre fourchette de prix,
            avec le même nombre de pièces et une surface proche. Stream Estate commence par
            l’identique et n’élargit que s’il manque des biens&#x202f;; chaque élargissement est
            écrit sur la carte. L’ordre suit le % de correspondance (secteur, surface, prix, pièces,
            stationnement, extérieur, puis état, étage, ascenseur, année, piscine,
            exposition)&#x202f;; un critère non indiqué sort du calcul.
          </p>
          {sector ? (
            sector.status === 'located' ? (
              <p className={hintText}>Distances mesurées depuis «&nbsp;{sector.label}&nbsp;».</p>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {SECTOR_NEUTRAL_MESSAGES[sector.reason]}
              </p>
            )
          ) : null}
          <DismissedDuplicates projectId={projectId} items={dismissedDuplicates} />
          {withdrawnImported > 0 ? (
            <p role="status" className={hintText}>
              {withdrawnImported} annonce{withdrawnImported > 1 ? 's' : ''} n’
              {withdrawnImported > 1 ? 'étaient' : 'était'} plus en ligne&nbsp;: importée
              {withdrawnImported > 1 ? 's' : ''} avec la mention «&nbsp;{LISTING_WITHDRAWN_LABEL}
              &nbsp;», sans être retenue{withdrawnImported > 1 ? 's' : ''}. À vous de{' '}
              {withdrawnImported > 1 ? 'les' : 'la'} retenir sur la page des concurrents.
            </p>
          ) : null}
          {importFailures.length > 0 ? (
            <div className={`${card} flex flex-col gap-2 p-3.5`}>
              <span className="text-sm font-semibold text-red-700 stage:text-red-300">
                {pendingImportsTitle(importFailures.length)} — {PENDING_IMPORTS_HINT} Ils sont aussi
                listés sur la page des concurrents.
              </span>
              {importFailures.map(({ entry, reason }) => (
                <div
                  key={entry.candidate.url}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 text-zinc-700 stage:text-white/80">
                    {entry.candidate.title ?? entry.candidate.url}
                    {/* La cause réelle, visible sur la fiche en échec (pas seulement
                        dans la console) — mission 46 §2.4. */}
                    <span className="block text-xs text-amber-700 stage:text-amber-300">
                      Cause&nbsp;: {reason}.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => retryImportOne(entry)}
                    disabled={busy}
                    className={`${btnSecondary} px-3 py-1.5 text-xs`}
                  >
                    Relancer cette fiche
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Étape 2 — les 10 plus proches, numérotés dans l'ordre. */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((entry, index) => renderCard(entry, index + 1))}
          </div>

          {/* Le reste, dans le même ordre, derrière un clic : rien n'est supprimé. Seuls les 5
              premiers sont cochés d'office. */}
          {others.length > 0 ? (
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setShowLessRelevant((value) => !value)}
                className={`${btnSecondary} self-start px-3 py-1.5 text-sm`}
              >
                {showLessRelevant
                  ? `Masquer les ${others.length} autre${others.length > 1 ? 's' : ''}`
                  : `Voir les ${others.length} autre${others.length > 1 ? 's' : ''}`}
              </button>
              {showLessRelevant ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {others.map((entry, index) => renderCard(entry, VISIBLE_CANDIDATES + index + 1))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Lot H (Jean-Guy, 04/12) — le conseiller ne voit que les concurrents proposés ; tout ce qui a
          été lu, source par source (biens hors critères compris), reste derrière un pli fermé. */}
      {portals && portals.some((portal) => portal.candidates.length > 0) ? (
        <details className={`${card} p-4`} data-testid="all-read">
          <summary className="cursor-pointer font-title text-sm font-semibold text-zinc-800 stage:text-white">
            Voir tout ce qui a été lu (
            {plural(
              portals.reduce((total, portal) => total + portal.candidates.length, 0),
              'annonce',
              'annonces',
            )}
            )
          </summary>
          <div className="mt-4 flex flex-col gap-4">
            {portals.map((portal) => (
              <PortalBlock
                key={portal.portal}
                portal={portal}
                onImport={importFromPortal}
                pending={busy}
              />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}
