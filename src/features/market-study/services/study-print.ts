import metrics from '@/features/market-study/services/print-font-metrics.generated.json';
import type {
  MarketStudyStory,
  StudyCard,
  StudyChapter,
  StudyKpi,
  StudyQuartierPage,
} from '@/features/market-study/types';
import { clientTexts, type TextLanguage } from '@/lib/client-texts';

// Correctifs 163 — l'Étude imprimée (retours de Jean-Guy du 23/11) : les pages se remplissent. Les
// blocs se suivent, chapitres compris, et un bloc ne passe à la page suivante que s'il n'y tient
// pas ; un titre de chapitre reste avec son premier bloc. Le code, et non le navigateur, décide des
// pages : chaque page porte son numéro écrit dans la page (« 3 / 6 »), et le résumé cite les pages où
// commencent les chapitres. Pur : des hauteurs estimées en millimètres, mesurées à l'impression sur
// les dossiers de démonstration (23/11), un peu larges par prudence. L'écran ne change pas.
// L'avis du conseiller (Jean-Guy, 23/11) : quand il tient avec son chapitre, il y reste ; sinon il
// ouvre la page suivante, et le dernier bloc ne descend pas avec lui. Un avis n'est jamais seul sur
// une page : ce qui suit (le chapitre suivant ou « La suite ») commence sur la même page.

// Une page A4 de 297 mm, imprimée sans marge : 10 mm en haut, 16 mm en bas pour le numéro.
export const PRINT_PAGE_MM = 296;
export const PRINT_TOP_MM = 10;
export const PRINT_BOTTOM_MM = 16;
export const PRINT_ROOM_MM = PRINT_PAGE_MM - PRINT_TOP_MM - PRINT_BOTTOM_MM;
// Le paginateur garde quelques millimètres de côté : une hauteur estimée un peu courte ne fait jamais
// déborder une page.
export const PRINT_SAFETY_MM = 2;
// L'espace entre deux blocs, à l'impression (print:gap-[3mm]).
export const PRINT_GAP_MM = 3;

export type PrintUnitKind =
  | 'cover'
  | 'summary-head'
  | 'summary-items'
  | 'summary-how'
  | 'band'
  | 'card'
  | 'avis'
  | 'sales-head'
  | 'sales-row'
  | 'sales-note'
  | 'ranking-head'
  | 'ranking-row'
  | 'ranking-legend'
  | 'quartier-rows'
  | 'quartier-talk'
  | 'quartier-extra'
  | 'next-head'
  | 'next-papers'
  | 'next-vivre'
  | 'next-contact'
  | 'next-is'
  | 'next-mentions';

export type PrintUnit = {
  kind: PrintUnitKind;
  // La hauteur estimée du bloc, l'espace qui le suit compris.
  mm: number;
  // `true` : un titre (ou une tête de tableau) qui ne reste jamais seul en bas d'une page.
  // `'soft'` : le même lien, qui cède seulement quand le groupe ne tient pas sur une page entière
  // (« La suite » derrière un avis qui, sans elle, serait seul sur sa page).
  keepWithNext?: boolean | 'soft';
  // Lot « Quartier » (planches Q2, Q3) — le bloc ouvre une page neuve : les ventes, et chaque page
  // du quartier, ont chacun leur page.
  newPage?: boolean;
  // Ce qu'un bloc coûte de plus quand il ouvre une suite de blocs du même genre sur une page : la
  // tête du tableau du classement, répétée sur chaque page.
  runStartMm?: number;
  chapter?: StudyChapter;
  // La fiche (index dans l'ordre des concurrents) ou la ligne du classement.
  index?: number;
};

export type PrintPage = { units: PrintUnit[]; mm: number };

// ─── Le paginateur ────────────────────────────────────────────────────────────────────────────────

const unitCost = (unit: PrintUnit, previous: PrintUnit | undefined): number =>
  unit.mm + (unit.runStartMm && previous?.kind !== unit.kind ? unit.runStartMm : 0);

