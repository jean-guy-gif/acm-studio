'use server';

import { z } from 'zod';

import { placeCityKey } from '@/features/competitor-search/services/build-filtered-search-urls';
import { learnablePlaceId } from '@/features/competitor-search/services/learn-place-id';
import { geoProviderFor } from '@/features/competitor-search/services/geo-provider';
import { isUniqueCommuneName } from '@/features/competitor-search/services/unique-commune-name';
import { loadSearchCriteria } from '@/features/competitor-search/queries/load-search-criteria';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { reportServerError } from '@/lib/app-errors/report-server-error';

// Une recherche lue : l'adresse de l'onglet et les communes écrites sur ses cartes.
const readPageSchema = z.object({
  url: z.url().max(4000),
  cardCities: z.array(z.string().max(120).nullable()).max(200),
  // Lot J — l'identifiant écrit dans la page de commune de Green Acres ; sa forme est revalidée par
  // `learnablePlaceId`, qui ne le prend que pour un onglet de Green Acres.
  pagePlaceId: z.string().max(40).nullable().optional(),
});
const inputSchema = z.array(readPageSchema).max(20);

export type RememberPortalPlacesInput = z.infer<typeof inputSchema>;
export type RememberPortalPlacesResult = { ok: true; learned: string[] } | { ok: false };

// MISSION 69 — « ACM s'en souviendra » : après une lecture, on relève l'identifiant de commune
// dans l'adresse de chaque onglet SeLoger / M&A / Green Acres — ou, pour la page de commune de
// Green Acres, dans la page (lot J) —, et on le garde SI les cartes
// confirment la commune du bien (learnablePlaceId). La commune vient du bien vendeur, côté
// serveur — jamais du client. Écriture par service role (aucune écriture directe permise sur
// portal_place_ids), après vérification du dossier dans l'agence du conseiller.
// Un échec ici ne bloque jamais la lecture : on le journalise, l'écran continue.
export async function rememberPortalPlaces(
  projectId: string,
  pages: RememberPortalPlacesInput,
): Promise<RememberPortalPlacesResult> {
  const parsed = inputSchema.safeParse(pages);
  if (!parsed.success) {
    return { ok: false };
  }
  const loaded = await loadSearchCriteria(projectId);
  if (!loaded.ok) {
    return { ok: false };
  }
  const { criteria, profileId, agencyId } = loaded;
  const cityKey = placeCityKey(criteria.city, criteria.postalCode);
  if (cityKey == null) {
    return { ok: true, learned: [] }; // sans code postal, rien n'est appris (homonymes)
  }

  // Lot J — un identifiant lu dans la page de commune de Green Acres ne s'apprend que pour un nom
  // qu'une seule commune de France porte, dans le département du bien : le référentiel n'est
  // interrogé que si une telle page a été lue.
  const learned = parsed.data.map((page) => ({
    page,
    found: learnablePlaceId(page.url, page.cardCities, criteria.city, page.pagePlaceId),
  }));
  const pageUnique = learned.some((entry) => entry.found?.fromPage)
    ? isUniqueCommuneName(
        await (await geoProviderFor(agencyId)).fetchCommunes({ name: criteria.city }),
        criteria.city,
        criteria.postalCode,
      )
    : false;
  const candidates = learned.flatMap(({ page, found }) => {
    return found == null || (found.fromPage && !pageUnique)
      ? []
      : [
          {
            portal: found.portal,
            city_key: cityKey,
            city_label: criteria.city,
            place_id: found.placeId,
            source_url: page.url,
            learned_by: profileId,
            updated_at: new Date().toISOString(),
          },
        ];
  });
  // Un seul identifiant par portail et par lecture (un upsert ne touche pas deux fois la même
  // ligne) ; deux onglets du même portail en désaccord n'apprennent rien.
  const rows = candidates.filter(
    (row) =>
      !candidates.some((other) => other.portal === row.portal && other.place_id !== row.place_id) &&
      candidates.find((other) => other.portal === row.portal) === row,
  );
  if (rows.length === 0) {
    return { ok: true, learned: [] };
  }

  try {
    const admin = createServiceRoleClient();
    const { error } = await admin
      .from('portal_place_ids')
      .upsert(rows, { onConflict: 'portal,city_key' });
    if (error) {
      await reportServerError('rememberPortalPlaces', error);
      return { ok: false };
    }
  } catch (error) {
    await reportServerError('rememberPortalPlaces', error);
    return { ok: false };
  }
  return { ok: true, learned: rows.map((row) => row.portal) };
}
