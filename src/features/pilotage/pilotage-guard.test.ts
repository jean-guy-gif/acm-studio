import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { NO_REASONS } from '@/features/buyer-deck/types';
import { VISIT_TAGS } from '@/features/buyer-messages/templates/types';
import {
  COUNTED_SECTIONS,
  PLATFORM_KEYS,
  REFUSAL_KEYS,
} from '@/features/pilotage/services/indicators';

// Lot L — « Ne donne aux opérateurs aucun accès aux dossiers des agences : des compteurs
// seulement » (Jean-Guy, 09/12). Une liste d'autorisation, pas d'exclusion (M51) : le code du
// pilotage ne lit AUCUNE table ; il n'appelle que les deux fonctions qui comptent ; un seul de ses
// fichiers tient la clé de service ; la page et l'export passent le garde des opérateurs d'abord.

const ROOTS = ['src/features/pilotage', 'src/app/(protected)/pilotage'];
const MIGRATION = 'supabase/migrations/20261222090000_pilotage.sql';

function sources(): { path: string; text: string }[] {
  return ROOTS.flatMap((root) =>
    (readdirSync(root, { recursive: true }) as string[])
      .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file))
      .map((file) => {
        const path = join(root, file);
        return { path, text: readFileSync(path, 'utf8') };
      }),
  );
}

describe('le pilotage ne lit que des compteurs', () => {
  const files = sources();

  it('il y a bien du code à garder', () => {
    expect(files.map((file) => file.path)).toEqual(
      expect.arrayContaining([
        join('src/features/pilotage', 'queries/get-pilotage.ts'),
        join('src/app/(protected)/pilotage', 'page.tsx'),
        join('src/app/(protected)/pilotage', 'export/route.ts'),
      ]),
    );
  });

  it('aucune lecture de table, aucun stockage', () => {
    for (const file of files) {
      expect(file.text, file.path).not.toMatch(/\.from\(/);
      expect(file.text, file.path).not.toMatch(/\.storage\b/);
    }
  });

  it('seulement les deux fonctions du pilotage', () => {
    const called = files.flatMap((file) =>
      [...file.text.matchAll(/\.rpc\(\s*'([a-z_]+)'/g)].map((match) => match[1]),
    );
    expect(new Set(called)).toEqual(new Set(['pilotage_counted_agencies', 'pilotage_counts']));
    for (const file of files) {
      const calls = file.text.match(/\.rpc\(/g)?.length ?? 0;
      const named = file.text.match(/\.rpc\(\s*'pilotage_(counted_agencies|counts)'/g)?.length ?? 0;
      expect(calls, file.path).toBe(named);
    }
  });

  // Une liste d'autorisation des imports : une requête d'une autre feature (qui lirait une table)
  // n'entre pas par un import.
  it('le pilotage n’importe que ce qui ne lit rien', () => {
    const allowed = [
      /^@\/features\/pilotage\//,
      /^@\/features\/operations\/services\/require-operator$/,
      /^@\/features\/search-budget\/services\/budget$/,
      /^@\/features\/expert-mode\/services\/comparison-csv$/,
      /^@\/lib\/format$/,
      /^@\/lib\/app-errors\/report-server-error$/,
      /^@\/lib\/supabase\/service-role$/,
      /^@\/components\/ui\/styles$/,
      /^next\/(link|navigation)$/,
      /^server-only$/,
    ];
    for (const file of files) {
      for (const match of file.text.matchAll(/(?:from|import)\s+'([^']+)'/g)) {
        expect(
          allowed.some((rule) => rule.test(match[1])),
          `${file.path} importe ${match[1]}`,
        ).toBe(true);
      }
    }
  });

  it('un seul fichier tient la clé de service', () => {
    const holders = files
      .filter((file) => /createServiceRoleClient|service-role/.test(file.text))
      .map((file) => file.path);
    expect(holders).toEqual([join('src/features/pilotage', 'queries/get-pilotage.ts')]);
  });

  it('la page et l’export passent le garde des opérateurs avant de lire', () => {
    for (const path of [
      join('src/app/(protected)/pilotage', 'page.tsx'),
      join('src/app/(protected)/pilotage', 'export/route.ts'),
    ]) {
      const text = readFileSync(path, 'utf8');
      const guard = text.indexOf('await requireOperator()');
      const read = text.indexOf('await getPilotage(');
      expect(guard, path).toBeGreaterThan(-1);
      expect(read, path).toBeGreaterThan(guard);
      expect(text.slice(guard, read), path).toMatch(/notFound\(\)|status: 404/);
    }
  });
});

describe('les clés de la page sont celles de la base', () => {
  const sql = readFileSync(MIGRATION, 'utf8');

  it('chaque compteur lu par la page est écrit dans la migration', () => {
    for (const section of COUNTED_SECTIONS) {
      for (const indicator of section.indicators) {
        // Un taux se calcule sur deux comptes de la base (lot L3).
        const keys = indicator.rate
          ? [indicator.rate.numerator, indicator.rate.denominator]
          : [indicator.key];
        for (const key of keys) expect(sql, `${section.key}.${key}`).toContain(`'${key}'`);
      }
    }
    for (const key of PLATFORM_KEYS) expect(sql, key).toContain(`'${key}'`);
  });

  it('les raisons de refus : celles d’un « Pas pour moi » et celles d’une visite', () => {
    expect(new Set(REFUSAL_KEYS)).toEqual(new Set([...NO_REASONS, ...VISIT_TAGS]));
  });
});
