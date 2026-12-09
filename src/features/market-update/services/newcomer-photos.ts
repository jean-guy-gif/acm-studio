// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — les photos d'un nouveau venu, pour
// que le conseiller les fasse toutes défiler avant de le retenir ou de l'écarter, comme sur la
// carte de la recherche de concurrents. La proposition gardée sur le point n'en porte que quatre
// (son schéma, que le code d'avant relit aussi) ; ce que la recherche a dit du bien, gardé avec
// elle (`snapshot`, M101), les porte toutes (quarante au plus) : ce sont celles-là, en https
// seulement, sinon les quatre. Pur, sans dépendance : il sert dans le navigateur.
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
