/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from 'react';

import { TIER_CLASSES } from '@/features/market-update/components/price-ranking';
import type {
  MarketStudyDocument as MarketStudyDocumentData,
  MarketStudyRanking,
  MarketStudyRankingRow,
  MarketStudyStory,
  StudyBand,
  StudyCard,
  StudyKpi,
  StudyQuartierPage,
  StudyQuartierRow,
} from '@/features/market-study/types';
import { NeighbourhoodLinkBlock } from '@/features/neighbourhood-link/components/neighbourhood-link-block';
import { rankingChunks } from '@/features/market-study/services/study-story';
import { PRINT_ROOM_MM, type PrintUnit } from '@/features/market-study/services/study-print';
import { Photo } from '@/features/seller-synthesis/components/seller-synthesis-document';
import { clientTexts, type TextLanguage } from '@/lib/client-texts';
import { formatEuro } from '@/lib/format';
import { displayPhotoUrl } from '@/lib/photo-url';

// Mission 163 A — l'« Étude de marché » en fil conducteur (maquette M163-fil-conducteur, validée par
// Jean-Guy le 20/11) : une idée par page, la conclusion en titre. Couverture, ce que l'étude apprend,
// puis les chapitres présents — les biens en vente, les ventes réelles, la place du prix, ce que
// l'acheteur demandera — et la suite. Chaque page : le bandeau, le détail, « L'avis de … », la
// source. Il n'affiche que `document.story` (composé par `study-story.ts`) et le classement : rien
// d'une annonce n'y entre (liste d'autorisation, M51, M107), aucune valeur du bien.

const kicker = 'text-[0.62rem] font-semibold tracking-[0.12em] text-zinc-500 uppercase';
const pageBody =
  'flex flex-col gap-4 px-5 py-5 sm:px-8 print:gap-3 print:px-[14mm] print:pt-[5mm] print:pb-0';
const h3 = 'font-title text-lg font-bold text-brand-deep';
const source = 'text-[0.68rem] leading-snug text-zinc-500';

// Une page de l'Étude : à l'écran une feuille blanche, à l'impression une page A4 neuve.
function Page({
  name,
  first = false,
  children,
}: {
  name: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`flex flex-col bg-white shadow-sm print:shadow-none ${first ? '' : 'print:break-before-page'}`}
      data-study-page={name}
    >
      {children}
    </section>
  );
}

// Correctifs 163 — `printed` : la même chose dans les pages imprimées, sans les repères de test
// (ils restent uniques, à l'écran).
type Printed = { printed?: boolean };
const tid = (printed: boolean | undefined, id: string) => (printed ? undefined : id);

// Lot « Quartier » (planches Q2, Q3) — les grands chiffres d'un bandeau, la mise en page de ceux du
// résumé.
function Kpis({ kpis }: { kpis: StudyKpi[] }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4" data-study-kpis="">
      {kpis.map((kpi) => (
        <div key={`${kpi.value}-${kpi.label}`}>
          <div className="font-title text-4xl leading-none font-bold text-zinc-900">
            {kpi.value}
          </div>
          <div className="mt-1 text-xs text-zinc-600">{kpi.label}</div>
        </div>
      ))}
    </div>
  );
}

function Band({ band, children, printed }: { band: StudyBand; children?: ReactNode } & Printed) {
  return (
    <header className="flex flex-col bg-zinc-100 px-5 pt-7 pb-5 sm:px-8 print:px-[14mm] print:pt-[9mm] print:pb-[6mm]">
      {band.number ? (
        <span className="mb-2 self-start border-[1.5px] border-brand-deep px-1.5 font-title text-sm font-bold text-brand-deep">
          {band.number}
        </span>
      ) : null}
      <h2
        className="max-w-[175mm] font-title text-3xl leading-[1.05] font-bold text-brand-deep sm:text-[2.1rem]"
        data-testid={tid(printed, 'study-chapter-title')}
      >
        {band.title}
      </h2>
      {band.lead ? (
        <p className="mt-2.5 max-w-[165mm] text-[0.95rem] text-zinc-700">{band.lead}</p>
      ) : null}
      {band.kpis && band.kpis.length > 0 ? <Kpis kpis={band.kpis} /> : null}
      {band.note ? <p className="mt-3 text-xs text-zinc-600">{band.note}</p> : null}
      {children}
    </header>
  );
}

function Initials({ story, large = false }: { story: MarketStudyStory; large?: boolean }) {
  const size = large ? 'h-14 w-14 text-base' : 'h-10 w-10 text-sm';
  return story.advisor.photoUrl ? (
    <img
      src={story.advisor.photoUrl}
      alt=""
      className={`${size} shrink-0 rounded-full object-cover`}
    />
  ) : (
    <span
      className={`${size} flex shrink-0 items-center justify-center rounded-full bg-brand-deep font-bold text-white`}
      aria-hidden
    >
      {story.advisor.initials}
    </span>
  );
}