// Les blocs dans l'ordre : chaque groupe (un titre et ce qui le suit) va sur la page en cours s'il y
// tient, sinon sur une page neuve. Un groupe plus haut qu'une page entière se défait à son lien
// souple ; sinon il reste seul sur la sienne.
// L'avis du conseiller a ses règles (Jean-Guy, 23/11) :
//  1. il reste avec son chapitre quand il tient derrière son dernier bloc ;
//  2. sinon il ouvre la page suivante, et ce qui suit commence sur la même page (jamais seul) ;
//  3. quand rien d'entier ne peut commencer sous lui et que ce qui suit est « La suite » (celle d'un
//     appartement avec son lien « Vivre ici » remplit presque une page), elle commence sous lui et
//     se coupe à son seul lien souple, après « Les papiers à réunir » : plutôt cela qu'une page aux
//     trois quarts blanche au milieu du document. Partout ailleurs, « La suite » est d'un tenant ;
//  4. quand ce qui suit ne se coupe pas (un classement de 11 ou 12 lignes, entier), le dernier
//     bloc de son chapitre descend avec lui, pour qu'il ne soit pas seul sur sa page.
// Les règles 3 et 4 sont rares : chacune joue sur une Étude sur cent, environ, de celles que
// balaient les tests.
export function paginateUnits(
  units: PrintUnit[],
  room = PRINT_ROOM_MM - PRINT_SAFETY_MM,
): PrintPage[] {
  const pages: PrintPage[] = [];
  let page: PrintPage = { units: [], mm: 0 };
  const cost = (group: PrintUnit[], previous: PrintUnit | undefined) =>
    group.reduce((sum, unit, k) => sum + unitCost(unit, k === 0 ? previous : group[k - 1]), 0);
  // Le dernier bloc d'une page n'a pas d'espace après lui.
  const fitsAlone = (group: PrintUnit[]) => cost(group, undefined) - PRINT_GAP_MM <= room;
  const fitsHere = (group: PrintUnit[]) =>
    page.units.length === 0 || page.mm + cost(group, page.units.at(-1)) - PRINT_GAP_MM <= room;
  // Un titre et ce qui le suit : les blocs liés à partir de `start`.
  const chain = (start: number) => {
    let end = start;
    while (end < units.length - 1 && units[end]!.keepWithNext && !units[end + 1]!.newPage) end += 1;
    return units.slice(start, end + 1);
  };
  const shrink = (group: PrintUnit[]) => {
    let kept = group;
    while (!fitsAlone(kept)) {
      const soft = kept.slice(0, -1).findLastIndex((unit) => unit.keepWithNext === 'soft');
      if (soft < 0) break;
      kept = kept.slice(0, soft + 1);
    }
    return kept;
  };

  // L'avis et ce qui commence sous lui sur une page neuve : la suite entière, sinon jusqu'à son lien
  // souple. `null` quand rien ne peut l'y suivre.
  // Une page qui s'ouvre d'elle-même (`newPage`) peut commencer sous l'avis du chapitre d'avant,
  // quand cet avis ouvre lui-même la page (règle 2) : jamais un avis seul, jamais une fiche renvoyée.
  const lead = (avis: PrintUnit, next: number) => {
    if (next >= units.length) return null;
    const led = shrink([avis, ...chain(next)]);
    return led.length > 1 && fitsAlone(led) ? led : null;
  };

  let i = 0;
  while (i < units.length) {
    let group = shrink(chain(i));
    const first = group[0]!;
    const after = units[i + group.length];
    if (first.kind === 'avis') {
      // Règles 2 et 3 : l'avis qui ne tient pas avec son chapitre emmène ce qui suit, entier, ou
      // jusqu'à son lien souple (« La suite », après les papiers).
      if (!fitsHere(group) && after) {
        const led = lead(first, i + 1);
        if (led) group = led;
      }
    } else if (after?.kind === 'avis') {
      // `group` finit un chapitre, son avis le suit. Règle 4 : quand l'avis ne tiendra pas
      // derrière lui et que rien de ce qui suit ne peut commencer sous lui, ils descendent ensemble.
      const here = fitsHere(group);
      const used = (here ? page.mm : 0) + cost(group, here ? page.units.at(-1) : undefined);
      const stays = used + after.mm - PRINT_GAP_MM <= room;
      if (!stays && !lead(after, i + group.length + 1) && fitsAlone([...group, after]))
        group = [...group, after];
    }
    if (!fitsHere(group) || (first.newPage && page.units.length > 0)) {
      pages.push(page);
      page = { units: [], mm: 0 };
    }
    page.mm += cost(group, page.units.at(-1));
    page.units.push(...group);
    i += group.length;
  }
  if (page.units.length > 0) pages.push(page);
  return pages;
}

