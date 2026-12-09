import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { tabIconFor, tabIconMetadata } from '@/features/workspace-mode/services/tab-icon';

// Lot « Icône » (Jean-Guy, 09/12) — l'icône de l'onglet suit l'entrée du menu qui est surlignée.

const ROOT = process.cwd();

describe('l’icône de l’onglet', () => {
  it('suit l’entrée du menu surlignée : Acquéreurs, Prospection, sinon Vendeurs', () => {
    for (const path of [
      '/acquereurs',
      '/acquereurs/nouveau',
      '/acquereurs/proposer',
      '/acquereurs/rapprochement',
      '/acquereurs/0c5a/biens-ideaux',
      '/acquereurs/0c5a/dossier',
      '/acquereurs/courrier/0c5a',
    ]) {
      expect(tabIconFor(path), path).toBe('buyers');
    }
    for (const path of ['/prospection', '/prospection/tournee', '/prospection/courriers']) {
      expect(tabIconFor(path), path).toBe('prospecting');
    }
    for (const path of [
      '/',
      '/aujourdhui',
      '/vendeurs',
      '/builder',
      '/builder/0c5a/comparables',
      '/live',
      '/suivi',
      '/visites',
      '/login',
      '/dossier/abc',
      '/synthese/abc',
      '/point-marche/abc',
      '/acquereursx',
      '/bienvenue',
    ]) {
      expect(tabIconFor(path), path).toBe('sellers');
    }
  });

  it('un seul lien d’icône par rubrique, l’écran d’accueil du téléphone en Vendeurs', () => {
    expect(tabIconMetadata('buyers')).toEqual({
      icon: [{ url: '/icon-acquereurs.png', type: 'image/png', sizes: '192x192' }],
      apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '180x180' }],
    });
    expect(tabIconMetadata('sellers').icon).toEqual([
      { url: '/icon.png', type: 'image/png', sizes: '192x192' },
    ]);
    expect(tabIconMetadata('prospecting').icon).toEqual([
      { url: '/icon-prospection.png', type: 'image/png', sizes: '192x192' },
    ]);
  });

  it('les fichiers sont ceux validés par Jean-Guy, tels quels ; plus le favicon de Next.js', () => {
    for (const file of [
      'icon.png',
      'icon-acquereurs.png',
      'icon-prospection.png',
      'apple-icon.png',
      'favicon.ico',
    ]) {
      expect(
        readFileSync(join(ROOT, 'public', file)).equals(
          readFileSync(join(ROOT, 'missions/maquettes/lot-icone', file)),
        ),
        file,
      ).toBe(true);
    }
    expect(existsSync(join(ROOT, 'src/app/favicon.ico'))).toBe(false);
    // Aucune icône par convention de fichiers dans `src/app` : elle ajouterait un second lien.
    expect(
      readdirSync(join(ROOT, 'src/app')).filter((name) =>
        /^(icon|apple-icon|favicon)\./.test(name),
      ),
    ).toEqual([]);
  });

  it('chaque dossier « acquereurs » ou « prospection » d’un groupe de pages porte l’icône de sa rubrique', () => {
    const app = join(ROOT, 'src/app');
    const groups = readdirSync(app).filter((name) => /^\(.+\)$/.test(name));
    let checked = 0;
    for (const group of groups) {
      for (const [folder, icon] of [
        ['acquereurs', 'buyers'],
        ['prospection', 'prospecting'],
      ] as const) {
        const dir = join(app, group, folder);
        if (!existsSync(dir)) continue;
        const layout = readFileSync(join(dir, 'layout.tsx'), 'utf8');
        expect(layout, `${group}/${folder}`).toContain(`tabIconMetadata('${icon}')`);
        checked += 1;
      }
    }
    expect(checked).toBe(4);
    expect(readFileSync(join(app, 'layout.tsx'), 'utf8')).toContain("tabIconMetadata('sellers')");
  });
});
