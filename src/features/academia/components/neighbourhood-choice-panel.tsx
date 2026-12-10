'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState, useTransition } from 'react';

import { saveNeighbourhoodChoice } from '@/features/academia/actions/save-neighbourhood-choice';
import {
  useRegisterDecisionDraft,
  type DecisionDraftResult,
} from '@/features/before-meeting/components/decision-draft';
import { MINUTES_PER_SCREEN } from '@/features/before-meeting/services/live-sequence';
import {
  NEIGHBOURHOOD_BLOCK_KEYS,
  type NeighbourhoodBlockKey,
  type NeighbourhoodBlocks,
  type NeighbourhoodBlockStatus,
  type NeighbourhoodSales,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import {
  openingSales,
  proposedSaleKeys,
  saleKey,
  salesByLikeness,
} from '@/features/neighbourhood-link/services/sales-choice';
import { neighbourhoodView } from '@/features/neighbourhood-link/services/neighbourhood-view';
import { btnSecondary, hintText, link } from '@/components/ui/styles';
import { CLIENT_TEXTS } from '@/lib/client-texts';
import { formatEuro, formatEuroPerSquareMeter, formatSquareMeters } from '@/lib/format';

// Mission 159 — « Ce que verra le vendeur : le quartier » : rien n'est montré par défaut, le
// conseiller coche bloc par bloc ; chaque bloc coché devient un écran du Live et une page de l'Étude
// de marché et de la synthèse. Le Live commencé, le choix ne change plus. Jamais la valeur
// indicative, jamais le DPE : la vue « bien-client » ne les porte pas.
// Lot « Quartier » (maquette Q1, validée par Jean-Guy le 10/12) — l'étape 1 de « Votre décision de
// prix » ; les ventes réelles se cochent une par une, les six proposées cochées d'avance ;
// « Enregistrer la décision » enregistre aussi ce choix quand il n'est pas figé.
const NAMES: Record<NeighbourhoodBlockKey, string> = {
  urbanisme: 'Urbanisme',
  risques: 'Risques',
  population: 'Population',
  copropriete: 'Copropriété',
  permis: 'Permis autour',
  ventes: 'Ventes réelles autour du bien',
};
// Les ventes montrées d'abord ; les autres derrière « Voir les N autres ventes ».
const FIRST_SALES = 12;
const NO_SALE = 'Cochez au moins une vente, ou décochez «\u00a0Ventes réelles\u00a0».';

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((key) => b.has(key));
const shortMonth = (month: string) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

export function NeighbourhoodChoicePanel({
  projectId,
  blocks,
  statuses,
  savedKeys,
  savedSales = null,
  subject = { rooms: null, surface: null },
  stale,
  locked,
}: {
  projectId: string;
  blocks: NeighbourhoodBlocks;
  // Mission 161 — ce que la source a dit de chaque bloc : un bloc qui ne se propose pas dit pourquoi.
  statuses?: Record<NeighbourhoodBlockKey, NeighbourhoodBlockStatus>;
  savedKeys: NeighbourhoodBlockKey[];
  // Lot « Quartier » — les ventes du choix enregistré, et le bien pour lequel la vue est calculée
  // (les six proposées : les plus ressemblantes).
  savedSales?: NeighbourhoodSales | null;
  subject?: { rooms: number | null; surface: number | null };
  stale: boolean;
  locked: boolean;
}) {
  const router = useRouter();
  const available = NEIGHBOURHOOD_BLOCK_KEYS.filter(
    (key) => neighbourhoodView(blocks, key, CLIENT_TEXTS.fr, 'fr') != null,
  );
  const unavailable = NEIGHBOURHOOD_BLOCK_KEYS.filter((key) => !available.includes(key));
  const [checked, setChecked] = useState<NeighbourhoodBlockKey[]>(
    savedKeys.filter((key) => available.includes(key)),
  );
  const [saved, setSaved] = useState<NeighbourhoodBlockKey[]>(savedKeys);

  // Lot « Quartier » — les ventes, une par une.
  const sales = useMemo(() => blocks.ventes?.list ?? [], [blocks.ventes]);
  const opening = useMemo(
    () =>
      openingSales({
        list: sales,
        subject,
        saved: stale || !savedKeys.includes('ventes') ? null : (savedSales ?? null),
        locked,
      }),
    // Le choix de départ ne se recalcule pas à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [chosenSales, setChosenSales] = useState<Set<string>>(() => new Set(opening.chosen));
  const [savedSaleKeys, setSavedSaleKeys] = useState<Set<string>>(() => new Set(opening.saved));
  const [legacy, setLegacy] = useState(opening.legacy);

  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const salesOn = checked.includes('ventes');
  const blocksChanged =
    checked.length !== saved.length || checked.some((key) => !saved.includes(key));
  const salesChanged = salesOn && !sameSet(chosenSales, savedSaleKeys);
  const changed = blocksChanged || salesChanged;
  const noSale = salesOn && chosenSales.size === 0;
  const minutes = Math.round(checked.length * MINUTES_PER_SCREEN);

  const toggle = (key: NeighbourhoodBlockKey) => {
    setMessage(null);
    setChecked((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    );
  };

  // Enregistre le choix ; partagé par « Enregistrer le choix du quartier » et par « Enregistrer la
  // décision » (lot « Quartier »).
  const persist = useCallback(async (): Promise<DecisionDraftResult> => {
    // Aucune vente cochée : rien ne part, et « Enregistrer la décision » le dit.
    if (checked.includes('ventes') && chosenSales.size === 0) {
      return { ok: false, error: NO_SALE };
    }
    const result = await saveNeighbourhoodChoice(
      projectId,
      checked,
      checked.includes('ventes') ? [...chosenSales] : undefined,
    ).catch(() => ({
      ok: false as const,
      error: 'Connexion perdue\u00a0: le choix du quartier n’est pas enregistré. Réessayez.',
    }));
    if (!result.ok) {
      setMessage(result.error);
      return { ok: false, error: result.error };
    }
    // Ce que le serveur a gardé : un bloc qu'il a écarté ne reste pas coché.
    const kept = checked.filter((key) => result.keys.includes(key));
    setChecked(kept);
    setSaved(kept);
    setSavedSaleKeys(new Set(chosenSales));
    setLegacy(false);
    setMessage('Choix enregistré : le Live et les documents montreront ces blocs.');
    router.refresh();
    return { ok: true };
  }, [checked, chosenSales, projectId, router]);

  useRegisterDecisionDraft(changed && !locked ? persist : null);

  const save = () =>
    start(async () => {
      await persist();
    });

  return (
    <section className="flex flex-col gap-3" data-testid="neighbourhood-choice">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">1 · Le quartier montré au vendeur</h3>
        <span className="text-xs text-zinc-500 stage:text-white/50">
          Dossier d’adresse d’Academia
        </span>
      </div>
      <p className={hintText}>
        Cochez ce que le vendeur verra. Chaque bloc coché devient un écran du Live et une page de
        l’Étude de marché et de la synthèse. Jamais la valeur indicative, jamais le DPE.
      </p>
      {stale ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 stage:bg-amber-500/10 stage:text-amber-200">
          L’adresse, le type, les pièces ou la surface du bien ont changé depuis votre choix&nbsp;:
          il n’est plus montré au vendeur. Cochez de nouveau, puis enregistrez.
        </p>
      ) : null}
      {locked ? (
        <p className={hintText}>
          Le Live a commencé&nbsp;: le quartier montré au vendeur ne se modifie plus.
        </p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {available.map((key) => {
          const view = neighbourhoodView(blocks, key, CLIENT_TEXTS.fr, 'fr');
          const on = checked.includes(key);
          return (
            <li
              key={key}
              className={`rounded-xl border ${
                on ? 'border-brand/50 bg-brand/5' : 'border-zinc-200 stage:border-white/10'
              }`}
            >
              <label
                className={`flex cursor-pointer items-start gap-3 px-4 py-3 ${
                  locked ? 'cursor-not-allowed opacity-70' : ''
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4"
                  checked={on}
                  disabled={locked || pending}
                  onChange={() => toggle(key)}
                  data-testid={`neighbourhood-choice-${key}`}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{NAMES[key]}</span>
                  <span className="text-sm text-zinc-500 stage:text-white/60">
                    {view?.headline}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand-deep stage:text-brand">
                  {key === 'ventes'
                    ? 'à la fin, avec « Analyse des prix »'
                    : 'après « Votre valeur perçue »'}
                </span>
              </label>
              {key === 'ventes' && on ? (
                <SalesChoice
                  legacy={legacy}
                  sales={sales}
                  subject={subject}
                  chosen={chosenSales}
                  disabled={locked || pending}
                  onChange={(next) => {
                    setMessage(null);
                    setChosenSales(next);
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <p
        className="text-sm font-semibold text-brand-deep stage:text-brand"
        data-testid="neighbourhood-choice-count"
      >
        {checked.length === 0
          ? 'Aucun écran ajouté au Live'
          : `${checked.length} ${checked.length > 1 ? 'écrans ajoutés' : 'écran ajouté'} au Live · environ ${minutes} ${minutes > 1 ? 'minutes' : 'minute'} de plus`}
      </p>
      {unavailable.length > 0 ? (
        <ul className="flex flex-col gap-1" data-testid="neighbourhood-choice-unavailable">
          {unavailable.map((key) => (
            <li
              key={key}
              className="flex items-start gap-3 px-4 text-sm text-zinc-500 stage:text-white/50"
            >
              <span
                className="mt-0.5 inline-block h-4 w-4 shrink-0 rounded border border-zinc-300"
                aria-hidden
              />
              <span>
                <span className="font-semibold">{NAMES[key]}</span> —{' '}
                {key === 'ventes' && blocks.ventes != null && blocks.ventes.listRadius == null
                  ? 'moins de 5 ventes comparables autour du bien : Academia ne donne pas de liste'
                  : statuses?.[key] === 'unchecked'
                    ? 'non vérifié par la source : jamais proposé au vendeur'
                    : statuses?.[key] === 'unread'
                      ? 'la source n’a pas pu être lue pour cette adresse'
                      : 'rien à montrer pour cette adresse'}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className={hintText}>
        Ordre au Live&nbsp;: Introduction → Votre bien → Votre valeur perçue →{' '}
        <b>les blocs du quartier cochés</b> → les concurrents → … → <b>les ventes cochées</b> →
        Analyse des prix → Conclusion.
      </p>
      {noSale ? (
        <p className="text-sm text-amber-800 stage:text-amber-200" role="status">
          {NO_SALE}
        </p>
      ) : null}
      {!locked ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={btnSecondary}
            disabled={pending || !changed || noSale}
            onClick={save}
          >
            {pending ? 'Enregistrement…' : 'Enregistrer le choix du quartier'}
          </button>
          {message ? (
            <span role="status" className="text-sm text-zinc-600 stage:text-white/70">
              {message}
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

// Lot « Quartier » — toutes les ventes reçues, de la plus ressemblante au bien à la moins
// ressemblante, chacune à cocher ; « proposée » : les six qu'ACM coche d'avance. Le prix au m²,
// pour le conseiller seul, aide à choisir : il ne part jamais vers le vendeur.
function SalesChoice({
  legacy,
  sales,
  subject,
  chosen,
  disabled,
  onChange,
}: {
  // Un choix d'avant ce lot : le Live montre (ou a montré) toutes les ventes.
  legacy: boolean;
  sales: NeighbourhoodSales['list'];
  subject: { rooms: number | null; surface: number | null };
  chosen: ReadonlySet<string>;
  disabled: boolean;
  onChange: (next: Set<string>) => void;
}) {
  // Le Live commencé : les ventes cochées d'abord, seules.
  const [onlyChosen, setOnlyChosen] = useState(disabled);
  const [all, setAll] = useState(false);
  const order = useMemo(() => salesByLikeness(sales, subject), [sales, subject]);
  const proposed = useMemo(() => new Set(proposedSaleKeys(sales, subject)), [sales, subject]);
  const rows = order
    .map((index) => sales[index]!)
    .filter((sale) => !onlyChosen || chosen.has(saleKey(sale)));
  const shown = all || onlyChosen ? rows : rows.slice(0, FIRST_SALES);
  const toggle = (key: string) => {
    const next = new Set(chosen);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };
  const chosenCount = sales.filter((sale) => chosen.has(saleKey(sale))).length;

  return (
    <div
      className="flex flex-col gap-2 border-t border-brand/20 px-4 pt-2 pb-3"
      data-testid="sales-choice"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span
          className="font-semibold text-brand-deep stage:text-brand"
          data-testid="sales-choice-count"
        >
          {chosenCount} {chosenCount > 1 ? 'ventes cochées' : 'vente cochée'} sur {sales.length}
        </span>
        <button
          type="button"
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            !onlyChosen ? 'border-brand/40 bg-brand/10 text-brand-deep' : 'border-zinc-300'
          }`}
          aria-pressed={!onlyChosen}
          onClick={() => setOnlyChosen(false)}
        >
          Toutes · {sales.length}
        </button>
        <button
          type="button"
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${
            onlyChosen ? 'border-brand/40 bg-brand/10 text-brand-deep' : 'border-zinc-300'
          }`}
          aria-pressed={onlyChosen}
          onClick={() => setOnlyChosen(true)}
        >
          Cochées · {chosenCount}
        </button>
        {!disabled ? (
          <button
            type="button"
            className={`${link} text-sm`}
            onClick={() => onChange(new Set(proposed))}
            data-testid="sales-choice-proposed"
          >
            Revenir aux ventes proposées
          </button>
        ) : null}
      </div>
      {legacy ? (
        <p
          className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 stage:bg-amber-500/10 stage:text-amber-200"
          data-testid="sales-choice-legacy"
        >
          {disabled
            ? 'Le vendeur a vu toutes les ventes\u00a0: votre choix d’alors ne les cochait pas une par une.'
            : 'Votre choix enregistré montre encore toutes les ventes au vendeur. Les ventes proposées sont cochées\u00a0: enregistrez pour ne montrer que les ventes cochées.'}
        </p>
      ) : null}
      <p className="text-xs text-zinc-500 stage:text-white/50">
        Rangées de la plus ressemblante à votre bien à la moins ressemblante (pièces, puis surface,
        puis la plus récente). «&nbsp;Proposée&nbsp;»&nbsp;: les plus ressemblantes, qu’ACM coche
        d’avance. Le prix au m² est pour vous seul&nbsp;: le vendeur ne le voit jamais.
      </p>
      <ul className="flex flex-col gap-1.5">
        {shown.map((sale) => {
          const key = saleKey(sale);
          const on = chosen.has(key);
          return (
            <li key={key}>
              <label
                className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-start gap-x-3 gap-y-0.5 rounded-lg px-2 py-1.5 text-sm sm:grid-cols-[auto_5rem_minmax(0,1fr)_minmax(0,1fr)_auto_auto] ${
                  on ? 'bg-brand/10' : ''
                } ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}
                data-testid="sales-choice-row"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4"
                  checked={on}
                  disabled={disabled}
                  onChange={() => toggle(key)}
                />
                <span className="font-semibold sm:font-normal">
                  <span className="sm:hidden">{formatEuro(sale.price)} · </span>
                  {shortMonth(sale.month)}
                </span>
                <span className="col-start-2 text-zinc-700 sm:col-start-auto stage:text-white/80">
                  {sale.street ?? <span className="text-zinc-500">rue non écrite</span>}
                  {sale.distance != null ? (
                    <span className="block text-xs text-zinc-500">à {sale.distance} m</span>
                  ) : null}
                </span>
                <span className="col-start-2 sm:col-start-auto">
                  {[
                    sale.rooms != null
                      ? `${sale.rooms} ${sale.rooms > 1 ? 'pièces' : 'pièce'}`
                      : null,
                    sale.surface != null ? formatSquareMeters(sale.surface) : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  {proposed.has(key) ? (
                    <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-brand-deep stage:text-brand">
                      proposée
                    </span>
                  ) : null}
                </span>
                <span className="hidden text-right whitespace-nowrap sm:block">
                  {formatEuro(sale.price)}
                </span>
                <span className="hidden text-right text-xs whitespace-nowrap text-zinc-500 sm:block">
                  {sale.surface
                    ? formatEuroPerSquareMeter(Math.round(sale.price / sale.surface))
                    : ''}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {!all && !onlyChosen && rows.length > FIRST_SALES ? (
        <button type="button" className={`${link} self-start text-sm`} onClick={() => setAll(true)}>
          Voir les {rows.length - FIRST_SALES} autres ventes
        </button>
      ) : null}
    </div>
  );
}
