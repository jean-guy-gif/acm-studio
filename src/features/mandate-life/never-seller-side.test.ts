import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

// Lot C (relecteur, 03/12) — la vie du mandat est pour le conseiller seul (CLAUDE.md : distinguer ce
// que voit le vendeur) : la fin du mandat, les avenants, le compromis et la vente ne passent ni au
// Live, ni dans la synthèse, ni dans l'Étude de marché, ni dans un Point marché écrit, ni par un lien
// public. Seule exception, la question 15 : le PROCHAIN Point marché pose « Votre prix » au prix du
// mandat après avenant (`write-market-update.ts`, côté conseiller, qui écrit le point).
const SRC = join(process.cwd(), 'src');

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });

const LOT_C =
  /mandate-life|mandate_price_amendments|mandate_ends_on|mandate_tacit_renewal|compromise_signed_on|deed_planned_on|deed_signed_on|sale_price|sale_buyer_origin|compromise_buyer_id|mandate_ended_on|amendedPrice|mandatePrice\b|\.life\b/;

describe('la vie du mandat ne passe jamais côté vendeur', () => {
  it('aucun code montré au vendeur ne la lit', () => {
    const SELLER_SIDE = [
      join('features', 'live-seller'),
      join('features', 'seller-presentation'),
      join('features', 'seller-synthesis'),
      join('features', 'market-study'),
      join('features', 'market-update', 'components'),
      join('app', '(stage)'),
      join('app', '(print)'),
      join('app', 'synthese'),
      join('app', 'etude-de-marche'),
      join('app', 'point-marche'),
      join('app', 'dossier'),
      join('app', '(protected)', 'live'),
    ];
    const read = SELLER_SIDE.flatMap((dir) => files(join(SRC, dir)));
    expect(read.length).toBeGreaterThan(20);
    const offenders = read
      .filter((path) => LOT_C.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });

  it('le Point marché écrit ne garde que « Votre prix », jamais un fait du mandat', () => {
    const writer = readFileSync(
      join(SRC, 'features', 'market-update', 'services', 'write-market-update.ts'),
      'utf8',
    );
    // Le seul passage : le prix du mandat après avenant, sous le nom du prix convenu.
    expect(writer).toMatch(/agreedPrice: amendedPrice\(/);
    expect(writer).not.toMatch(
      /compromise_signed_on|deed_planned_on|deed_signed_on|sale_price|mandate_ends_on|mandate_ended_on/,
    );
  });
});
