import { describe, expect, it } from 'vitest';

import { openableListingUrl } from '@/lib/listing-link';

// Lot « Ouvrir l'annonce » (10/12) — l'adresse d'une annonce qu'un lien peut ouvrir : la même
// règle que « Voir l'annonce en ligne ↗ » de la fiche complète (M152 B).
describe('openableListingUrl', () => {
  it('garde une annonce de portail, en https ou http', () => {
    expect(openableListingUrl('https://www.seloger.com/annonces/achat/maison/vence-06/1.htm')).toBe(
      'https://www.seloger.com/annonces/achat/maison/vence-06/1.htm',
    );
    expect(openableListingUrl(' http://www.bienici.com/annonce/vente/nice/x ')).toBe(
      'http://www.bienici.com/annonce/vente/nice/x',
    );
  });

  it('jamais une annonce de démonstration, qui ne mène à aucun portail (M114)', () => {
    expect(openableListingUrl('https://annonces.demonstration.invalid/vence/ven-01')).toBeNull();
    expect(openableListingUrl('https://www.annonces.demonstration.invalid/x')).toBeNull();
  });

  it('jamais une forme douteuse', () => {
    expect(openableListingUrl('javascript:alert(1)')).toBeNull();
    expect(openableListingUrl('data:text/html,x')).toBeNull();
    expect(openableListingUrl('pas une adresse')).toBeNull();
    expect(openableListingUrl('')).toBeNull();
    expect(openableListingUrl(null)).toBeNull();
  });
});