function Avis({ story, text, printed }: { story: MarketStudyStory; text: string } & Printed) {
  return (
    <div
      className="mt-2 flex gap-4 border-t-[1.5px] border-zinc-800 pt-4 break-inside-avoid"
      data-testid={tid(printed, 'study-avis')}
    >
      <Initials story={story} />
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-zinc-500">{story.advisor.by}</span>
        <p className="mt-0.5 text-[1.02rem] leading-snug font-semibold text-zinc-900">{text}</p>
      </div>
    </div>
  );
}

function Chip({
  status,
  language,
}: {
  status: 'competitor_advantage' | 'competitor_weakness' | 'same';
  language: TextLanguage;
}) {
  const label = clientTexts(language).common.grid.status[status];
  const tone =
    status === 'competitor_weakness'
      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
      : status === 'competitor_advantage'
        ? 'border-amber-500 bg-amber-50 text-amber-800'
        : 'border-zinc-300 text-zinc-600';
  return (
    <span className={`rounded-full border px-2 py-px text-[0.66rem] whitespace-nowrap ${tone}`}>
      {label}
    </span>
  );
}

function CompetitorCard({
  card,
  faceTo,
  language,
  printed,
}: {
  card: StudyCard;
  faceTo: string;
  language: TextLanguage;
} & Printed) {
  const texts = clientTexts(language);
  return (
    <article
      className="flex flex-col border border-t-[2.5px] border-zinc-200 border-t-brand-deep bg-white break-inside-avoid sm:flex-row print:min-h-[62mm]"
      data-testid={tid(printed, 'market-study-competitor')}
    >
      {card.photoUrl ? (
        <Photo
          url={card.photoUrl}
          alt={card.label}
          className="h-44 w-full shrink-0 sm:h-auto sm:min-h-44 sm:w-[58mm]"
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col px-4 py-3">
        <span className={kicker}>{card.kicker}</span>
        <h3 className="mt-0.5 font-title text-lg leading-tight font-bold text-brand-deep">
          {card.label}
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-3 border-b border-zinc-200 pb-2">
          <div>
            <div className={kicker}>{texts.documents.synthesis.listed}</div>
            <div className="font-title text-2xl leading-none font-bold text-brand-deep">
              {card.price}
            </div>
            {card.perSquareMeter ? (
              <div className="text-xs text-zinc-600">{card.perSquareMeter}</div>
            ) : null}
          </div>
          {card.since ? (
            <div>
              <div className={kicker}>{card.since.label}</div>
              <div className="font-title text-2xl leading-none font-bold text-brand-deep">
                {card.since.value}
              </div>
              {card.drop ? (
                <div className="text-xs text-zinc-600">
                  {card.drop.label} · {card.drop.value}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        {card.diffs.length > 0 || card.equivalentAll ? (
          <div className="mt-2 flex flex-col">
            <span className={kicker}>{faceTo}</span>
            {card.diffs.map((line) => (
              <div
                key={line.label}
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-dotted border-zinc-200 py-1 text-sm"
              >
                <span className="w-24 shrink-0 text-zinc-600">{line.label}</span>
                <span className="min-w-0 flex-1">{line.value}</span>
                <Chip status={line.status} language={language} />
              </div>
            ))}
            {card.equivalentAll ? (
              <div className="flex flex-wrap items-center gap-2 py-1 text-sm">
                <span className="min-w-0 flex-1">{card.equivalentAll}</span>
                <Chip status="same" language={language} />
              </div>
            ) : null}
            {card.equivalentOn ? (
              <p className="mt-1.5 text-xs text-zinc-500">{card.equivalentOn}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

function StudyVerdict({
  subject,
  note,
  language,
  printed,
}: {
  subject: NonNullable<MarketStudyRanking['subject']>;
  note: string;
  language: TextLanguage;
} & Printed) {
  const r = clientTexts(language).documents.marketUpdate.ranking;
  const tier = TIER_CLASSES[subject.tier];
  return (
    <div
      className={`flex items-center gap-4 rounded-xl border-[1.5px] p-4 break-inside-avoid ${tier.border} ${tier.soft}`}
      data-testid={tid(printed, 'market-study-verdict')}
      data-tier={printed ? undefined : subject.tier}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-title text-2xl font-bold text-white ${tier.bar}`}
        aria-hidden
      >
        {subject.tier === 'green' ? '✓' : '!'}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className={`font-title text-2xl leading-tight font-bold ${tier.text}`}>
          {r.youAre(subject.word)}
          {subject.rank}
          <sup className="text-[0.55em]">{r.ordinal(subject.rank)}</sup> {r.of(subject.total)}
        </p>
        <p className="text-sm text-zinc-600">{note}</p>
      </div>
    </div>
  );
}

function RankingRow({
  row: item,
  language,
  printed,
}: {
  row: MarketStudyRankingRow;
  language: TextLanguage;
} & Printed) {
  const r = clientTexts(language).documents.marketUpdate.ranking;
  const euro = (value: number) => formatEuro(value, { language });
  const tier = TIER_CLASSES[item.tier];
  if (item.subject) {
    return (
      <tr
        className="break-inside-avoid"
        data-testid={tid(printed, 'market-study-ranking-row')}
        data-subject={printed ? undefined : 'true'}
      >
        <td colSpan={3} className="py-1">
          <div
            className={`flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-2.5 max-sm:flex-col max-sm:items-start ${tier.fill}`}
          >
            <span className="w-6 text-center font-title text-xl font-bold">{item.rank}</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span>
                <strong>{r.yourProperty}</strong> · {r.shortRooms(item.label)}
              </span>
              {item.detail ? <span className="text-sm opacity-90">{item.detail}</span> : null}
            </div>
            <span className="font-title text-xl font-bold">{euro(item.price)}</span>
          </div>
        </td>
      </tr>
    );
  }
  return (
    <tr
      className="break-inside-avoid border-b border-zinc-200"
      data-testid={tid(printed, 'market-study-ranking-row')}
    >
      <td className="w-1 py-1.5 pr-0 align-top">
        <span className={`mt-1 block h-8 w-1.5 rounded ${tier.bar} ${tier.barMark}`} />
      </td>
      <td className="py-1.5 pr-3">
        <div className="flex items-start gap-3">
          <span className={`w-6 shrink-0 text-center font-title text-xl font-bold ${tier.text}`}>
            {item.rank}
          </span>
          <div className="flex min-w-0 flex-col">
            <span>{r.shortRooms(item.label)}</span>
            {item.detail ? <span className="text-sm text-zinc-500">{item.detail}</span> : null}
            <span className="mt-1 font-title text-lg font-bold sm:hidden">{euro(item.price)}</span>
          </div>
        </div>
      </td>
      <td className="py-1.5 pr-3 text-right font-title text-xl font-bold whitespace-nowrap text-zinc-900 max-sm:hidden">
        {euro(item.price)}
      </td>
    </tr>
  );
}

// Une page du classement : le verdict et la réglette sur la première, la légende sur la dernière ;
// les lignes coupées là où `rankingChunks` le dit, pour que le résumé cite les vraies pages.
function StudyRanking({
  ranking,
  rows,
  first,
  last,
  note,
  language,
}: {
  ranking: MarketStudyRanking;
  rows: MarketStudyRankingRow[];
  first: boolean;
  last: boolean;
  note: string;
  language: TextLanguage;
}) {
  const subject = ranking.subject!;
  return (
    <div className="flex flex-col gap-3" data-testid="market-study-price-ranking">
      {first ? <StudyVerdict subject={subject} note={note} language={language} /> : null}
      {first ? <RankingReglette subject={subject} /> : null}
      <RankingTable rows={rows} language={language} />
      {last ? <RankingLegend language={language} /> : null}
    </div>
  );
}

type DocumentProps = { document: MarketStudyDocumentData };

// La couverture : la photo du bien, pour qui, par qui ; plus de verdict (décision du 20/11).
function Cover({ document, printed }: DocumentProps & Printed) {
  const { agency, story } = document;
  return (
    <div className="flex flex-col print:h-[296mm]">
      <div className="relative h-64 bg-brand-deep sm:h-96 print:h-[200mm]">
        {document.coverPhotoUrl ? (
          <img
            src={displayPhotoUrl(document.coverPhotoUrl)}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
        <div className="absolute top-6 left-5 rounded bg-white px-3 py-2 sm:left-8 print:top-[12mm] print:left-[14mm]">
          {agency.logoUrl ? (
            <img
              src={agency.logoUrl}
              alt={agency.name}
              className="max-h-10 max-w-40 object-contain"
            />
          ) : (
            <span className="font-title text-lg font-bold text-brand-deep">{agency.name}</span>
          )}
        </div>
      </div>
      <div className="flex flex-col px-5 py-7 sm:px-8 print:px-[14mm] print:py-[9mm]">
        <span className="font-semibold text-brand-deep">{story.cover.kicker}</span>
        <h1
          className="mt-1 font-title text-4xl leading-none font-bold text-brand-deep sm:text-5xl"
          data-testid={tid(printed, 'study-cover-title')}
        >
          {story.cover.title}
        </h1>
        {story.cover.line ? <p className="mt-3 text-zinc-600">{story.cover.line}</p> : null}
        <div className="mt-7 flex flex-col gap-4 border-t-[1.5px] border-zinc-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
          {document.sellerName ? (
            <div>
              <div className="text-xs text-zinc-500">{story.cover.preparedFor}</div>
              <div className="font-title text-xl font-bold">{document.sellerName}</div>
            </div>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-3 sm:text-right">
            <Initials story={story} large />
            <div className="flex flex-col text-sm">
              <span>{story.cover.by}</span>
              {story.cover.contact ? (
                <span className="text-zinc-600">{story.cover.contact}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryHead({ story, printed }: { story: MarketStudyStory } & Printed) {
  return (
    <Band
      band={{ number: null, title: story.summary.title, lead: story.summary.lead }}
      printed={printed}
    >
      {story.summary.kpis.length > 0 ? (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {story.summary.kpis.map((kpi) => (
            <div key={kpi.label}>
              <div className="font-title text-4xl leading-none font-bold text-zinc-900">
                {kpi.value}
                {kpi.sup ? <sup className="text-[0.5em]">{kpi.sup}</sup> : null}
                {kpi.rest ? ` ${kpi.rest}` : null}
              </div>
              <div className="mt-1 text-xs text-zinc-600">{kpi.label}</div>
            </div>
          ))}
        </div>
      ) : null}
    </Band>
  );
}

function SummaryItems({ story, printed }: { story: MarketStudyStory } & Printed) {
  return (
    <ol className="flex flex-col" data-testid={tid(printed, 'study-summary')}>
      {story.summary.items.map((item) => {
        const tier = item.tier ? TIER_CLASSES[item.tier] : null;
        return (
          <li
            key={item.chapter}
            className={`flex items-center gap-4 border-b border-zinc-200 py-3 ${
              tier ? `my-1 rounded-lg border-[1.5px] px-3 ${tier.border} ${tier.soft}` : ''
            }`}
            data-chapter={item.chapter}
            data-tier={printed ? undefined : (item.tier ?? undefined)}
          >
            <span
              className={`w-8 shrink-0 font-title text-3xl font-bold ${tier ? tier.text : 'text-brand-deep'}`}
            >
              {item.number}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="leading-snug font-bold">
                {item.title.map((part, index) =>
                  part.sup ? <sup key={index}>{part.text}</sup> : part.text,
                )}
              </p>
              {item.sub ? <p className="mt-0.5 text-sm text-zinc-600">{item.sub}</p> : null}
            </div>
            {/* Le renvoi vise la page imprimée : à l'écran, qui n'a pas de numéros, il ne se dit pas. */}
            <span
              className="hidden text-xs whitespace-nowrap text-zinc-500 print:inline"
              data-page-ref=""
            >
              {item.page}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function SummaryHow({ story }: { story: MarketStudyStory }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <h3 className={h3}>{story.summary.howTitle}</h3>
        <p className="mt-1">{story.summary.how}</p>
      </div>
      <div>
        <h3 className={h3}>{story.summary.valueTitle}</h3>
        <p className="mt-1">{story.summary.value}</p>
      </div>
    </div>
  );
}

function Source({ text }: { text: string }) {
  return <p className={source}>{text}</p>;
}

type Sales = NonNullable<MarketStudyStory['sales']>;

// Lot « Quartier » (planche Q2) — les ventes cochées : la date, la rue et sa distance, le bien vendu,
// le prix ; jamais un numéro de rue ni un prix au m². À l'impression, le tableau peut continuer sur
// la page suivante, sa tête répétée.
function SalesRows({ sales, rows }: { sales: Sales; rows: Sales['rows'] }) {
  return (
    <table className="w-full border-collapse text-sm">
      <thead className="[display:table-header-group]">
        <tr className="border-b-[1.5px] border-zinc-800 text-left text-[0.66rem] text-zinc-500">
          <th className="py-1 pr-2 font-semibold">{sales.columns.date}</th>
          <th className="py-1 pr-2 font-semibold max-sm:hidden">{sales.columns.street}</th>
          <th className="py-1 pr-2 font-semibold">{sales.columns.sold}</th>
          <th className="py-1 text-right font-semibold">{sales.columns.price}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((sale, index) => (
          <tr key={index} className="border-b border-zinc-200 align-top break-inside-avoid">
            <td className="py-1.5 pr-2 whitespace-nowrap">{sale.month}</td>
            <td className="py-1.5 pr-2 max-sm:hidden">
              {sale.street ?? ''}
              {sale.distance ? (
                <span className="block text-xs text-zinc-500">{sale.distance}</span>
              ) : null}
            </td>
            <td className="py-1.5 pr-2">{sale.sold}</td>
            <td className="py-1.5 text-right font-bold whitespace-nowrap">{sale.price}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SalesNote({ sales }: { sales: Sales }) {
  return <p className="text-xs text-zinc-600">◆ {sales.note}</p>;
}

function SalesTable({ sales }: { sales: Sales }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className={h3}>{sales.tableTitle}</h3>
      <SalesRows sales={sales} rows={sales.rows} />
      <SalesNote sales={sales} />
    </div>
  );
}

type Quartier = NonNullable<MarketStudyStory['quartier']>;

// Lot « Quartier » (planche Q3) — une jauge en cases pleines et vides, lisible en noir et blanc :
// un niveau de risque n'est pas une couleur de marque.
function Gauge({ gauge }: { gauge: NonNullable<StudyQuartierRow['gauge']> }) {
  return (
    <span className="flex items-center gap-1" data-study-gauge={gauge.value}>
      {Array.from({ length: gauge.max }, (_, i) => (
        <i
          key={i}
          className={`inline-block h-2.5 w-7 rounded-sm border-[1.5px] border-zinc-800 ${
            i < gauge.value ? 'bg-zinc-800' : 'bg-white'
          }`}
        />
      ))}
      <b className="ml-1.5 text-sm">{gauge.label}</b>
    </span>
  );
}

function QuartierRows({ page }: { page: StudyQuartierPage }) {
  return (
    <div className="break-inside-avoid">
      {page.heading ? <h3 className={h3}>{page.heading}</h3> : null}
      <div className="mt-1 flex flex-col">
        {page.rows.map((row, index) => (
          <div
            key={index}
            className="grid grid-cols-1 gap-x-4 border-b border-zinc-200 py-2 text-sm sm:grid-cols-[45mm_1fr]"
          >
            <div className="font-bold">{row.title}</div>
            <div className="flex flex-col gap-0.5">
              {row.gauge ? <Gauge gauge={row.gauge} /> : null}
              <span className="text-zinc-700">{row.text}</span>
              {row.scale ? <span className="text-xs text-zinc-500">{row.scale}</span> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function QuartierTalk({ quartier }: { quartier: Quartier }) {
  return (
    <div className="break-inside-avoid">
      <h3 className={h3}>{quartier.talkTitle}</h3>
      <ol className="mt-1 list-decimal pl-5 print:text-sm">
        {quartier.talk.map((line) => (
          <li key={line.lead}>
            <strong>{line.lead}</strong> {line.text}
          </li>
        ))}
      </ol>
    </div>
  );
}

function NextHead({ story, printed }: { story: MarketStudyStory } & Printed) {
  return (
    <header className="flex flex-col bg-zinc-100 px-5 pt-7 pb-5 sm:px-8 print:px-[14mm] print:pt-[9mm] print:pb-[6mm]">
      <h2
        className="font-title text-3xl leading-tight font-bold text-brand-deep"
        data-testid={tid(printed, 'study-chapter-title')}
      >
        {story.next.title}
      </h2>
      <ol className="mt-4 grid gap-5 sm:grid-cols-3">
        {story.next.steps.map((step, index) => (
          <li key={step.title}>
            <span className="font-title text-3xl leading-none font-bold text-brand-deep">
              {index + 1}
            </span>
            <h3 className="mt-1 font-title text-lg font-bold text-zinc-900">{step.title}</h3>
            <p className="text-sm text-zinc-700">{step.text}</p>
          </li>
        ))}
      </ol>
    </header>
  );
}

function NextPapers({ story }: { story: MarketStudyStory }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <h3 className={h3}>{story.next.papersTitle}</h3>
        <ul className="mt-1">
          {story.next.papers.map((paper) => (
            <li
              key={paper}
              className="flex items-center gap-2 border-b border-zinc-200 py-1 text-sm"
            >
              <span className="inline-block h-3 w-3 shrink-0 rounded-sm border border-zinc-800" />
              {paper}
            </li>
          ))}
        </ul>
      </div>
      <div className="hidden print:block">
        <h3 className={h3}>{story.next.questionsTitle}</h3>
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} className="block h-[7.5mm] border-b border-zinc-300" />
        ))}
      </div>
    </div>
  );
}

function NextContact({ document }: DocumentProps) {
  const { agency, story, language } = document;
  return (
    <div className="flex items-center gap-4 rounded-lg border border-zinc-200 px-4 py-3 break-inside-avoid">
      <Initials story={story} large />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={kicker}>{story.next.contact}</span>
        <span className="font-title text-lg font-bold">{story.advisor.name ?? agency.name}</span>
        <span className="text-sm text-zinc-600">
          {[agency.advisorPhone, agency.advisorEmail].filter(Boolean).join(' · ')}
        </span>
      </div>
      {agency.advisorQr ? (
        <svg
          viewBox={`0 0 ${agency.advisorQr.size} ${agency.advisorQr.size}`}
          className="h-16 w-16 shrink-0"
          role="img"
          aria-label={clientTexts(language).documents.common.contactCard}
          shapeRendering="crispEdges"
        >
          <path d={agency.advisorQr.path} fill="currentColor" />
        </svg>
      ) : null}
    </div>
  );
}

function NextIs({ story, printed }: { story: MarketStudyStory } & Printed) {
  return (
    <div className="break-inside-avoid">
      <h3 className={h3}>{story.next.isTitle}</h3>
      <p className="mt-1 text-sm text-zinc-700">{story.next.is}</p>
      {story.next.sources.length > 0 ? (
        <table
          className="mt-2 w-full border-collapse text-xs"
          data-testid={tid(printed, 'study-sources')}
        >
          <tbody>
            {story.next.sources.map((row) => (
              <tr key={row.label} className="border-b border-zinc-200 align-top">
                <td className="w-40 py-1 pr-3 font-bold">{row.label}</td>
                <td className="py-1">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  );
}

function NextMentions({ story }: { story: MarketStudyStory }) {
  return <p className="text-[0.68rem] leading-relaxed text-zinc-500">{story.next.mentions}</p>;
}

function RankingTable({
  rows,
  language,
  printed,
}: {
  rows: MarketStudyRankingRow[];
  language: TextLanguage;
} & Printed) {
  const documents = clientTexts(language).documents;
  const r = documents.marketUpdate.ranking;
  return (
    <table className="w-full border-collapse text-left text-zinc-800">
      <thead className="[display:table-header-group]">
        <tr className="text-[0.62rem] font-semibold tracking-[0.12em] text-zinc-500 uppercase">
          <th className="w-1" />
          <th className="py-1.5 pl-9 font-semibold">{r.tableTitle}</th>
          <th className="py-1.5 pr-3 text-right font-semibold whitespace-nowrap max-sm:hidden">
            {documents.synthesis.listed}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => (
          <RankingRow key={item.key} row={item} language={language} printed={printed} />
        ))}
      </tbody>
    </table>
  );
}

function RankingReglette({ subject }: { subject: NonNullable<MarketStudyRanking['subject']> }) {
  return (
    <div className="flex items-center gap-1" aria-hidden>
      {subject.cells.map((cell, index) => (
        <span
          key={index}
          className={`h-3 flex-1 rounded ${
            index === subject.rank - 1
              ? `${TIER_CLASSES[cell].bar} ${TIER_CLASSES[cell].barMark} h-4 ring-2 ring-zinc-800 ring-offset-1`
              : `${TIER_CLASSES[cell].cell} ${TIER_CLASSES[cell].cellMark}`
          }`}
        />
      ))}
    </div>
  );
}

function RankingLegend({ language, printed }: { language: TextLanguage } & Printed) {
  const r = clientTexts(language).documents.marketUpdate.ranking;
  return (
    <p
      className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-500"
      data-testid={tid(printed, 'market-study-ranking-legend')}
    >
      {(['green', 'orange', 'red'] as const).map((tier, index) => (
        <span key={tier} className="flex items-center gap-1.5">
          <span
            className={`inline-block h-3 w-3 rounded ${TIER_CLASSES[tier].bar} ${TIER_CLASSES[tier].barMark}`}
          />
          <span>
            {r.legendTiers[index].number}
            {r.legendTiers[index].sup ? <sup>{r.legendTiers[index].sup}</sup> : null}
            {r.legendTiers[index].rest}
            {r.legend[tier]}
          </span>
        </span>
      ))}
    </p>
  );
}

export function MarketStudyDocument({ document }: DocumentProps) {
  const { ranking, language, story } = document;
  // À l'impression, le texte courant de la maquette (9,4 pt) : tout ce qui se mesure en rem suit
  // (une tabulation après @media : du CSS, pas du texte montré au vendeur). Correctifs 163 — les
  // pages imprimées n'ont plus de marge : chacune porte son numéro écrit dans la page.
  const pageRules = `@media\tprint{html{font-size:14px}}@page{size:A4;margin:0}`;
  const vivreIci = document.neighbourhood ? (
    <NeighbourhoodLinkBlock link={document.neighbourhood} language={language} />
  ) : null;

  return (
    <article
      className="mx-auto flex w-full max-w-[210mm] flex-col gap-4 bg-zinc-50 text-[0.9rem] text-zinc-800 [print-color-adjust:exact] print:max-w-none print:gap-0 print:bg-white"
      data-testid="market-study"
      data-synthesis=""
      lang={language}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `${pageRules}${document.brandDeclarations ? `[data-synthesis]{${document.brandDeclarations}}` : ''}`,
        }}
      />

      {/* À l'écran (et sur le lien public) : les pages telles qu'avant ; jamais imprimées. */}
      <div className="contents print:hidden">
        <Page name="cover" first>
          <Cover document={document} />
        </Page>

        {/* Ce que cette étude vous apprend : les chiffres, les conclusions et leur page. */}
        <Page name="summary">
          <SummaryHead story={story} />
          <div className={pageBody}>
            <SummaryItems story={story} />
            <SummaryHow story={story} />
          </div>
        </Page>

        {/* 01 · Les biens en vente : trois fiches par page au plus, jamais coupées. */}
        {story.competitors
          ? story.competitors.pages.map((cards, index, pages) => (
              <Page key={`competitors-${index}`} name="competitors">
                {index === 0 ? <Band band={story.competitors!.band} /> : null}
                <div
                  className={pageBody}
                  data-testid={index === 0 ? 'market-study-competitors' : undefined}
                >
                  {cards.map((card) => (
                    <CompetitorCard
                      key={card.id}
                      card={card}
                      faceTo={story.competitors!.faceTo}
                      language={language}
                    />
                  ))}
                  {index === pages.length - 1 ? (
                    <>
                      {story.competitors!.avis ? (
                        <Avis story={story} text={story.competitors!.avis} />
                      ) : null}
                      <Source text={story.competitors!.source} />
                    </>
                  ) : null}
                </div>
              </Page>
            ))
          : null}

        {/* 02 · Les ventes réelles (planche Q2) : les grands chiffres, les ventes cochées. */}
        {story.sales ? (
          <Page name="sales">
            <Band band={story.sales.band} />
            <div className={pageBody} data-testid="study-sales">
              <SalesTable sales={story.sales} />
              <Avis story={story} text={story.sales.avis} />
              <Source text={story.sales.source} />
            </div>
          </Page>
        ) : null}

        {/* 03 · Où se place votre prix : le classement de la M129, sous son titre-conclusion. */}
        {story.ranking
          ? rankingChunks(ranking.rows).map((rows, index, chunks) => (
              <Page key={`ranking-${index}`} name="ranking">
                {index === 0 ? <Band band={story.ranking!.band} /> : null}
                <div
                  className={pageBody}
                  data-testid={index === 0 ? 'market-study-ranking' : undefined}
                >
                  <StudyRanking
                    ranking={ranking}
                    rows={rows}
                    first={index === 0}
                    last={index === chunks.length - 1}
                    note={story.ranking!.verdictNote}
                    language={language}
                  />
                  {index === chunks.length - 1 ? (
                    <>
                      <Avis story={story} text={story.ranking!.avis} />
                      <Source text={story.ranking!.source} />
                    </>
                  ) : null}
                </div>
              </Page>
            ))
          : null}

        {/* 04 · Ce que votre acheteur demandera (planches Q2, Q3) : une page par bloc coché, le
            lien « Vivre ici » sur la dernière. */}
        {story.quartier
          ? story.quartier.pages.map((page, index, pages) => (
              <Page key={page.block} name="quartier">
                <Band band={page.band} />
                <div
                  className={pageBody}
                  data-testid={index === 0 ? 'study-quartier' : undefined}
                  data-study-block={page.block}
                >
                  {page.rows.length > 0 ? <QuartierRows page={page} /> : null}
                  {page.talk ? <QuartierTalk quartier={story.quartier!} /> : null}
                  {index === pages.length - 1 ? vivreIci : null}
                  {page.avis ? <Avis story={story} text={page.avis} /> : null}
                  <Source text={page.source} />
                </div>
              </Page>
            ))
          : null}

        {/* La suite : trois étapes, les papiers, ses questions, le conseiller, les sources. */}
        <Page name="next">
          <NextHead story={story} />
          <div className={pageBody}>
            <NextPapers story={story} />
            {story.quartier ? null : vivreIci}
            <NextContact document={document} />
            <NextIs story={story} />
            <NextMentions story={story} />
          </div>
        </Page>
      </div>

      {/* Correctifs 163 — à l'impression : les pages A4 décidées par le code (`story.print`), les
          blocs à la suite, chaque page avec son numéro écrit dans la page. */}
      <PrintedStudy
        document={document}
        vivreIci={
          document.neighbourhood ? (
            <NeighbourhoodLinkBlock link={document.neighbourhood} language={language} printed />
          ) : null
        }
      />
    </article>
  );
}

const PX_PER_MM = 96 / 25.4;

function PrintedStudy({ document, vivreIci }: DocumentProps & { vivreIci: ReactNode }) {
  const { story, ranking, language } = document;
  const pages = story.print.pages;
  const cards = story.competitors?.pages.flat() ?? [];
  const body = 'px-[14mm]';
  const unit = (key: string, attrs: PrintUnit, content: ReactNode, padded = true) => (
    <div
      key={key}
      className={padded ? body : undefined}
      data-print-unit={attrs.kind}
      data-chapter={attrs.chapter}
      data-keep-next={attrs.keepWithNext ? 'true' : undefined}
      data-new-page={attrs.newPage ? 'true' : undefined}
      data-mm={Math.round(attrs.mm * 10) / 10}
    >
      {content}
    </div>
  );
  const render = (units: PrintUnit[]) => {
    const out: ReactNode[] = [];
    for (let i = 0; i < units.length; i += 1) {
      const u = units[i]!;
      const key = `${u.kind}-${u.chapter ?? ''}-${u.index ?? i}`;
      switch (u.kind) {
        case 'summary-head':
          out.push(unit(key, u, <SummaryHead story={story} printed />, false));
          break;
        case 'summary-items':
          out.push(unit(key, u, <SummaryItems story={story} printed />));
          break;
        case 'summary-how':
          out.push(unit(key, u, <SummaryHow story={story} />));
          break;
        case 'band': {
          const band =
            u.chapter === 'competitors'
              ? story.competitors?.band
              : u.chapter === 'sales'
                ? story.sales?.band
                : u.chapter === 'ranking'
                  ? story.ranking?.band
                  : story.quartier?.pages[u.index ?? 0]?.band;
          if (band) out.push(unit(key, u, <Band band={band} printed />, false));
          break;
        }
        case 'card': {
          const card = cards[u.index ?? 0];
          if (card)
            out.push(
              unit(
                key,
                u,
                <CompetitorCard
                  card={card}
                  faceTo={story.competitors!.faceTo}
                  language={language}
                  printed
                />,
              ),
            );
          break;
        }
        case 'avis': {
          const content =
            u.chapter === 'competitors' && story.competitors ? (
              <>
                {story.competitors.avis ? (
                  <Avis story={story} text={story.competitors.avis} printed />
                ) : null}
                <Source text={story.competitors.source} />
              </>
            ) : u.chapter === 'sales' && story.sales ? (
              <>
                <Avis story={story} text={story.sales.avis} printed />
                <Source text={story.sales.source} />
              </>
            ) : u.chapter === 'ranking' && story.ranking ? (
              <>
                <Avis story={story} text={story.ranking.avis} printed />
                <Source text={story.ranking.source} />
              </>
            ) : u.chapter === 'quartier' && story.quartier?.pages[u.index ?? 0] ? (
              <>
                {story.quartier.pages[u.index ?? 0]!.avis ? (
                  <Avis story={story} text={story.quartier.pages[u.index ?? 0]!.avis!} printed />
                ) : null}
                <Source text={story.quartier.pages[u.index ?? 0]!.source} />
              </>
            ) : null;
          out.push(unit(key, u, <div className="flex flex-col gap-[3mm]">{content}</div>));
          break;
        }
        case 'sales-head':
          if (story.sales) out.push(unit(key, u, <h3 className={h3}>{story.sales.tableTitle}</h3>));
          break;
        case 'sales-row': {
          // Les ventes qui se suivent sur la page forment un tableau, avec sa tête.
          const run: PrintUnit[] = [u];
          while (units[i + 1]?.kind === 'sales-row') run.push(units[(i += 1)]!);
          if (story.sales)
            out.push(
              unit(
                key,
                {
                  ...u,
                  keepWithNext: run.at(-1)!.keepWithNext,
                  mm: run.reduce((sum, row) => sum + row.mm, 0) + (u.runStartMm ?? 0),
                },
                <SalesRows
                  sales={story.sales}
                  rows={run
                    .map((row) => story.sales!.rows[row.index ?? 0])
                    .filter((row): row is Sales['rows'][number] => row != null)}
                />,
              ),
            );
          break;
        }
        case 'sales-note':
          if (story.sales) out.push(unit(key, u, <SalesNote sales={story.sales} />));
          break;
        case 'ranking-head':
          if (story.ranking && ranking.subject)
            out.push(
              unit(
                key,
                u,
                <div className="flex flex-col gap-[3mm]">
                  <StudyVerdict
                    subject={ranking.subject}
                    note={story.ranking.verdictNote}
                    language={language}
                    printed
                  />
                  <RankingReglette subject={ranking.subject} />
                </div>,
              ),
            );
          break;
        case 'ranking-row': {
          // Les lignes qui se suivent sur la page forment un tableau, avec sa tête.
          const run: PrintUnit[] = [u];
          while (units[i + 1]?.kind === 'ranking-row') run.push(units[(i += 1)]!);
          const rows = run
            .map((row) => ranking.rows[row.index ?? 0])
            .filter((row): row is MarketStudyRankingRow => row != null);
          out.push(
            unit(
              key,
              {
                ...u,
                keepWithNext: run.at(-1)!.keepWithNext,
                // Les lignes, la tête du tableau et l'espace qui le suit.
                mm: run.reduce((sum, row) => sum + row.mm, 0) + (u.runStartMm ?? 0),
              },
              <RankingTable rows={rows} language={language} printed />,
            ),
          );
          break;
        }
        case 'ranking-legend':
          out.push(unit(key, u, <RankingLegend language={language} printed />));
          break;
        case 'quartier-rows': {
          const page = story.quartier?.pages[u.index ?? 0];
          if (page) out.push(unit(key, u, <QuartierRows page={page} />));
          break;
        }
        case 'quartier-talk':
          if (story.quartier) out.push(unit(key, u, <QuartierTalk quartier={story.quartier} />));
          break;
        case 'quartier-extra':
          out.push(unit(key, u, vivreIci));
          break;
        case 'next-head':
          out.push(unit(key, u, <NextHead story={story} printed />, false));
          break;
        case 'next-papers':
          out.push(unit(key, u, <NextPapers story={story} />));
          break;
        case 'next-vivre':
          out.push(unit(key, u, vivreIci));
          break;
        case 'next-contact':
          out.push(unit(key, u, <NextContact document={document} />));
          break;
        case 'next-is':
          out.push(unit(key, u, <NextIs story={story} printed />));
          break;
        case 'next-mentions':
          out.push(unit(key, u, <NextMentions story={story} />));
          break;
        default:
          break;
      }
    }
    return out;
  };
  return (
    <div className="hidden print:block" data-testid="market-study-print">
      {pages.map((page, index) =>
        index === 0 ? (
          <section key="cover" className="flex flex-col" data-print-page="1">
            <Cover document={document} printed />
          </section>
        ) : (
          <section
            key={index}
            className="relative flex min-h-[296mm] break-before-page flex-col pt-[10mm] pb-[16mm]"
            data-print-page={index + 1}
          >
            <div
              className="flex flex-col gap-[3mm]"
              data-print-body=""
              data-room-px={Math.floor(PRINT_ROOM_MM * PX_PER_MM)}
            >
              {render(page.units)}
            </div>
            <footer
              className="absolute inset-x-0 bottom-[7mm] flex items-baseline justify-between px-[14mm] text-[7pt] tracking-[0.08em] text-slate-500"
              data-print-footer=""
            >
              <span className="uppercase">{story.footer}</span>
              <span data-print-number="">{`${index + 1} / ${pages.length}`}</span>
            </footer>
          </section>
        ),
      )}
    </div>
  );
}