// ─── Les hauteurs estimées ────────────────────────────────────────────────────────────────────────
// Chaque bloc est décrit par sa géométrie imprimée (marges, tailles, interlignes : les classes du
// document, texte courant de 14 px) et chaque texte est mis en lignes avec la largeur réelle de ses
// caractères dans la police de l'agence (`print-font-metrics.generated.json`, mesurée par
// `scripts/print-font-metrics.mjs`). Compter les caractères ne tenait ni d'une langue à l'autre ni
// d'une police à l'autre : des pages sortaient de leur feuille (relecture du 23/11). Le banc
// `npm run banc:etude` mesure un millier d'Études, dans les deux langues et les sept polices.

// Un millimètre par pixel CSS, et le texte courant de l'impression (`html{font-size:14px}`).
const MM = 25.4 / 96;
const REM = 14;
// La colonne du texte : 210 mm moins deux marges de 14 mm.
const CONTENT = 182 / MM;
const GAP = PRINT_GAP_MM / MM;

type Weight = 400 | 600 | 700;
type TextStyle = {
  // La taille en pixels, à l'impression.
  size: number;
  weight?: Weight;
  // Un titre (`font-title`) : la police des titres, et son interlettrage de 0,01 em.
  title?: boolean;
};
type Run = { text: string; style: TextStyle };

const CHAR_INDEX = new Map([...metrics.chars].map((char, index) => [char, index]));
const WIDTHS: Record<string, Record<string, number[]>> = metrics.widths;
// Un caractère inconnu compte comme le plus large.
const UNKNOWN_CHAR = 1100;
// Le texte imprimé est crêné : mesuré, il fait de 98,7 % à 100,1 % de la somme de ses caractères.
// Cette marge couvre l'arrondi ; plus large, elle compterait une ligne de trop aux textes qui
// tiennent tout juste (la source sous l'avis des biens en vente).
const WIDTH_MARGIN = 1.003;

// La police de la charte d'une agence, lue dans ses déclarations (`--font-title: var(--font-x)`,
// écrites par `brandingFontDeclarations`) ; null sans police choisie.
export function printFontOf(brandDeclarations: string): string | null {
  const key = /--font-title:\s*var\(--font-([a-z-]+)\)/.exec(brandDeclarations)?.[1];
  return key && key in WIDTHS ? key : null;
}

// Les polices où un texte peut s'imprimer. Les titres : la police de l'agence, sinon Rajdhani. Le
// texte courant : la police de l'agence dans l'outil, Montserrat sur le lien public (la charte n'y
// touche que les titres) : on compte le caractère le plus large des deux.
const fontsOf = (font: string | null, title: boolean): string[] =>
  title
    ? [font ?? 'rajdhani']
    : font && font !== 'montserrat'
      ? [font, 'montserrat']
      : ['montserrat'];

function textWidth(text: string, style: TextStyle, font: string | null): number {
  const fonts = fontsOf(font, style.title ?? false);
  const weight = String(style.weight ?? 400);
  let width = 0;
  for (const char of text) {
    const index = CHAR_INDEX.get(char);
    let advance = 0;
    for (const name of fonts)
      advance = Math.max(advance, index == null ? UNKNOWN_CHAR : WIDTHS[name]![weight]![index]!);
    width += advance + (style.title ? 10 : 0);
  }
  return (width * style.size * WIDTH_MARGIN) / 1000;
}

