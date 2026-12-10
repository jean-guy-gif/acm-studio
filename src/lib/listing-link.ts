import { DEMO_LISTING_HOST } from '@/features/demo/constants';

// L'adresse d'une annonce qu'un lien peut ouvrir, sinon null : une adresse http(s) qui mène à un
// portail, jamais celle d'une annonce de démonstration, qui ne se résout pas (M114). Mission 152 B
// (« Voir l'annonce en ligne ↗ » de la fiche complète) ; lot « Ouvrir l'annonce depuis la
// Prospection » (10/12).
export function openableListingUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase();
    if (host === DEMO_LISTING_HOST || host.endsWith(`.${DEMO_LISTING_HOST}`)) return null;
    return url.href;
  } catch {
    return null;
  }
}
