import { DEMO_PHOTOS_PATH } from '@/features/demo/constants';

// Mission 120 B (reprise R3 de la partie A) — une photo de la démonstration est servie par
// l'application elle-même (`/demo/photos/…`), mais elle est enregistrée en adresse absolue, comme
// une photo de portail (M114). Enregistrée depuis l'essai, protégé, elle ne s'ouvrait pas en
// production. À l'affichage, une telle adresse redevient un chemin de l'hôte qui sert la page ;
// toute autre adresse passe telle quelle (une photo de portail n'est jamais réécrite).
// Mission 155 — une photo peut vivre dans le dossier de son bien (« mandat-mougins-villa/01-facade.jpg ») :
// un seul niveau, aucun point hors de « .jpg », donc aucun chemin qui remonte.
const DEMO_PHOTO_PATH = new RegExp(`^${DEMO_PHOTOS_PATH}/((?:[a-z0-9-]+/)?[a-z0-9-]+\\.jpg)$`);

// Bascule des liens (10/12) — le nom de domaine d'ACM Studio : depuis que `NEXT_PUBLIC_SITE_URL`
// le porte, la démo enregistre ses photos sous cet hôte ; l'ancienne adresse (`*.vercel.app`)
// les ramène aussi à son propre hôte.
const isAppHost = (hostname: string): boolean =>
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === 'acm.myacademia.ai' ||
  hostname.endsWith('.vercel.app');

// Le nom de fichier d'une photo de démonstration servie par l'application, sinon null : un chemin
// relatif, ou une adresse absolue d'un hôte de l'application (travail, essai, production, local).
export function servedDemoPhotoFile(rawUrl: string, ownHost?: string | null): string | null {
  if (rawUrl.startsWith('/')) {
    return rawUrl.match(DEMO_PHOTO_PATH)?.[1] ?? null;
  }
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!isAppHost(url.hostname) && url.host !== ownHost) return null;
    if (url.search || url.hash) return null;
    return url.pathname.match(DEMO_PHOTO_PATH)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function displayPhotoUrl(rawUrl: string): string;
export function displayPhotoUrl(rawUrl: string | null): string | null;
export function displayPhotoUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return rawUrl;
  const file = servedDemoPhotoFile(rawUrl);
  return file ? `${DEMO_PHOTOS_PATH}/${file}` : rawUrl;
}

// Lancement, mission 11 — l'identité d'une photo d'un écran à l'autre. Une photo du stockage a un
// lien signé, refait à chaque rendu du serveur : seul son jeton change. Une liste qui prenait
// l'adresse entière pour clé remontait donc chaque image à chaque réponse de l'acquéreur, et les
// photos du mandat disparaissaient une à trois secondes, devant lui. Sans son jeton, la clé ne
// bouge plus : l'image reste à l'écran pendant que la nouvelle adresse se charge. Une photo de
// portail garde son adresse entière pour clé (ses paramètres peuvent distinguer deux photos).
const SIGNED_PHOTO_PATH = '/storage/v1/object/sign/';

export function photoKey(rawUrl: string): string {
  const at = rawUrl.indexOf('?');
  return at > 0 && rawUrl.includes(SIGNED_PHOTO_PATH) ? rawUrl.slice(0, at) : rawUrl;
}
