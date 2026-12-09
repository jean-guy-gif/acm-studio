import { NAV_ITEMS, isNavItemActive } from '@/features/workspace-mode/services/workspace-mode';

// Lot « Icône » (Jean-Guy, 09/12) — l'icône de l'onglet du navigateur suit l'entrée du menu qui est
// surlignée (`isNavItemActive`, la règle même du menu) : la maison et le cœur pour « Acquéreurs »,
// la maison et la sonnette pour « Prospection », la maison et le curseur de prix partout ailleurs
// (Aujourd'hui, Vendeurs, Visites, la connexion, les liens publics). Les fichiers sont ceux validés
// par Jean-Guy (`missions/maquettes/lot-icone/`), copiés tels quels dans `public/`. Le
// `favicon.ico` y est aussi, servi à `/favicon.ico` pour qui le demande sans lire la page, mais
// jamais déclaré : un seul lien d'icône par page, celui de la rubrique.

export type TabIcon = 'sellers' | 'buyers' | 'prospecting';

const ICON_FILES: Record<TabIcon, string> = {
  sellers: '/icon.png',
  buyers: '/icon-acquereurs.png',
  prospecting: '/icon-prospection.png',
};

// Un lien d'icône, tel que les métadonnées de Next.js le déclarent.
type IconLink = { url: string; type: string; sizes: string };

// L'écran d'accueil du téléphone garde l'icône Vendeurs, partout.
const APPLE_ICON = '/apple-icon.png';

// Les entrées du menu qui ont leur propre icône.
const NAV_ICON_TAB: Partial<Record<string, TabIcon>> = {
  buyers: 'buyers',
  prospecting: 'prospecting',
};

export function tabIconFor(pathname: string): TabIcon {
  const active = NAV_ITEMS.find((item) => isNavItemActive(item, pathname));
  return (active && NAV_ICON_TAB[active.icon]) ?? 'sellers';
}

// Les icônes d'une rubrique, dans les métadonnées de son segment (le segment le plus profond
// remplace celles du dessus, à l'ouverture comme en passant d'une rubrique à l'autre par le menu).
export function tabIconMetadata(icon: TabIcon): { icon: IconLink[]; apple: IconLink[] } {
  return {
    icon: [{ url: ICON_FILES[icon], type: 'image/png', sizes: '192x192' }],
    apple: [{ url: APPLE_ICON, type: 'image/png', sizes: '180x180' }],
  };
}
