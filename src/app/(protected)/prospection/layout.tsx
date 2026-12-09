import type { Metadata } from 'next';

import { tabIconMetadata } from '@/features/workspace-mode/services/tab-icon';

// Lot « Icône » (09/12) — l'onglet du navigateur prend l'icône de la rubrique surlignée au menu.
export const metadata: Metadata = { icons: tabIconMetadata('prospecting') };

export default function TabIconLayout({ children }: { children: React.ReactNode }) {
  return children;
}
