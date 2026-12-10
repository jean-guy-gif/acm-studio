import type { TextLanguage } from '@/lib/client-texts';
import type { RankingTier } from '@/features/market-update/services/ranking-tiers';
import type { SellerSynthesis, SynthesisFeature } from '@/features/seller-synthesis/types';
import type { NeighbourhoodDocumentLink } from '@/features/neighbourhood-link/services/neighbourhood-link';
import type { NeighbourhoodDocumentContent } from '@/features/neighbourhood-link/components/neighbourhood-document';
import type { PrintPage } from '@/features/market-study/services/study-print';

// Mission 131 — l'« Étude de marché », remise au vendeur qui ne veut pas jouer, ou sans Live : le
// marché du jour, concurrent par concurrent, puis où en est son prix. LISTE D'AUTORISATION, comme
// la synthèse (M113) et le Point marché (M127) : jamais l'adresse, le titre, le lien d'une annonce,
// ni « Vendu par » ou l'exclusivité d'un concurrent, ni la fourchette du conseiller. Les
// concurrents sont désignés par leur libellé neutre. Une donnée absente n'a pas de case.

export type MarketStudyCompetitor = {
  id: string;
  // Sa place parmi les concurrents retenus, dans l'ordre du dossier (`display_order`).
  position: number;
  label: string;
  // Trois photos au plus, celles de l'annonce telles que le Live les montre (M58) ; vide sans photo
  // ou si le conseiller l'a retirée (« Sans photo », le même choix que la synthèse).
  photoUrls: string[];
  hasPhoto: boolean;
  photoHidden: boolean;
  features: SynthesisFeature[];
  price: number;
  pricePerSquareMeter: number | null;
  // Les jours en vente au jour de l'étude (M47, M127) ; « environ » sans date de publication.
  daysOnMarket: { days: number; approximate: boolean } | null;
  // La baisse de prix connue de l'annonce, si elle en a une.
  priceDrop: { amount: number; percent: number | null } | null;
  // Une annonce disparue sur preuve (M103) : sa fiche le dit, elle sort du classement.
  goneAt: string | null;
};

export type MarketStudyRankingRow = {
  key: string;
  subject: boolean;
  rank: number;
  tier: RankingTier;
  label: string;
  price: number;
  detail: string | null;
};

// « Où en est votre prix » au jour J : le classement de la M129, en une seule étape. `subject` est
// null sans prix de commercialisation convenu : alors ni ligne VOTRE BIEN, ni verdict, ni chapitre
// (mission 163 C : jamais l'analyse du conseiller à sa place).
export type MarketStudyRanking = {
  subject: {
    price: number;
    // Mission 163 C — le prix d'une conclusion qui n'est pas un mandat signé : « le prix proposé »,
    // comme sur le Suivi ; sinon « le prix retenu ensemble ».
    proposed: boolean;
    rank: number;
    total: number;
    tier: RankingTier;
    word: string;
    cells: RankingTier[];
  } | null;
  rows: MarketStudyRankingRow[];
};

export type MarketStudyDocument = {
  // Mission 140 — la langue du vendeur, celle de tout le document (les mentions légales mises à part).
  language: TextLanguage;
  // Le jour de l'étude (ISO) : celui où le document est ouvert.
  madeAt: string;
  sellerName: string;
  // « Maison · Biot ».
  propertyLabel: string | null;
  // « Maison · 5 pièces · 113 m² · Biot » : le bien du vendeur dans le classement.
  subjectLabel: string;
  commune: string | null;
  coverPhotoUrl: string | null;
  coverFigures: { label: string; value: string }[];
  competitors: MarketStudyCompetitor[];
  ranking: MarketStudyRanking;
  agency: SellerSynthesis['agency'];
  brandDeclarations: string;
  // Mission 157 B — le lien « Vivre ici » du bien, relu à chaque ouverture ; null sans lien valable.
  neighbourhood: NeighbourhoodDocumentLink | null;
  // Mission 159 — les blocs du quartier cochés par le conseiller.
  quartier: NeighbourhoodDocumentContent | null;
  // Mission 163 A — les pages de l'Étude, composées depuis ce qui précède.
  story: MarketStudyStory;
};

// ─── Mission 163 A — l'Étude en fil conducteur (maquette M163-fil-conducteur) ─────────────────────
// Tout ce que disent les pages, composé une fois par `study-story.ts` depuis les chiffres du
// dossier : le document ne fait que l'afficher. Une idée par page, la conclusion en titre.

export type StudyChapter = 'competitors' | 'sales' | 'ranking' | 'quartier';