// Le nombre de lignes d'un texte dans une colonne de `width` pixels, coupé aux espaces et après un
// trait d'union, comme le navigateur. Plusieurs passages de styles différents se suivent sur la
// même ligne (un mot en gras, puis la phrase).
export function lineCount(runs: Run[], width: number, font: string | null): number {
  let lines = 0;
  let used = 0;
  for (const run of runs) {
    const space = textWidth(' ', run.style, font);
    for (const word of run.text.split(/[ \n\t]+/).filter(Boolean)) {
      word.split(/(?<=-)/).forEach((part, k) => {
        const size = textWidth(part, run.style, font);
        const gap = k === 0 && used > 0 ? space : 0;
        if (lines === 0) lines = 1;
        if (used > 0 && used + gap + size > width) {
          lines += 1;
          used = size;
        } else used += gap + size;
      });
    }
  }
  return lines;
}

const BODY: TextStyle = { size: 0.9 * REM };
const SMALL: TextStyle = { size: 0.875 * REM };
const TINY: TextStyle = { size: 0.75 * REM };
const SOURCE: TextStyle = { size: 0.68 * REM };
const bold = (style: TextStyle): TextStyle => ({ ...style, weight: 700 });
const title = (rem: number): TextStyle => ({ size: rem * REM, weight: 700, title: true });
// Les interlignes : le texte courant (1,5), `text-sm` (17,5 px), `text-xs` (14 px), `leading-snug`.
const LINE = { body: 0.9 * REM * 1.5, small: 17.5, tiny: 14, source: 0.68 * REM * 1.375, h3: 24.5 };

export type PrintContext = {
  language: TextLanguage;
  // La police de la charte de l'agence (`printFontOf`), ou null : Montserrat et Rajdhani.
  font: string | null;
  // Le lien « Vivre ici » du bien, imprimé avec le quartier, sinon sur la dernière page : son
  // titre, sa phrase (coupée n'importe où, c'est une adresse) et sa date de validité.
  vivreIci: { heading: string; text: string; valid: string | null } | null;
  // Les lignes du classement : celle du bien est plus haute, une ligne sans détail plus basse.
  rankingRows: { subject: boolean; detail: string | null }[];
  // Le QR code de la carte de contact du conseiller, sur la dernière page.
  advisorQr: boolean;
};

// Le classement se lit entier jusqu'à ce nombre de lignes, le bien du vendeur compris.
export const RANKING_WHOLE_ROWS = 12;
// Lot « Quartier » — le tableau des ventes cochées va d'un tenant jusqu'à ce nombre de ventes.
export const SALES_WHOLE_ROWS = 12;

