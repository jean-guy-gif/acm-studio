// Lot L — les compteurs du pilotage, dans l'ordre de la page (maquette L0). Chaque clé est celle
// que rend `pilotage_counts` ; un test compare cette liste aux clés écrites dans la migration.
// Pur.

export type PilotageFormat = 'count' | 'euros' | 'percent' | 'signed-percent' | 'days';

export type PilotageIndicator = {
  key: string;
  label: string;
  help?: string;
  format: PilotageFormat;
  // Une ligne rattachée à celle du dessus (« dont exclusifs »).
  sub?: boolean;
  // Lot L3 — un taux : deux comptes de la même section et du même mois, divisés (Jean-Guy, 09/12).
  rate?: { numerator: string; denominator: string };
  // L'en-tête de la colonne du CSV, quand le libellé seul ne suffit pas.
  csvLabel?: string;
};

export type PilotageCountedSection = {
  key: 'vendeur' | 'acquereur' | 'prospection';
  title: string;
  kicker: string;
  indicators: PilotageIndicator[];
};

export const SELLER_INDICATORS: PilotageCountedSection = {
  key: 'vendeur',
  title: 'Vendeur',
  kicker: 'Daté du jour de chaque fait',
  indicators: [
    { key: 'dossiers', label: 'Dossiers vendeur créés', format: 'count' },
    { key: 'live_lances', label: 'Live lancés', help: 'devant le vendeur', format: 'count' },
    { key: 'rdv_conclus', label: 'Rendez-vous conclus', help: 'une issue notée', format: 'count' },
    { key: 'mandats_signes', label: 'Mandats signés', format: 'count' },
    {
      key: 'part_exclusifs',
      label: 'dont exclusifs',
      help: 'parmi les mandats dont le type est noté',
      format: 'percent',
      sub: true,
      csvLabel: 'Mandats signés dont exclusifs',
    },
    {
      key: 'taux_signature',
      label: 'Rendez-vous conclus → mandats signés',
      help: 'sur les comptes du mois, pas un même groupe de dossiers\u00a0: peut dépasser 100\u00a0%',
      format: 'percent',
      sub: true,
      rate: { numerator: 'mandats_signes', denominator: 'rdv_conclus' },
    },
    {
      key: 'prix_depart',
      label: 'Prix du vendeur au départ',
      help: 'médiane, rendez-vous conclus du mois',
      format: 'euros',
    },
    {
      key: 'prix_apres_marche',
      label: 'Prix après le marché',
      help: 'médiane, rendez-vous conclus du mois',
      format: 'euros',
    },
    {
      key: 'prix_mandat',
      label: 'Prix du mandat',
      help: 'médiane, à la signature, mandats signés du mois',
      format: 'euros',
    },
    {
      key: 'prix_vente',
      label: 'Prix de vente',
      help: 'médiane, actes du mois',
      format: 'euros',
    },
    {
      key: 'depart_au_mandat',
      label: 'Du départ au mandat',
      help: 'écart moyen, dossier par dossier, mandats signés du mois',
      format: 'signed-percent',
    },
    {
      key: 'ecart_conseiller',
      label: 'Prix du mandat face au conseiller',
      help: 'écart moyen à son analyse de valeur',
      format: 'signed-percent',
    },
    {
      key: 'delai_compromis',
      label: 'Délai mandat → compromis',
      help: 'médiane, compromis notés du mois',
      format: 'days',
    },
  ],
};

