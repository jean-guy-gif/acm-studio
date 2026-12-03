import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

// Lot E (relecteur, 03/12) — une offre déjà faite est pour le conseiller seul (CLAUDE.md : distinguer
// ce que voit le vendeur) : elle ne passe ni au Live, ni dans la synthèse, l'Étude de marché ou un
// Point marché, ni devant l'acquéreur (présentation, dossier et son lien), ni par un lien public
// (offre signée, bon de visite). La garde du lot C, sur les mêmes pages, plus celles de l'acquéreur.
const SRC = join(process.cwd(), 'src');

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });

const LOT_E = /outside-offer|buyer_outside_offers|outsideOffer|OUTSIDE_OFFER|outsideId/;

describe('une offre déjà faite ne passe jamais côté client', () => {
  it('aucun code montré au vendeur ni à l’acquéreur ne la lit', () => {
    const CLIENT_SIDE = [
      join('features', 'live-seller'),
      join('features', 'seller-presentation'),
      join('features', 'seller-synthesis'),
      join('features', 'market-study'),
      join('features', 'market-update', 'components'),
      join('features', 'buyer-deck'),
      join('features', 'buyer-dossier'),
      join('features', 'buyer-presentation'),
      join('app', '(stage)'),
      join('app', '(print)'),
      join('app', 'synthese'),
      join('app', 'etude-de-marche'),
      join('app', 'point-marche'),
      join('app', 'dossier'),
      join('app', 'offre'),
      join('app', 'bon-de-visite'),
      join('app', '(protected)', 'live'),
    ];
    const read = CLIENT_SIDE.flatMap((dir) => files(join(SRC, dir)));
    expect(read.length).toBeGreaterThan(20);
    const offenders = read
      .filter((path) => LOT_E.test(readFileSync(path, 'utf8')))
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });

  it('les pages publiques de l’offre ne lisent pas les réponses de l’agence (où vivent les offres notées)', () => {
    const read = [join('app', 'offre'), join('app', 'bon-de-visite')].flatMap((dir) =>
      files(join(SRC, dir)),
    );
    const offenders = read
      .filter((path) =>
        /getAgencyOfferAnswers|getProjectOfferAnswers|readOfferAnswers/.test(
          readFileSync(path, 'utf8'),
        ),
      )
      .map((path) => relative(SRC, path));
    expect(offenders).toEqual([]);
  });
});