// Les blocs de l'Étude, dans l'ordre du fil, avec leur hauteur estimée.
export function studyPrintUnits(
  story: Omit<MarketStudyStory, 'print'>,
  context: PrintContext,
): PrintUnit[] {
  const { font } = context;
  const lines = (text: string | null | undefined, width: number, style: TextStyle) =>
    text ? lineCount([{ text, style }], width, font) : 0;
  // Une hauteur en pixels devient des millimètres, l'espace qui suit le bloc compris.
  const mm = (pixels: number) => (pixels + GAP) * MM;
  const units: PrintUnit[] = [{ kind: 'cover', mm: PRINT_ROOM_MM }];

  // Un bandeau : marges de 9 et 6 mm, le numéro du chapitre, le titre, le chapeau.
  const BAND_PADDING = (9 + 6) / MM;
  const band = (heading: string, lead: string, numbered: boolean) =>
    BAND_PADDING +
    (numbered ? 27.5 : 0) +
    lines(heading, 175 / MM, title(2.1)) * 2.1 * REM * 1.05 +
    (lead ? 8.75 + lines(lead, 165 / MM, { size: 0.95 * REM }) * 0.95 * REM * 1.5 : 0);

  // L'avis du conseiller (sa ligne, sa phrase), puis la source du chapitre.
  const avis = (text: string | null, source: string) =>
    (text
      ? 7 +
        1.5 +
        14 +
        14 +
        1.75 +
        lines(text, CONTENT - 49, { size: 1.02 * REM, weight: 600 }) * 1.02 * REM * 1.375 +
        GAP
      : 0) +
    lines(source, CONTENT, SOURCE) * LINE.source;

  // Lot « Quartier » — les grands chiffres d'un bandeau (ceux du résumé), par rangées de quatre, et
  // la phrase qui les suit.
  const kpiColumn = (CONTENT - 3 * 14) / 4;
  const kpis = (items: StudyKpi[] | undefined, note: string | null | undefined) => {
    let height = 0;
    const list = items ?? [];
    for (let k = 0; k < list.length; k += 4)
      height +=
        (k === 0 ? 17.5 : 14) +
        Math.max(
          ...list
            .slice(k, k + 4)
            .map(
              (kpi) =>
                lines(kpi.value, kpiColumn, title(2.25)) * 2.25 * REM +
                3.5 +
                lines(kpi.label, kpiColumn, TINY) * LINE.tiny,
            ),
        );
    return height + (note ? 10.5 + lines(note, CONTENT, TINY) * LINE.tiny : 0);
  };

  // Les lignes d'une page du quartier : un titre à gauche (45 mm), le fait à droite, avec sa jauge
  // et son échelle.
  const ROW_TITLE = 45 / MM;
  const ROW_TEXT = CONTENT - ROW_TITLE - 14;
  const quartierRows = (page: StudyQuartierPage) =>
    (page.heading ? lines(page.heading, CONTENT, title(1.125)) * LINE.h3 : 0) +
    3.5 +
    page.rows.reduce(
      (sum, row) =>
        sum +
        17 +
        Math.max(
          lines(row.title, ROW_TITLE, bold(SMALL)) * LINE.small,
          (row.gauge ? LINE.small + 2 : 0) +
            lines(row.text, ROW_TEXT, SMALL) * LINE.small +
            (row.scale ? 2 + lines(row.scale, ROW_TEXT, TINY) * LINE.tiny : 0),
        ),
      0,
    );

  // Le lien « Vivre ici » : son QR code de 70 px, ou ses lignes si elles sont plus hautes.
  const vivreIci = (width: number) => {
    const link = context.vivreIci;
    if (!link) return 0;
    const column = width - 124;
    return (
      26.5 +
      Math.max(
        70,
        lines(link.heading, column, title(1)) * 21 +
          3.5 +
          Math.max(1, Math.ceil(textWidth(link.text, SMALL, font) / column)) * LINE.small +
          (link.valid ? 3.5 + lines(link.valid, column, TINY) * LINE.tiny : 0),
      )
    );
  };

  // ─── Ce que cette étude vous apprend ─────────────────────────────────────────────────────────
  const summary = story.summary;
  units.push({
    kind: 'summary-head',
    mm: mm(
      band(summary.title, summary.lead, false) +
        (summary.kpis.length
          ? 17.5 +
            Math.max(
              ...summary.kpis.map(
                (kpi) =>
                  lines(
                    `${kpi.value}${kpi.sup ?? ''}${kpi.rest ? ` ${kpi.rest}` : ''}`,
                    kpiColumn,
                    title(2.25),
                  ) *
                    2.25 *
                    REM +
                  3.5 +
                  lines(kpi.label, kpiColumn, TINY) * LINE.tiny,
              ),
            )
          : 0),
    ),
  });
  // Le renvoi (« page 3 ») n'est connu qu'une fois les pages décidées : sa place est réservée.
  const reference = textWidth('page 00', TINY, font);
  units.push({
    kind: 'summary-items',
    mm: mm(
      summary.items.reduce((sum, item) => {
        const width = CONTENT - 28 - 14 - 14 - reference - (item.tier ? 24 : 0);
        const text =
          lines(item.title.map((part) => part.text).join(''), width, bold(BODY)) *
            0.9 *
            REM *
            1.375 +
          (item.sub ? 1.75 + lines(item.sub, width, SMALL) * LINE.small : 0);
        return sum + Math.max(31.5, text) + 21 + (item.tier ? 10 : 1);
      }, 0),
    ),
  });
  const column = (CONTENT - 21) / 2;
  units.push({
    kind: 'summary-how',
    mm: mm(
      Math.max(
        lines(summary.howTitle, column, title(1.125)) * LINE.h3 +
          3.5 +
          lines(summary.how, column, BODY) * LINE.body,
        lines(summary.valueTitle, column, title(1.125)) * LINE.h3 +
          3.5 +
          lines(summary.value, column, BODY) * LINE.body,
      ),
    ),
  });

  // ─── Les biens en vente ──────────────────────────────────────────────────────────────────────
  const competitors = story.competitors;
  if (competitors) {
    const chips = clientTexts(context.language).common.grid.status;
    const chip = (status: keyof typeof chips) =>
      textWidth(chips[status], { size: 0.66 * REM }, font) + 16;
    const card = (item: StudyCard) => {
      const width = CONTENT - 2 - (item.photoUrl ? 58 / MM : 0) - 28;
      const half = (width - 10.5) / 2;
      const figures = Math.max(
        13.02 + 21 + (item.perSquareMeter ? LINE.tiny : 0),
        item.since
          ? 13.02 +
              lines(item.since.value, half, title(1.5)) * 21 +
              (item.drop
                ? lines(`${item.drop.label} · ${item.drop.value}`, half, TINY) * LINE.tiny
                : 0)
          : 0,
      );
      const rows =
        item.diffs.reduce((sum, line) => {
          const value = width - 84 - 7 - chip(line.status) - 7;
          return (
            sum +
            Math.max(lines(line.label, 84, SMALL), lines(line.value, value, SMALL)) * LINE.small +
            8
          );
        }, 0) +
        (item.equivalentAll
          ? lines(item.equivalentAll, width - chip('same') - 7, SMALL) * LINE.small + 7
          : 0) +
        (item.equivalentOn ? 5.25 + lines(item.equivalentOn, width, TINY) * LINE.tiny : 0);
      const content =
        21 +
        13.02 +
        1.75 +
        lines(item.label, width, title(1.125)) * 1.125 * REM * 1.25 +
        7 +
        figures +
        8 +
        (item.diffs.length > 0 || item.equivalentAll ? 7 + 13.02 + rows : 0);
      // Une fiche fait 62 mm au moins.
      return Math.max(62 / MM, content + 3.5);
    };
    units.push({
      kind: 'band',
      chapter: 'competitors',
      mm: mm(band(competitors.band.title, competitors.band.lead, true)),
      keepWithNext: true,
    });
    competitors.pages.flat().forEach((item, index) => {
      units.push({ kind: 'card', chapter: 'competitors', index, mm: mm(card(item)) });
    });
    units.push({
      kind: 'avis',
      chapter: 'competitors',
      mm: mm(avis(competitors.avis, competitors.source)),
    });
  }

  // ─── Les ventes réelles ──────────────────────────────────────────────────────────────────────
  const sales = story.sales;
  if (sales) {
    units.push({
      kind: 'band',
      chapter: 'sales',
      mm: mm(band(sales.band.title, sales.band.lead, true) + kpis(sales.band.kpis, null)),
      keepWithNext: true,
      newPage: true,
    });
    // Lot « Quartier » (planche Q2) — le titre du tableau, les ventes cochées une à une, puis la
    // note. Jusqu'à 12 ventes, le tableau va d'un tenant ; au-delà, il continue sur la page
    // suivante, sa tête répétée (M162), la dernière vente toujours avec la note. Une rue longue, ou
    // le bien vendu, passe à la ligne dans sa colonne ; la distance s'écrit sous la rue.
    units.push({
      kind: 'sales-head',
      chapter: 'sales',
      mm: mm(lines(sales.tableTitle, CONTENT, title(1.125)) * LINE.h3),
      keepWithNext: true,
    });
    sales.rows.forEach((row, index, rows) => {
      units.push({
        kind: 'sales-row',
        chapter: 'sales',
        index,
        mm:
          (13 +
            Math.max(
              lines(row.month, 110, SMALL) * LINE.small,
              Math.max(1, lines(row.street, 200, SMALL)) * LINE.small +
                (row.distance ? lines(row.distance, 200, TINY) * LINE.tiny : 0),
              lines(row.sold, 220, SMALL) * LINE.small,
            )) *
          MM,
        // La tête du tableau, répétée sur chaque page, et l'espace qui suit le tableau.
        runStartMm: (21.7 + GAP) * MM,
        keepWithNext: rows.length <= SALES_WHOLE_ROWS || index === rows.length - 1,
      });
    });
    units.push({
      kind: 'sales-note',
      chapter: 'sales',
      mm: mm(lines(`◆ ${sales.note}`, CONTENT, TINY) * LINE.tiny),
    });
    units.push({ kind: 'avis', chapter: 'sales', mm: mm(avis(sales.avis, sales.source)) });
  }

  // ─── Où se place votre prix ──────────────────────────────────────────────────────────────────
  const ranking = story.ranking;
  if (ranking) {
    units.push({
      kind: 'band',
      chapter: 'ranking',
      mm: mm(band(ranking.band.title, ranking.band.lead, true)),
      // Lot « Quartier » (planche Q2) — la page des ventes est à elle seule.
      newPage: story.sales != null,
      keepWithNext: true,
    });
    // Le verdict (sa pastille de 38,5 px, son titre, sa phrase), puis la réglette.
    units.push({
      kind: 'ranking-head',
      chapter: 'ranking',
      mm: mm(
        31 +
          Math.max(
            38.5,
            26.25 + 1.75 + lines(ranking.verdictNote, CONTENT - 83.5, SMALL) * LINE.small,
          ) +
          GAP +
          14,
      ),
      keepWithNext: true,
    });
    context.rankingRows.forEach((row, index, rows) => {
      units.push({
        kind: 'ranking-row',
        chapter: 'ranking',
        index,
        mm:
          (row.subject
            ? 24.5 + Math.max(24.5, 18.9 + (row.detail ? LINE.small : 0))
            : 11.5 + Math.max(24.5, 18.9 + (row.detail ? LINE.small : 0))) * MM,
        // La tête du tableau, répétée sur chaque page, et l'espace qui suit le tableau.
        runStartMm: (23.52 + GAP) * MM,
        // Le classement ne se coupe jamais (Jean-Guy, 23/11) : jusqu'à 12 lignes, le titre, le
        // verdict, la réglette, toutes les lignes et la légende vont ensemble, sur une page neuve
        // s'ils ne tiennent pas ; au-delà, il continue sur la page suivante, sa tête répétée, la
        // dernière ligne toujours avec la légende.
        keepWithNext: rows.length <= RANKING_WHOLE_ROWS || index === rows.length - 1,
      });
    });
    units.push({ kind: 'ranking-legend', chapter: 'ranking', mm: mm(LINE.tiny) });
    units.push({ kind: 'avis', chapter: 'ranking', mm: mm(avis(ranking.avis, ranking.source)) });
  }

  // ─── Ce que votre acheteur demandera ─────────────────────────────────────────────────────────
  const quartier = story.quartier;
  if (quartier) {
    // Lot « Quartier » (planches Q2, Q3) — une page par bloc coché : son bandeau et ses grands
    // chiffres, ses lignes, « Comment en parler » (les risques), le lien « Vivre ici » (la dernière),
    // l'avis et la source.
    quartier.pages.forEach((page, index) => {
      units.push({
        kind: 'band',
        chapter: 'quartier',
        index,
        mm: mm(
          band(page.band.title, page.band.lead, page.band.number != null) +
            kpis(page.band.kpis, page.band.note),
        ),
        keepWithNext: true,
        newPage: true,
      });
      if (page.rows.length > 0)
        units.push({
          kind: 'quartier-rows',
          chapter: 'quartier',
          index,
          mm: mm(quartierRows(page)),
        });
      if (page.talk)
        units.push({
          kind: 'quartier-talk',
          chapter: 'quartier',
          index,
          mm: mm(
            lines(quartier.talkTitle, CONTENT, title(1.125)) * LINE.h3 +
              3.5 +
              quartier.talk.reduce(
                (sum, line) =>
                  sum +
                  lineCount(
                    [
                      { text: line.lead, style: bold(SMALL) },
                      { text: line.text, style: SMALL },
                    ],
                    CONTENT - 17.5,
                    font,
                  ) *
                    LINE.small,
                0,
              ),
          ),
        });
      if (index === quartier.pages.length - 1 && context.vivreIci)
        units.push({
          kind: 'quartier-extra',
          chapter: 'quartier',
          index,
          mm: mm(vivreIci(CONTENT)),
        });
      units.push({
        kind: 'avis',
        chapter: 'quartier',
        index,
        mm: mm(avis(page.avis, page.source)),
      });
    });
  }

  // ─── La suite ────────────────────────────────────────────────────────────────────────────────
  // « La suite » ne se coupe pas (Jean-Guy, 23/11) : ses étapes, les papiers, le conseiller, « Ce que
  // cette étude est… », les sources et les mentions vont ensemble, sur une page neuve s'ils ne
  // tiennent pas (sa fin restait seule sur une dernière page presque vide). Elle tient toujours sur
  // une page.
  const next = story.next;
  const step = (CONTENT - 2 * 17.5) / 3;
  units.push({
    kind: 'next-head',
    mm: mm(
      BAND_PADDING +
        lines(next.title, CONTENT, title(1.875)) * 1.875 * REM * 1.25 +
        14 +
        Math.max(
          ...next.steps.map(
            (item) =>
              // Le chiffre de l'étape : 26,25 px en Rajdhani, deux de plus dans une police de charte.
              28.25 +
              3.5 +
              lines(item.title, step, title(1.125)) * LINE.h3 +
              lines(item.text, step, SMALL) * LINE.small,
          ),
        ),
    ),
    keepWithNext: true,
  });
  units.push({
    kind: 'next-papers',
    mm: mm(
      Math.max(
        lines(next.papersTitle, column, title(1.125)) * LINE.h3 +
          3.5 +
          next.papers.reduce(
            (sum, paper) => sum + lines(paper, column - 17.5, SMALL) * LINE.small + 8,
            0,
          ),
        // Les six lignes de 7,5 mm pour ses questions, à l'impression.
        lines(next.questionsTitle, column, title(1.125)) * LINE.h3 + (6 * 7.5) / MM,
      ),
    ),
    // Le seul lien qui peut céder : derrière un avis qui, sans elle, serait seul sur sa page.
    keepWithNext: 'soft',
  });
  if (!story.quartier && context.vivreIci)
    units.push({ kind: 'next-vivre', mm: mm(vivreIci(CONTENT)), keepWithNext: true });
  units.push({
    kind: 'next-contact',
    mm: mm(2 + 21 + Math.max(55.02, context.advisorQr ? 56 : 0)),
    keepWithNext: true,
  });
  const sourceLabel = 140 - 10.5;
  units.push({
    kind: 'next-is',
    keepWithNext: true,
    mm: mm(
      lines(next.isTitle, CONTENT, title(1.125)) * LINE.h3 +
        3.5 +
        lines(next.is, CONTENT, SMALL) * LINE.small +
        (next.sources.length
          ? 7 +
            next.sources.reduce(
              (sum, row) =>
                sum +
                Math.max(
                  lines(row.label, sourceLabel, bold(TINY)),
                  lines(row.value, CONTENT - 140, TINY),
                ) *
                  LINE.tiny +
                8,
              0,
            )
          : 0),
    ),
  });
  units.push({
    kind: 'next-mentions',
    mm: mm(lines(next.mentions, CONTENT, SOURCE) * 0.68 * REM * 1.625),
  });
  return units;
}

// Les pages imprimées de l'Étude : la couverture seule, puis le fil.
export function studyPrintPages(
  story: Omit<MarketStudyStory, 'print'>,
  context: PrintContext,
): PrintPage[] {
  const [cover, ...rest] = studyPrintUnits(story, context);
  return [{ units: [cover!], mm: cover!.mm }, ...paginateUnits(rest)];
}