export const BUYER_INDICATORS: PilotageCountedSection = {
  key: 'acquereur',
  title: 'Acquéreur',
  kicker: 'Daté du jour de chaque fait',
  indicators: [
    { key: 'fiches', label: 'Fiches acquéreur créées', format: 'count' },
    {
      key: 'biens_envoyes',
      label: 'Biens envoyés',
      help: 'présentés, lien partagé ou proposés',
      format: 'count',
    },
    { key: 'reponses', label: 'Réponses', help: 'un bien, une réponse', format: 'count' },
    { key: 'visites_demandees', label: 'Visites demandées', format: 'count' },
    { key: 'visites_faites', label: 'Visites faites', format: 'count' },
    {
      key: 'taux_visite',
      label: 'Biens envoyés → visites faites',
      help: 'sur les comptes du mois, pas un même groupe de dossiers\u00a0: peut dépasser 100\u00a0%',
      format: 'percent',
      sub: true,
      rate: { numerator: 'visites_faites', denominator: 'biens_envoyes' },
    },
    { key: 'bons_de_visite', label: 'Bons de visite signés', format: 'count' },
    {
      key: 'offres',
      label: 'Offres',
      help: 'signées dans ACM ou notées déjà faites',
      format: 'count',
    },
    {
      key: 'taux_offre',
      label: 'Bons de visite → offres',
      help: 'sur les comptes du mois, pas un même groupe de dossiers\u00a0: peut dépasser 100\u00a0%',
      format: 'percent',
      sub: true,
      rate: { numerator: 'offres', denominator: 'bons_de_visite' },
    },
    { key: 'offres_acceptees', label: 'Offres acceptées', format: 'count' },
    {
      key: 'delai_premiere_visite',
      label: 'Délai fiche → première visite',
      help: 'médiane, premières visites du mois',
      format: 'days',
    },
  ],
};

export const PROSPECTING_INDICATORS: PilotageCountedSection = {
  key: 'prospection',
  title: 'Prospection',
  kicker: 'Concurrents et biens démarchés, chacun une fois',
  indicators: [
    {
      key: 'demarches',
      label: 'Concurrents démarchés',
      help: 'courrier remis ou confrère contacté',
      format: 'count',
    },
    { key: 'rdv', label: 'Rendez-vous obtenus', format: 'count' },
    { key: 'mandats_rentres', label: 'Mandats rentrés', help: 'déclarés', format: 'count' },
    {
      key: 'taux_mandat_rentre',
      label: 'Démarchés → mandats rentrés',
      help: 'sur les comptes du mois, pas un même groupe de dossiers\u00a0: peut dépasser 100\u00a0%',
      format: 'percent',
      sub: true,
      rate: { numerator: 'mandats_rentres', denominator: 'demarches' },
    },
    { key: 'collaborations_obtenues', label: 'Collaborations obtenues', format: 'count' },
    { key: 'collaborations_refusees', label: 'Collaborations refusées', format: 'count' },
  ],
};

export const COUNTED_SECTIONS = [SELLER_INDICATORS, BUYER_INDICATORS, PROSPECTING_INDICATORS];

// Les raisons de refus : celles d'un « Pas pour moi » (présentation, lien, M122) et ce qui a gêné
// après une visite « Pas pour moi » (M139), sous un même libellé quand elles se recouvrent.
export const REFUSAL_LABELS: Record<string, string> = {
  price: 'Le prix',
  surface: 'La surface',
  district: 'Le quartier',
  outdoor: 'L’extérieur',
  parking: 'Le parking',
  works: 'Les travaux',
  light: 'La luminosité',
  overlooked: 'Le vis-à-vis',
  noise: 'Le bruit',
  pool: 'La piscine',
  photos: 'Les photos',
  other: 'Autre',
};
export const REFUSAL_KEYS = Object.keys(REFUSAL_LABELS);
// Les raisons qui ne viennent que d'un côté le disent.
export const REFUSAL_HELP: Record<string, string | undefined> = {
  light: 'après la visite',
  overlooked: 'après la visite',
  noise: 'après la visite',
  pool: 'après la visite',
  photos: 'sur le lien ou en présentation',
};

// Ce que rend la base pour la plateforme ; la page en tire le coût, le coût par mandat et la
// part du forfait.
export const PLATFORM_KEYS = [
  'comptes',
  'comptes_actifs',
  'cout_recherche_cents',
  'cout_ia_millicents',
] as const;

// Le plafond de recherche d'une agence qui n'en a pas posé (M100, `DEFAULT_MONTHLY_CAP_CENTS`).
export { DEFAULT_MONTHLY_CAP_CENTS as DEFAULT_SEARCH_CAP_CENTS } from '@/features/search-budget/services/budget';
