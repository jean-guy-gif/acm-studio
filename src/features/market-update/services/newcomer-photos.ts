import { DEMO_LISTING_HOST } from '@/features/demo/constants';

// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — les photos d'un nouveau venu, pour
// que le conseiller les fasse toutes défiler avant de le retenir ou de l'écarter, comme sur la
// carte de la recherche de concurrents. La proposition gardée sur le point n'en porte que quatre
// (son schéma, que le code d'avant relit aussi) ; ce que la recherche a dit du bien, gardé avec
// elle (`snapshot`, M101), les porte toutes (quarante au plus) : ce sont celles-là, en https
// seulement, sinon les quatre. Pur, il sert dans le navigateur.
export function newcomerPhotoUrls(candidate: {
  photoUrls: string[];
  snapshot?: unknown;
}): string[] {
  const snapshot = candidate.snapshot as { photoUrls?: unknown } | null | undefined;
  const fromSearch = Array.isArray(snapshot?.photoUrls)
    ? snapshot.photoUrls.filter(
        (url): url is string => typeof url === 'string' && url.startsWith('https://'),
      )
    : [];
  return fromSearch.length > candidate.photoUrls.length ? fromSearch : candidate.photoUrls;
}

// « Voir l'annonce » : l'annonce elle-même, dans un nouvel onglet — jamais une annonce de
// démonstration, qui ne mène à aucun portail : décidé par son hôte, comme la fiche complète
// (M114, M152 B). null : pas de lien.
export function newcomerListingLink(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    if (host === DEMO_LISTING_HOST || host.endsWith(`.${DEMO_LISTING_HOST}`)) return null;
    return url.href;
  } catch {
    return null;
  }
}