export type StudyBand = {
  number: string | null;
  title: string;
  lead: string;
  // Lot « Quartier » (planches Q2, Q3) — les grands chiffres du bandeau, au visuel du Dossier
  // d'adresse, et la phrase qui les suit.
  kpis?: StudyKpi[];
  note?: string | null;
};

export type StudyKpi = { value: string; label: string };

export type StudyCard = {
  id: string;
  kicker: string;
  label: string;
  photoUrl: string | null;
  price: string;
  perSquareMeter: string | null;
  // « 35 jours », ou la mention d'une annonce retirée.
  since: { label: string; value: string } | null;
  drop: { label: string; value: string } | null;
  // Seulement les lignes qui diffèrent du bien du vendeur, avec leur pastille.
  diffs: { label: string; value: string; status: 'competitor_advantage' | 'competitor_weakness' }[];
  equivalentOn: string | null;
  equivalentAll: string | null;
};

// Lot « Quartier » (planche Q2) — une vente cochée : sa date, sa rue et sa distance, le bien vendu,
// son prix. Jamais un numéro de rue ni un prix au m².
export type StudySaleRow = {
  month: string;
  street: string | null;
  distance: string | null;
  sold: string;
  price: string;
};

// Lot « Quartier » (planches Q3) — une ligne d'une page du quartier : un permis, une échelle de
// l'urbanisme, un risque avec sa jauge.
export type StudyQuartierRow = {
  title: string;
  gauge: { value: number; max: number; label: string } | null;
  text: string;
  scale: string | null;
};

// Lot « Quartier », corrections (Jean-Guy, 10/12) — `en-bref` : la page qui regroupe les blocs sans
// rien à signaler, les habitants et la copropriété, une ligne chacun.
export type StudyQuartierBlock =
  'permis' | 'risques' | 'urbanisme' | 'population' | 'copropriete' | 'en-bref';

export type StudyQuartierPage = {
  block: StudyQuartierBlock;
  band: StudyBand;
  heading: string | null;
  rows: StudyQuartierRow[];
  // « Comment en parler à un acheteur », sur la page des risques.
  talk: boolean;
  avis: string | null;
  source: string;
};

export type MarketStudyStory = {
  footer: string;
  advisor: { name: string | null; initials: string; photoUrl: string | null; by: string };
  cover: {
    kicker: string;
    title: string;
    line: string | null;
    preparedFor: string;
    by: string;
    contact: string | null;
  };
  summary: {
    title: string;
    lead: string;
    kpis: { value: string; sup: string | null; rest: string | null; label: string }[];
    items: {
      chapter: StudyChapter;
      number: number;
      title: { text: string; sup?: boolean }[];
      sub: string;
      page: string;
      tier: RankingTier | null;
    }[];
    howTitle: string;
    how: string;
    valueTitle: string;
    value: string;
  };
  competitors: {
    band: StudyBand;
    faceTo: string;
    pages: StudyCard[][];
    avis: string | null;
    source: string;
  } | null;
  sales: {
    band: StudyBand;
    tableTitle: string;
    // Correctifs 163 — ce qui rapproche les ventes retenues du bien (« Choisies d’abord sur le nombre
    // de pièces, puis sur la surface : 5 pièces, de 128 à 142 m². »).
    tableNote: string | null;
    columns: { date: string; street: string; sold: string; price: string };
    rows: StudySaleRow[];
    // Sous le tableau, après « ◆ » : le choix des ventes, puis comment lire ces prix.
    note: string;
    avis: string;
    source: string;
  } | null;
  ranking: { band: StudyBand; verdictNote: string; avis: string; source: string } | null;
  // Lot « Quartier » — une page entière par bloc qui a quelque chose à montrer : les permis (un au
  // moins), les risques, l'urbanisme (un élément relevé au moins), dans cet ordre ; puis une page
  // « en bref » pour le reste, une ligne chacun ; le lien « Vivre ici » sur la dernière. Chaque page
  // porte son numéro, à la suite (corrections du 10/12).
  quartier: {
    pages: StudyQuartierPage[];
    talkTitle: string;
    talk: { lead: string; text: string }[];
  } | null;
  next: {
    title: string;
    steps: { title: string; text: string }[];
    papersTitle: string;
    papers: string[];
    questionsTitle: string;
    contact: string;
    isTitle: string;
    is: string;
    sources: { label: string; value: string }[];
    // Les mentions de l'agence (M102), en français (M140 A).
    mentions: string;
  };
  // Correctifs 163 — les pages imprimées, décidées par le code : la couverture, puis le fil où un
  // bloc ne passe à la page suivante que s'il n'y tient pas. Le résumé cite ces pages.
  print: { pages: PrintPage[] };
};
