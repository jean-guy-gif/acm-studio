import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/competitor-locator/actions/confirm-competitor-address', () => ({
  confirmCompetitorAddress: async () => ({ ok: true }),
}));
vi.mock('@/features/buyer-prospecting/actions/buyer-prospect-actions', () => ({
  confirmBuyerProspectAddress: async () => ({ ok: true }),
}));

import {
  ConfirmAddressActions,
  LocatorMessage,
} from '@/features/competitor-locator/components/confirm-address-actions';

const LISTING = 'https://www.seloger.com/annonces/achat/maison/vence-06/250000001.htm';
const UNKNOWN = 'Ce bien n’est pas dans le Localisateur : ouvrez d’abord son annonce.';

const actions = (listingUrl: string | null, confirmed = false) =>
  renderToStaticMarkup(
    createElement(ConfirmAddressActions, {
      projectId: 'p1',
      competitorId: 'c1',
      listingUrl,
      canAccept: false,
      confirmed,
    }),
  );

// Lot « Ouvrir l'annonce depuis la Prospection » (constat de Jean-Guy, 10/12) — une adresse à
// confirmer : le conseiller ouvre l'annonce lui-même, pour que le Localisateur la connaisse.
describe('« Ouvrir l’annonce » à côté de « Localiser moi-même »', () => {
  it('une annonce, une adresse non confirmée : le lien, dans un nouvel onglet, sans référent', () => {
    const html = actions(LISTING);
    expect(html).toContain('Localiser moi-même');
    expect(html).toContain('Saisir l’adresse');
    expect(html).toContain('Ouvrir l’annonce');
    expect(html).toContain(`href="${LISTING}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('referrerPolicy="no-referrer"');
    // Le lien vient après « Localiser moi-même », dans la même rangée.
    expect(html.indexOf('Ouvrir l’annonce')).toBeGreaterThan(html.indexOf('Localiser moi-même'));
  });

  it('pas de lien sans annonce, ni pour une adresse confirmée, ni pour une annonce de démonstration', () => {
    expect(actions(null)).not.toContain('Ouvrir l’annonce');
    expect(actions(LISTING, true)).not.toContain('Ouvrir l’annonce');
    expect(actions('https://annonces.demonstration.invalid/vence/ven-01')).not.toContain(
      'Ouvrir l’annonce',
    );
    expect(actions('javascript:alert(1)')).not.toContain('Ouvrir l’annonce');
  });

  it('le Localisateur ne connaît pas le bien : sa phrase reste, le lien juste dessous', () => {
    const html = renderToStaticMarkup(
      createElement(LocatorMessage, { message: UNKNOWN, listingHref: LISTING }),
    );
    expect(html).toContain(UNKNOWN.replace(/’/g, '’'));
    expect(html.indexOf('Ouvrir l’annonce')).toBeGreaterThan(html.indexOf('Localisateur'));
    expect(html).toContain('rel="noopener noreferrer"');
    // Une autre phrase (une saisie refusée) n'appelle pas le lien.
    const other = renderToStaticMarkup(
      createElement(LocatorMessage, { message: 'Commune introuvable.', listingHref: null }),
    );
    expect(other).not.toContain('Ouvrir l’annonce');
  });
});
