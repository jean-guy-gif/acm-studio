import { studyPrintPages } from '@/features/market-study/services/study-print';
import { normalizePropertyType } from '@/features/competitor-search/utils/normalize-property-type';
import type { ComparisonCriterion } from '@/features/live-seller/constants';
import { daysLabel } from '@/features/market-update/services/meeting-days';
import type {
  MarketStudyCompetitor,
  MarketStudyRanking,
  MarketStudyStory,
  StudyCard,
  StudyChapter,
  StudyQuartierPage,
  StudyQuartierRow,
} from '@/features/market-study/types';
import type { NeighbourhoodDocumentContent } from '@/features/neighbourhood-link/components/neighbourhood-document';
import {
  shortLinkAddress,
  type NeighbourhoodDocumentLink,
} from '@/features/neighbourhood-link/services/neighbourhood-link';
import {
  isShowableBlock,
  PLANNING_CATEGORIES,
  SALES_COUNTED_SINCE,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import { neighbourhoodView } from '@/features/neighbourhood-link/services/neighbourhood-view';
import type { SellerSynthesis } from '@/features/seller-synthesis/types';
import { isPropertyType } from '@/features/subject-property/services/property-type-choice';
import { clientTexts, type TextLanguage } from '@/lib/client-texts';
import type { StudyCivility, StudyKind } from '@/lib/client-texts/study-types';
import {
  formatDay,
  formatEuro,
  formatEuroPerSquareMeter,
  formatMeters,
  formatMonth,
  formatNumber,
  formatSquareMeters,
} from '@/lib/format';
import { closestSales, PROPOSED_SALES } from '@/features/neighbourhood-link/services/sales-choice';

// Mission 163 A — l'Étude de marché en fil conducteur (maquette M163-fil-conducteur, validée par
// Jean-Guy le 20/11). Pur : les pages, leurs titres-conclusions et « L'avis de … » sont composés ici,
// une fois, depuis les chiffres du dossier, avec les phrases écrites de `client-texts` ; jamais par
// une IA, jamais une valeur du bien. Un chapitre sans données disparaît du résumé et de la
// numérotation (remplace M162, « le titre reste »).

export type StudySubject = {
  propertyType: string | null;
  city: string | null;
  district: string | null;
  surface: number | null;
  rooms: number | null;
  landArea: number | null;
};

export type StudyStoryInput = {
  language: TextLanguage;
  madeAt: string;
  sellerName: string;
  subject: StudySubject | null;
  competitors: MarketStudyCompetitor[];
  ranking: MarketStudyRanking;
  agency: SellerSynthesis['agency'];
  quartier: NeighbourhoodDocumentContent | null;
  // Le lien « Vivre ici » du bien, montré sur la page du quartier.
  neighbourhood?: NeighbourhoodDocumentLink | null;
  // La police de la charte de l'agence (`printFontOf`) : elle décide des lignes de chaque texte
  // imprimé, donc des pages.
  brandFont?: string | null;
};

// Sans les ventes cochées une par une (M163 B) : les six plus proches du bien.
export const STUDY_SALES_KEPT = PROPOSED_SALES;

// ─── La mise en page A4 : des hauteurs en millimètres, pour savoir sur quelle page tombe chaque
// chapitre (le résumé les cite). Page de 297 mm, marges 10 et 16 mm : 271 mm utiles.
const PAGE_MM = 271;
const BAND_MM = 56;
const AVIS_MM = 42;
const CARD_BASE_MM = 46;
const CARD_LINE_MM = 5.5;
const CARD_MIN_MM = 62;
const CARD_GAP_MM = 4;
const CARDS_PER_PAGE = 3;
// Le classement : ce qui tient sur la page du bandeau, puis par page de suite.
// Le classement se coupe à ces nombres de lignes, page par page : le résumé cite ses vraies pages.
const RANKING_ROWS_FIRST = 9;
const RANKING_ROWS_NEXT = 18;
// Lot « Quartier » — les permis listés sur leur page, les plus proches d'abord ; les autres comptés.
const QUARTIER_PERMITS_SHOWN = 10;

const positive = (value: number | null | undefined): number | null =>
  value != null && Number.isFinite(value) && value > 0 ? value : null;

export function studyKind(propertyType: string | null): StudyKind {
  const type = normalizePropertyType(propertyType);
  return type === 'house' ? 'maison' : type === 'apartment' ? 'appartement' : 'bien';
}

// La formule de politesse se lit dans le nom du dossier (décision de Jean-Guy, 20/11) : « Mme »,
// « M. », « M. et Mme »… ; un nom qui ne dit pas la civilité n'en a pas.
export function studyCivility(name: string): StudyCivility | null {
  const n = name.trim().toLowerCase();
  const her = '(mme|madame|mrs\\.?|ms\\.?|mlle|mademoiselle)';
  const him = '(m\\.|mr\\.?|monsieur)';
  // « M. et Mme Lopez », mais aussi « M. Martin et Mme Durand ».
  const both = new RegExp(
    `^(${him}(\\s.*)?\\s(et|and|&)\\s+${her}|${her}(\\s.*)?\\s(et|and|&)\\s+${him})(\\s|$)`,
  );
  if (both.test(n)) return 'both';
  if (new RegExp(`^${her}(\\s|$)`).test(n)) return 'madame';
  if (new RegExp(`^${him}(\\s|$)`).test(n)) return 'monsieur';
  return null;
}

const initialsOf = (name: string | null): string =>
  (name ?? '')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

// La hauteur estimée d'une fiche de concurrent, selon ses lignes.
export function cardHeight(card: StudyCard): number {
  const lines = Math.max(card.diffs.length, 1) + (card.equivalentOn ? 1.4 : 0);
  return Math.max(CARD_MIN_MM, CARD_BASE_MM + lines * CARD_LINE_MM) + CARD_GAP_MM;
}

// Trois fiches par page au plus, jamais coupées ; l'avis et la source suivent la dernière, sur la
// même page quand ils y tiennent, sinon la dernière fiche passe sur une page avec eux.
export function packCards(cards: StudyCard[]): StudyCard[][] {
  const pages: StudyCard[][] = [];
  const room = (index: number) => (index === 0 ? PAGE_MM - BAND_MM : PAGE_MM);
  let page: StudyCard[] = [];
  let used = 0;
  for (const card of cards) {
    const height = cardHeight(card);
    if (page.length > 0 && (page.length >= CARDS_PER_PAGE || used + height > room(pages.length))) {
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(card);
    used += height;
  }
  if (page.length > 0) {
    if (used + AVIS_MM > room(pages.length) && page.length > 1) {
      const last = page.pop()!;
      pages.push(page);
      page = [last];
    }
    pages.push(page);
  }
  return pages;
}

export function rankingPages(rows: number): number {
  return rows <= RANKING_ROWS_FIRST
    ? 1
    : 1 + Math.ceil((rows - RANKING_ROWS_FIRST) / RANKING_ROWS_NEXT);
}

// Les lignes du classement, découpées page par page (le document coupe exactement là).
export function rankingChunks<T>(rows: T[]): T[][] {
  const chunks: T[][] = [rows.slice(0, RANKING_ROWS_FIRST)];
  for (let i = RANKING_ROWS_FIRST; i < rows.length; i += RANKING_ROWS_NEXT)
    chunks.push(rows.slice(i, i + RANKING_ROWS_NEXT));
  return chunks;
}

// Les six ventes les plus proches du bien : la règle est partagée avec le choix du conseiller
// (lot « Quartier », `sales-choice`).
export { closestSales };

export function buildStudyStory(input: StudyStoryInput): MarketStudyStory {
  const { language, agency, ranking } = input;
  const texts = clientTexts(language);
  const s = texts.documents.marketStudy.story;
  const r = texts.documents.marketUpdate.ranking;
  const q = texts.quartier;
  const kind = studyKind(input.subject?.propertyType ?? null);
  const euro = (value: number) => formatEuro(value, { language });
  const meters = (value: number) => formatMeters(value, { language });
  const day = formatDay(input.madeAt, language);
  const commune = input.subject?.city?.trim() || null;
  const advisorName = agency.advisorName?.trim() || null;
  const avisBy = s.avisBy(advisorName);

  // ─── 01 · Les biens en vente ───────────────────────────────────────────────────────────────────
  const shown = input.competitors.length;
  const inSale = input.competitors.filter((item) => item.goneAt == null);
  const salePrices = inSale.map((item) => item.price).filter((price) => price > 0);
  const priceRange =
    salePrices.length > 0
      ? { from: euro(Math.min(...salePrices)), to: euro(Math.max(...salePrices)) }
      : null;
  const advantages = new Set<ComparisonCriterion>();
  const weaknesses = new Map<ComparisonCriterion, string>();
  let advantaged = 0;
  let weaker = 0;
  const cards: StudyCard[] = input.competitors.map((item) => {
    const differing = item.features.filter((feature) => feature.status !== 'same');
    const equal = item.features.filter((feature) => feature.status === 'same');
    // Les phrases ne comptent que les biens encore en vente : une annonce retirée a sa fiche, mais
    // elle n'est plus un bien que les acheteurs compareront (comme au classement).
    const listed = item.goneAt == null;
    if (listed && differing.some((feature) => feature.status === 'competitor_advantage'))
      advantaged += 1;
    if (listed && differing.some((feature) => feature.status === 'competitor_weakness'))
      weaker += 1;
    for (const feature of listed ? differing : []) {
      if (!feature.criterion) continue;
      if (feature.status === 'competitor_advantage') advantages.add(feature.criterion);
      else if (feature.sellerValue && !weaknesses.has(feature.criterion))
        weaknesses.set(feature.criterion, feature.sellerValue);
    }
    const bare = (criterion: ComparisonCriterion | undefined, label: string) =>
      criterion ? s.competitors.criterionBare[criterion] : label.toLowerCase();
    return {
      id: item.id,
      kicker: texts.live.competitorReview.competitor(item.position),
      label: item.label,
      photoUrl: item.photoUrls[0] ?? null,
      price: euro(item.price),
      perSquareMeter: item.pricePerSquareMeter
        ? formatEuroPerSquareMeter(item.pricePerSquareMeter, { language })
        : null,
      since: item.goneAt
        ? {
            label: texts.documents.marketStudy.listing,
            value: texts.documents.marketStudy.removedOn(
              formatDay(item.goneAt, language, 'numeric'),
            ),
          }
        : item.daysOnMarket
          ? { label: texts.documents.common.since, value: daysLabel(item.daysOnMarket, language) }
          : null,
      drop: item.priceDrop
        ? { label: texts.live.analysis.dropped, value: euro(item.priceDrop.amount) }
        : null,
      diffs: differing.map((feature) => ({
        label: feature.label,
        value: feature.sellerValue
          ? `${feature.value} ${s.competitors.youValue(feature.sellerValue)}`
          : feature.value,
        status: feature.status as 'competitor_advantage' | 'competitor_weakness',
      })),
      equivalentOn:
        differing.length > 0 && equal.length > 0
          ? s.competitors.equivalentOn(
              equal.map((feature) => bare(feature.criterion, feature.label)).join(', '),
            )
          : null,
      equivalentAll:
        differing.length === 0 && equal.length > 0 ? s.competitors.equivalentAll(kind) : null,
    };
  });
  const criterionNames = (criteria: ComparisonCriterion[]) =>
    criteria.map((criterion) => s.competitors.criterion[criterion]);
  const against =
    advantages.size > 0 ? (advantaged > 1 ? s.or : s.and)(criterionNames([...advantages])) : null;
  const strongCriteria = [...weaknesses.keys()];
  const strong =
    strongCriteria.length > 0 ? (weaker > 1 ? s.or : s.and)(criterionNames(strongCriteria)) : null;
  // Un atout du bien : au moins un bien en vente est moins bon, et aucun n'est meilleur.
  const ownStrengths = strongCriteria.filter((criterion) => !advantages.has(criterion));
  const strengths =
    ownStrengths.length > 0
      ? s.and(
          ownStrengths
            .slice(0, 3)
            .map((criterion) => s.competitors.strength[criterion](weaknesses.get(criterion)!)),
        )
      : null;
  const onlySurface = advantages.size === 1 && advantages.has('surface');

  // ─── 02 · Les ventes réelles ──────────────────────────────────────────────────────────────────
  const blocks = input.quartier?.blocks ?? null;
  const checked = (key: Parameters<typeof isShowableBlock>[1]) =>
    blocks != null && input.quartier!.keys.includes(key) && isShowableBlock(blocks, key);
  const salesBlock = checked('ventes') && blocks!.ventes!.list.length > 0 ? blocks!.ventes! : null;

  // ─── 04 · Le quartier ─────────────────────────────────────────────────────────────────────────
  const view = <K extends 'urbanisme' | 'permis' | 'risques' | 'population' | 'copropriete'>(
    key: K,
  ) => (checked(key) ? neighbourhoodView(blocks!, key, texts, language) : null);
  const planningView = view('urbanisme');
  const permitsView = view('permis');
  const risksView = view('risques');
  const populationView = view('population');
  const condominiumView = view('copropriete');
  const hasQuartier =
    planningView != null ||
    permitsView != null ||
    risksView != null ||
    populationView != null ||
    condominiumView != null;

  // ─── Les chapitres présents, leurs numéros et leurs pages ─────────────────────────────────────
  const competitorPages = shown > 0 ? packCards(cards) : [];
  const hasRanking = ranking.subject != null && ranking.rows.some((row) => !row.subject);
  const chapters: StudyChapter[] = [
    shown > 0 ? 'competitors' : null,
    salesBlock ? 'sales' : null,
    hasRanking ? 'ranking' : null,
    hasQuartier ? 'quartier' : null,
  ].filter((chapter): chapter is StudyChapter => chapter != null);
  const numberOf = (chapter: StudyChapter) =>
    String(chapters.indexOf(chapter) + 1).padStart(2, '0');

  // ─── Les sources, citées à la dernière page ───────────────────────────────────────────────────
  const names = (keys: ('urbanisme' | 'permis' | 'risques' | 'population' | 'copropriete')[]) =>
    keys
      .filter((key) =>
        key === 'urbanisme'
          ? planningView
          : key === 'permis'
            ? permitsView
            : key === 'risques'
              ? risksView
              : key === 'population'
                ? populationView
                : condominiumView,
      )
      .map((key) => q.sources[key]);
  const sources = [
    shown > 0 ? { label: s.next.sourceRows.competitors, value: s.next.competitorsSource } : null,
    salesBlock ? { label: s.next.sourceRows.sales, value: q.sources.ventes } : null,
    // Correctifs 163 — le libellé suit les blocs réellement montrés : « Habitants » sans risques.
    planningView || permitsView
      ? {
          label:
            planningView && permitsView
              ? s.next.sourceRows.planning
              : planningView
                ? s.next.sourceRows.planningOnly
                : s.next.sourceRows.permitsOnly,
          value: names(['urbanisme', 'permis']).join(' · '),
        }
      : null,
    risksView || populationView
      ? {
          label:
            risksView && populationView
              ? s.next.sourceRows.risks
              : risksView
                ? s.next.sourceRows.risksOnly
                : s.next.sourceRows.peopleOnly,
          value: names(['risques', 'population']).join(' · '),
        }
      : null,
    condominiumView ? { label: s.next.sourceRows.condominium, value: q.sources.copropriete } : null,
  ].filter((row): row is { label: string; value: string } => row != null);

  // ─── Les chapitres ────────────────────────────────────────────────────────────────────────────
  const competitors: MarketStudyStory['competitors'] =
    shown > 0
      ? {
          band: {
            number: numberOf('competitors'),
            title: s.competitors.title(inSale.length, kind),
            lead: s.competitors.lead(inSale.length, kind, priceRange),
          },
          faceTo: s.competitors.faceTo(kind),
          pages: competitorPages,
          avis:
            inSale.length > 0
              ? s.competitors.avis(inSale.length, kind, advantaged, against, onlySurface, strengths)
              : null,
          source: s.competitors.source(day),
        }
      : null;

  let sales: MarketStudyStory['sales'] = null;
  let salesItem: { title: string; sub: string } | null = null;
  if (salesBlock) {
    const list = salesBlock.list;
    const since = salesBlock.since ?? SALES_COUNTED_SINCE;
    // Lot « Quartier » (Jean-Guy, 10/12) — un choix vente par vente : la liste ne porte que les
    // ventes cochées, toutes montrées ; le titre compte toutes les ventes reçues. Un choix d'avant
    // ce lot garde la règle des six plus proches.
    const chosen = salesBlock.chosen;
    const count = salesBlock.received ?? list.length;
    const keptIndexes = chosen
      ? list.map((_, index) => index)
      : closestSales(list, {
          rooms: positive(input.subject?.rooms),
          surface: positive(input.subject?.surface),
        });
    const kept = keptIndexes
      .map((index) => ({ index, sale: list[index]! }))
      .sort((a, b) => b.sale.month.localeCompare(a.sale.month) || a.index - b.index);
    const prices = list.map((sale) => sale.price);
    const surfaceRange =
      salesBlock.surfaceMin != null && salesBlock.surfaceMax != null
        ? {
            from: formatNumber(salesBlock.surfaceMin, { language }),
            to: formatSquareMeters(salesBlock.surfaceMax, { language }),
          }
        : null;
    const keptSurfaces = kept
      .map((entry) => entry.sale.surface)
      .filter((value): value is number => value != null);
    const keptRooms = kept
      .map((entry) => entry.sale.rooms)
      .filter((value): value is number => value != null);
    const radius = salesBlock.listRadius != null ? meters(salesBlock.listRadius) : null;
    // Ce qui rapproche les ventes retenues du bien : le nombre de pièces, puis la surface (l'ordre de
    // `closestSales`) ; sans l'un ni l'autre pour le bien, ce sont les plus récentes.
    const keptFacts = [
      s.sales.rooms(keptRooms),
      keptSurfaces.length > 0
        ? s.sales.surface({
            from: formatNumber(Math.min(...keptSurfaces), { language }),
            to: formatSquareMeters(Math.max(...keptSurfaces), { language }),
          })
        : null,
    ].filter((fact): fact is string => fact != null);
    const ownRooms = positive(input.subject?.rooms) != null;
    const ownSurface = positive(input.subject?.surface) != null;
    const likeness =
      ownRooms || ownSurface
        ? {
            rooms: ownRooms,
            surface: ownSurface,
            facts: keptFacts.length > 0 ? keptFacts.join(', ') : null,
          }
        : null;
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    // Le grand titre dit toutes les ventes reçues : leurs prix extrêmes, même non cochées.
    const bandLow = chosen && salesBlock.receivedPrices ? salesBlock.receivedPrices.low : low;
    const bandHigh = chosen && salesBlock.receivedPrices ? salesBlock.receivedPrices.high : high;
    const tableNote = chosen
      ? kept.length < count
        ? s.sales.chosenNote(kept.length, count)
        : null
      : likeness && kept.length < list.length
        ? s.sales.tableNote(likeness)
        : null;
    sales = {
      band: {
        number: numberOf('sales'),
        title: s.sales.title(count, kind),
        lead: s.sales.lead(count, since, radius, surfaceRange, {
          from: euro(bandLow),
          to: euro(bandHigh),
        }),
        // Lot « Quartier » (planche Q2) — les grands chiffres : les ventes reçues, le rayon, l'année.
        kpis: [
          { value: String(count), label: s.sales.kpiCount(count, kind, surfaceRange) },
          ...(radius ? [{ value: radius, label: s.quartier.around }] : []),
          { value: String(since), label: s.sales.kpiSince },
        ],
      },
      tableTitle: chosen
        ? s.sales.chosenTitle(kept.length, kind)
        : s.sales.tableTitle(list.length, kept.length, kind, likeness != null),
      tableNote,
      columns: s.sales.columnsSold,
      rows: kept.map((entry) => ({
        month: formatMonth(entry.sale.month, language),
        street: entry.sale.street,
        // Les ventes sont situées à 50 m près (M159) : « à environ 100 m ».
        distance: entry.sale.distance != null ? q.sales.about(meters(entry.sale.distance)) : null,
        sold: s.sales.sold(
          entry.sale.type ?? kind,
          entry.sale.surface != null ? formatSquareMeters(entry.sale.surface, { language }) : null,
          entry.sale.rooms,
        ),
        price: euro(entry.sale.price),
      })),
      note: [tableNote, ...s.sales.read].filter(Boolean).join(' '),
      avis: s.sales.avis(
        kept.length,
        kind,
        s.sales.rooms(keptRooms),
        keptSurfaces.length > 0
          ? s.sales.surface({
              from: formatNumber(Math.min(...keptSurfaces), { language }),
              to: formatSquareMeters(Math.max(...keptSurfaces), { language }),
            })
          : null,
      ),
      // M159 — la date du choix : un document envoyé ne change plus.
      source: [
        q.source(q.sources.ventes, salesBlock.date ? formatDay(salesBlock.date, language) : null),
        `${s.sales.privacy} ${q.frozen(formatDay(input.quartier!.takenAt, language))}`,
      ].join('. '),
    };
    salesItem = {
      title: s.sales.item(count, kind, surfaceRange, since),
      sub: chosen
        ? s.sales.chosenSub(count, kept.length)
        : s.sales.itemSub(list.length, kept.length, kind, likeness),
    };
  }

  const subject = ranking.subject;
  const cheaper = subject ? subject.rank - 1 : 0;
  const rankingChapter: MarketStudyStory['ranking'] =
    hasRanking && subject
      ? {
          band: {
            number: numberOf('ranking'),
            title: s.ranking.title(euro(subject.price), cheaper, kind),
            lead: s.ranking.lead(subject.total - 1, kind),
          },
          verdictNote: s.ranking.verdictNote,
          avis: s.ranking.avis(cheaper, kind, strengths),
          source: s.ranking.source(day, subject.proposed, kind),
        }
      : null;

  let quartier: MarketStudyStory['quartier'] = null;
  let quartierItem: { title: string; sub: string } | null = null;
  if (hasQuartier) {
    const planning = blocks!.urbanisme;
    const permits = blocks!.permis;
    const risks = blocks!.risques;
    const parcelCount = planning
      ? PLANNING_CATEGORIES.reduce((sum, category) => sum + planning.parcel.counts[category], 0)
      : 0;
    const levelCount = (level: { counts: Record<(typeof PLANNING_CATEGORIES)[number], number> }) =>
      PLANNING_CATEGORIES.reduce((sum, category) => sum + level.counts[category], 0);
    const radius = permits?.radius != null ? meters(permits.radius) : meters(300);
    const permitsCount = permits?.build.length ?? 0;
    // Lot « Quartier », corrections (Jean-Guy, 10/12) — un bloc garde sa page entière seulement
    // quand il a quelque chose à montrer : un permis au moins, un élément d'urbanisme relevé au moins
    // (sur la parcelle ou autour). Sinon il rejoint la page « en bref », une ligne.
    const planningTotal = planning
      ? levelCount(planning.parcel) + levelCount(planning.within40) + levelCount(planning.within300)
      : 0;
    const permitsFull = permitsView != null && permitsCount > 0;
    const planningFull = planningView != null && planningTotal > 0;
    const permitsPhrase = permitsView ? s.quartier.permits(permitsCount, radius) : null;
    const planningPhrase = planningView
      ? parcelCount === 0
        ? s.quartier.parcelNothing
        : s.quartier.parcelCount(parcelCount)
      : null;
    // Le titre du chapitre au résumé suit l'ordre des pages : les permis, les risques, l'urbanisme,
    // puis la page « en bref ». Le résumé renvoie à la première page du chapitre : son titre dit ce
    // qu'elle montre (corrections du 10/12).
    const conclusion =
      (permitsFull ? permitsPhrase : null) ??
      (risksView ? s.quartier.risks : null) ??
      (planningFull ? planningPhrase : null) ??
      permitsPhrase ??
      planningPhrase ??
      s.quartier.figures;
    const dwellings = permits?.build
      .map((permit) => permit.dwellings)
      .filter((value): value is number => value != null);
    const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
    const bare = (text: string) => text.replace(/\.$/, '');
    const frozen = q.frozen(formatDay(input.quartier!.takenAt, language));
    const sourceOf = (...parts: (string | null | undefined)[]) =>
      [...parts, frozen]
        .filter((part): part is string => Boolean(part))
        .map((part) => part.replace(/\.$/, ''))
        .join('. ') + '.';
    const pages: StudyQuartierPage[] = [];
    // Lot « Quartier » (planches Q2, Q3) — une page entière par bloc qui a quelque chose à montrer,
    // dans l'ordre : les permis, les risques, l'urbanisme ; puis la page « en bref ». Chaque fait dit
    // son échelle (M159).
    if (permitsFull && permitsView.kind === 'rings' && permits) {
      const sorted = [...permits.build].sort(
        (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity),
      );
      const shownPermits = sorted.slice(0, QUARTIER_PERMITS_SHOWN);
      pages.push({
        block: 'permis',
        band: {
          number: null,
          title: capital(permitsPhrase!),
          lead: s.quartier.permitsLead(permitsCount),
          kpis: [
            { value: String(permitsCount), label: s.quartier.permitsKpi(permitsCount) },
            { value: radius, label: s.quartier.around },
            ...(permits.since != null
              ? [{ value: String(permits.since), label: s.quartier.permitsSince }]
              : []),
          ],
        },
        heading: null,
        rows: [
          ...shownPermits.map((permit) => ({
            title: permit.street ?? '',
            gauge: null,
            text: q.permits.line({
              dwellings: permit.dwellings,
              surface:
                permit.surface != null ? formatSquareMeters(permit.surface, { language }) : null,
              state: permit.state,
              month: permit.authorizedOn
                ? formatMonth(permit.authorizedOn.slice(0, 7), language)
                : null,
              distance: permit.distance != null ? meters(permit.distance) : null,
            }),
            scale: null,
          })),
          ...(sorted.length > shownPermits.length
            ? [
                {
                  title: '',
                  gauge: null,
                  text: s.quartier.permitsMore(sorted.length - shownPermits.length),
                  scale: null,
                },
              ]
            : []),
        ],
        talk: false,
        avis: s.quartier.avisPermits(
          permitsCount,
          // « en tout » seulement quand chaque permis dit son nombre de logements.
          dwellings && dwellings.length > 0 && dwellings.length === permitsCount
            ? dwellings.reduce((a, b) => a + b, 0)
            : null,
          radius,
        ),
        source: sourceOf(permitsView.source),
      });
    }
    if (risksView && risksView.kind === 'risks' && risks) {
      const rows: StudyQuartierRow[] = [];
      if (risksView.flood)
        rows.push({
          title: s.quartier.floodTitle,
          gauge: null,
          text: risksView.flood.caption,
          scale: s.quartier.inCommune,
        });
      // L'ordre de la planche Q3 : l'inondation, les argiles (à l'adresse), le séisme, le radon.
      const order = [q.risks.clay, q.risks.earthquake, q.risks.radon];
      const gauges = [...risksView.gauges].sort(
        (a, b) => order.indexOf(a.title) - order.indexOf(b.title),
      );
      for (const gauge of gauges)
        rows.push({
          title: gauge.title,
          gauge: {
            value: gauge.value,
            max: gauge.labels.length,
            label: s.quartier.outOf(gauge.value, gauge.labels.length),
          },
          text: gauge.caption,
          scale:
            gauge.scale === q.scale.address ? s.quartier.atAddress(kind) : s.quartier.inCommune,
        });
      const disasters = risks.disasters;
      pages.push({
        block: 'risques',
        band: {
          number: null,
          title: s.quartier.risksTitle(rows.length),
          lead: s.quartier.risksLead(rows.length),
          kpis: disasters
            ? [
                {
                  value: String(disasters.count),
                  label: s.quartier.disastersTotal(
                    disasters.count,
                    disasters.latest ? formatDay(disasters.latest, language) : null,
                  ),
                },
                // Trois sortes au plus en grand : au-delà, les dernières comptées ensemble.
                ...(disasters.types.length > 3
                  ? [
                      ...disasters.types.slice(0, 2),
                      {
                        kind: 'other' as const,
                        count: disasters.types.slice(2).reduce((sum, type) => sum + type.count, 0),
                      },
                    ]
                  : disasters.types
                ).map((type) => ({
                  value: String(type.count),
                  label: s.quartier.disasterKind(type.kind, type.count),
                })),
              ]
            : [],
          note: disasters && disasters.count > 0 ? s.quartier.disastersNote : null,
        },
        heading: rows.length > 0 ? s.quartier.permanent : null,
        rows,
        talk: true,
        avis: risks.floodArea ? s.quartier.avisFlood : s.quartier.avisRisks,
        source: sourceOf(risksView.source, s.quartier.risksNote),
      });
    }
    if (planningFull && planningView.kind === 'rings' && planning) {
      pages.push({
        block: 'urbanisme',
        band: {
          number: null,
          title: capital(planningPhrase!),
          lead: s.quartier.planningLead,
          // Ce qui est compté, et où : sur la parcelle, à moins de 40 m, de 40 à 300 m.
          kpis: [
            [parcelCount, s.quartier.planningPlaces.parcel],
            [levelCount(planning.within40), s.quartier.planningPlaces.near(meters(40))],
            [levelCount(planning.within300), s.quartier.planningPlaces.around('40', meters(300))],
          ].map(([count, place]) => ({
            value: String(count),
            label: s.quartier.planningKpi(count as number, place as string),
          })),
        },
        heading: null,
        rows: planningView.legend.map((line) => ({
          title: line.title,
          gauge: null,
          text: line.text,
          scale: null,
        })),
        talk: false,
        avis: s.quartier.avisParcel(parcelCount),
        source: sourceOf(planningView.source),
      });
    }
    // Lot « Quartier », corrections (Jean-Guy, 10/12) — les blocs sans rien à signaler (aucun
    // permis, rien à l'urbanisme), les habitants et la copropriété : une seule page, une ligne
    // chacun, un seul avis ; le lien « Vivre ici » la suit (la dernière page).
    const nothing = {
      permits: permitsView != null && !permitsFull,
      planning: planningView != null && !planningFull,
    };
    const grouped: StudyQuartierRow[] = [];
    const groupSources: (string | null)[] = [];
    if (nothing.permits) {
      grouped.push({
        title: s.quartier.groupRows.permits,
        gauge: null,
        text: `${capital(permitsPhrase!)}.`,
        scale: null,
      });
      groupSources.push(permitsView!.source);
    }
    if (nothing.planning) {
      grouped.push({
        title: s.quartier.groupRows.planning,
        gauge: null,
        text: s.quartier.planningNothing(meters(300)),
        scale: null,
      });
      groupSources.push(planningView!.source);
    }
    if (populationView && populationView.kind === 'population') {
      grouped.push({
        title: s.quartier.groupRows.population,
        gauge: null,
        text: populationView.groups.map((group) => `${group.value} ${group.label}`).join(', '),
        scale: populationView.scale,
      });
      groupSources.push(populationView.source);
    }
    if (condominiumView && condominiumView.kind === 'condominium') {
      grouped.push({
        title: s.quartier.groupRows.condominium,
        gauge: null,
        // Le nombre de lots et les années sont dans la phrase ; le mandat du syndic la suit.
        text: [
          condominiumView.headline,
          ...condominiumView.chips
            .filter((chip) => !/^\d/.test(chip.big))
            .map((chip) => `${chip.big} ${chip.text}.`),
        ].join(' '),
        scale: condominiumView.scale,
      });
      groupSources.push(condominiumView.source);
    }
    if (grouped.length > 0)
      pages.push({
        block: 'en-bref',
        band: {
          number: null,
          title: s.quartier.groupTitle(nothing, permitsView ? radius : null),
          lead: s.quartier.groupLead,
        },
        heading: null,
        rows: grouped,
        talk: false,
        avis: s.quartier.avisGroup(nothing, permitsView ? radius : null),
        source: sourceOf(...groupSources),
      });
    // Chaque page du quartier porte son numéro, à la suite de ceux des chapitres (corrections du
    // 10/12 : toutes ou aucune).
    const first = chapters.indexOf('quartier') + 1;
    pages.forEach((page, index) => {
      page.band.number = String(first + index).padStart(2, '0');
    });
    quartier = { pages, talkTitle: s.quartier.talkTitle, talk: s.quartier.talk };
    quartierItem = {
      title: s.quartier.item(conclusion),
      sub: [
        permitsPhrase && permitsPhrase !== conclusion ? `${capital(permitsPhrase)}.` : null,
        planningPhrase && planningPhrase !== conclusion ? `${capital(planningPhrase)}.` : null,
        risksView ? s.quartier.riskPapers : null,
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // ─── Le résumé, page 2 : la place du prix en tête ─────────────────────────────────────────────
  const items: MarketStudyStory['summary']['items'] = [];
  // La page de chaque chapitre est posée une fois les pages imprimées décidées (plus bas).
  if (rankingChapter && subject) {
    items.push({
      chapter: 'ranking',
      number: 0,
      title: [
        { text: `${s.ranking.itemBefore}${subject.rank}` },
        { text: r.ordinal(subject.rank), sup: true },
        { text: s.ranking.itemAfter(subject.total, cheaper, kind) },
      ],
      sub: s.ranking.itemSub(euro(subject.price), subject.proposed, cheaper, kind),
      page: '',
      tier: subject.tier,
    });
  }
  if (competitors) {
    items.push({
      chapter: 'competitors',
      number: 0,
      title: [{ text: s.competitors.item(inSale.length, kind, priceRange) }],
      sub:
        inSale.length > 0
          ? s.competitors.itemSub(inSale.length, advantaged, against, weaker, strong, kind)
          : '',
      page: '',
      tier: null,
    });
  }
  if (salesItem) {
    items.push({
      chapter: 'sales',
      number: 0,
      title: [{ text: salesItem.title }],
      sub: salesItem.sub,
      page: '',
      tier: null,
    });
  }
  if (quartierItem) {
    items.push({
      chapter: 'quartier',
      number: 0,
      title: [{ text: quartierItem.title }],
      sub: quartierItem.sub,
      page: '',
      tier: null,
    });
  }
  items.forEach((item, index) => {
    item.number = index + 1;
  });

  const kpis: MarketStudyStory['summary']['kpis'] = [];
  if (inSale.length > 0)
    kpis.push({
      value: String(inSale.length),
      sup: null,
      rest: null,
      label: s.summary.kpiCompetitors(inSale.length, kind),
    });
  // Lot « Quartier », corrections (Jean-Guy, 10/12) — le grand chiffre dit toutes les ventes
  // reçues, comme le titre du chapitre, jamais les seules ventes cochées.
  if (salesBlock) {
    const received = salesBlock.received ?? salesBlock.list.length;
    kpis.push({
      value: String(received),
      sup: null,
      rest: null,
      label: s.summary.kpiSales(received, kind, salesBlock.since ?? SALES_COUNTED_SINCE),
    });
  }
  if (rankingChapter && subject)
    kpis.push({
      value: String(subject.rank),
      sup: r.ordinal(subject.rank),
      rest: r.of(subject.total),
      label: s.summary.kpiPlace,
    });
  // Correctifs 163 — à la place des sources (« 1 source, citée page 7 », qui n'apprenait rien) :
  // depuis combien de temps la moitié des biens en vente attendent un acheteur, lu sur leurs fiches
  // (la médiane basse : au moins la moitié le sont depuis ce temps ou plus). Sans deux durées
  // connues, pas de chiffre.
  // Une durée reconstituée (sans date de publication) est dite « environ », comme sur sa fiche.
  const waits = inSale
    .map((item) => item.daysOnMarket)
    .filter(
      (wait): wait is { days: number; approximate: boolean } => wait != null && wait.days >= 0,
    )
    .sort((a, b) => a.days - b.days);
  if (waits.length >= 2) {
    const half = waits[Math.floor((waits.length - 1) / 2)]!;
    kpis.push({
      value: String(half.days),
      sup: null,
      rest: s.summary.kpiDays(half.days, half.approximate),
      label: s.summary.kpiDaysLabel(kind),
    });
  }

  // ─── La couverture ────────────────────────────────────────────────────────────────────────────
  const property = input.subject;
  const canonical = property ? normalizePropertyType(property.propertyType) : null;
  const typeLabel =
    canonical != null && isPropertyType(canonical) ? texts.labels.propertyType[canonical] : null;
  const rooms = positive(property?.rooms);
  const surface = positive(property?.surface);
  const land = kind === 'maison' ? positive(property?.landArea) : null;
  const line = [
    typeLabel,
    rooms ? texts.common.rooms(rooms) : null,
    surface ? formatSquareMeters(surface, { language }) : null,
    land ? s.coverLand(formatSquareMeters(land, { language })) : null,
    property?.district?.trim() || null,
  ].filter(Boolean);
  const civility = studyCivility(input.sellerName);
  const salutation = civility ? s.salutation(civility, input.sellerName) : null;
  const agreed = subject ? euro(subject.price) : null;
  const priceKind = subject ? (subject.proposed ? 'proposed' : 'agreed') : null;

  const story: Omit<MarketStudyStory, 'print'> = {
    footer: s.footer(kind, commune, day),
    advisor: {
      name: advisorName,
      initials: initialsOf(advisorName ?? agency.name),
      photoUrl: agency.advisorPhotoUrl ?? null,
      by: avisBy,
    },
    cover: {
      kicker: s.kicker,
      title: s.coverTitle(kind, commune),
      line: line.length > 0 ? line.join(' · ') : null,
      preparedFor: s.preparedFor,
      by: s.preparedBy(advisorName, agency.name, day),
      contact: [agency.advisorPhone, agency.advisorEmail].filter(Boolean).join(' · ') || null,
    },
    summary: {
      title: s.summary.title(items.length, kind),
      lead: s.summary.lead(salutation, salesBlock != null),
      kpis,
      items,
      howTitle: s.summary.howTitle,
      how: s.summary.how(shown > 0, salesBlock != null, hasQuartier, kind),
      valueTitle: s.summary.valueTitle(kind),
      value: s.summary.value(agreed, subject?.proposed ?? false),
    },
    competitors,
    sales,
    ranking: rankingChapter,
    quartier,
    next: {
      title: s.next.title,
      steps: s.next.steps(kind),
      papersTitle: s.next.papersTitle,
      papers: s.next.papers(kind),
      questionsTitle: s.next.questionsTitle,
      contact: s.next.contact,
      isTitle: s.next.isTitle,
      is: s.next.is(kind, day, salesBlock != null, priceKind),
      sources,
      mentions: [
        agency.name,
        agency.postalAddress,
        agency.professionalCard
          ? `Carte professionnelle ${agency.professionalCard}${
              agency.professionalCardIssuer ? ` délivrée par ${agency.professionalCardIssuer}` : ''
            }`
          : null,
        agency.financialGuarantee?.trim() || 'Ne peut recevoir aucun fonds',
      ]
        .filter(Boolean)
        .join(' · '),
    },
  };

  // Correctifs 163 — les pages imprimées, puis les renvois du résumé vers elles : la page où
  // commence chaque chapitre (là où s'imprime son titre).
  const link = input.neighbourhood ?? null;
  const pages = studyPrintPages(story, {
    language,
    font: input.brandFont ?? null,
    vivreIci: link
      ? {
          heading: texts.neighbourhood.heading,
          text: link.printAddress
            ? texts.neighbourhood.scan(shortLinkAddress(link.url))
            : texts.neighbourhood.scanOnly,
          valid: link.validUntil
            ? texts.neighbourhood.validUntil(formatDay(link.validUntil, language, 'long'))
            : null,
        }
      : null,
    rankingRows: ranking.rows.map((row) => ({ subject: row.subject, detail: row.detail })),
    advisorQr: agency.advisorQr != null,
  });
  for (const item of items) {
    const at = pages.findIndex((page) =>
      page.units.some((unit) => unit.kind === 'band' && unit.chapter === item.chapter),
    );
    item.page = s.summary.page(at + 1);
  }
  return { ...story, print: { pages } };
}
