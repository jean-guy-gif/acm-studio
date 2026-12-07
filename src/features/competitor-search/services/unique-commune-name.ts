import type { GeoCommune } from '@/features/competitor-search/services/resolve-insee-code';
import { normalizeCommuneName } from '@/features/competitor-search/utils/commune-name';

// Lot J (relecteur, 07/12) — la page de commune de Green Acres (`/immobilier/gourdon`) ne dit pas
// le département dans son adresse, et ses cartes ne se comparent qu'au nom : pour une commune
// homonyme (Gourdon, Castillon, Aspremont, Le Broc, Saint-Jeannet…), l'identifiant d'une autre
// commune pourrait s'apprendre sous la clé du bien, dans une table commune à toutes les agences
// (M69). L'identifiant lu dans la page ne s'apprend donc que pour un nom qu'une seule commune de
// France porte, dans le département du bien, d'après le référentiel (geo.api.gouv.fr, ses
// « communes qui portent un nom ») ; un référentiel muet (`null`) n'est jamais lu comme « aucun
// homonyme » (M98). Une homonyme s'apprend comme avant, par une recherche faite à la main.

// Le département d'une commune, d'après son code INSEE : « 06 », « 2A » et « 2B » (la Corse, « 20 »
// dans les codes postaux), « 971 » outre-mer.
function inseeDepartment(code: string): string {
  if (/^97\d/.test(code)) return code.slice(0, 3);
  const two = code.slice(0, 2).toUpperCase();
  return two === '2A' || two === '2B' ? '20' : two;
}

function postalDepartment(postalCode: string): string {
  return postalCode.startsWith('97') ? postalCode.slice(0, 3) : postalCode.slice(0, 2);
}

export function isUniqueCommuneName(
  communes: readonly GeoCommune[] | null,
  city: string,
  postalCode: string | null,
): boolean {
  if (communes == null) return false;
  const postal = postalCode?.trim() ?? '';
  if (!/^\d{5}$/.test(postal)) return false;
  const name = normalizeCommuneName(city);
  if (name === '') return false;
  const same = communes.filter((commune) => normalizeCommuneName(commune.nom) === name);
  return same.length === 1 && inseeDepartment(same[0]!.code) === postalDepartment(postal);
}
