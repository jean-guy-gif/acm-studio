// Lot L — le pilotage des opérateurs. Ce que rend la base, et rien d'autre : des agences (leur nom
// et leurs plafonds d'aujourd'hui) et des compteurs par agence et par mois. Jamais une ligne de
// dossier, un nom de client, un identifiant de dossier ou de fiche (`pilotage_counts`, migration
// 20261222090000).

export type PilotageAgency = {
  id: string;
  name: string;
  // Nuls quand ils ne sont pas posés : le plafond de recherche par défaut s'applique, et l'IA est
  // fermée (M100, M151).
  searchCapCents: number | null;
  aiCapCents: number | null;
};

export type PilotageCount = {
  section: string;
  indicator: string;
  // Nul : le total de toutes les agences.
  agencyId: string | null;
  // « 2026-12 », le mois civil de Paris.
  month: string;
  // Nulle sous le seuil (une médiane, une moyenne ou une part sur moins de trois faits).
  value: number | null;
  sample: number;
};

export type PilotageRead = { agencies: PilotageAgency[]; counts: PilotageCount[] };
