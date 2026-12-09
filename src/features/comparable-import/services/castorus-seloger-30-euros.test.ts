import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { extractHtml } from '@/features/comparable-import/extractors/html-extractor';
import { extractListingData } from '@/features/comparable-import/services/extract-listing-data';
import { normalizeListingData } from '@/features/comparable-import/services/normalize-listing-data';
import { withoutInjectedWidgets } from '@/features/comparable-import/utils/without-injected-widgets';

// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — trois concurrents SeLoger relus à
// 30 € (les 23/11, 25/11 et 02/12), leurs constats datés aussi. Les 30 € ne sont pas ceux de
// SeLoger : c'est l'abonnement Premium de Castorus (« "prix":"30€/mois" »), l'extension
// d'historique des prix installée dans le Chrome de Jean-Guy, qui injecte son bloc dans chaque
// annonce. Sur ces trois lectures, la page du portail ne donnait aucun prix à elle (ni titre, ni
// prix au m², ni date) et le lecteur générique « prix … € » a pris celui de Castorus. Relevé et
// reproduit le 09/12 sur des pièces réelles (voir l'en-tête des deux fixtures).

const FIXTURES = join(process.cwd(), 'src/features/comparable-import/extractors/__fixtures__');
const fixture = (name: string) => readFileSync(join(FIXTURES, name), 'utf8');
const widget = () =>
  fixture('castorus-widget-le-thoronet.html')
    .replace(/<!--[\s\S]*?-->\s*/, '')
    .trim();

const CAGNES =
  'https://www.seloger.com/annonce/achat/provence-alpes-cote-d-azur/alpes-maritimes-06/cagnes-sur-mer-06800/26YP2FGW5U1H';
const VILLENEUVE =
  'https://www.seloger.com/annonce/achat/provence-alpes-cote-d-azur/alpes-maritimes-06/villeneuve-loubet-06270/26ZEJMLWB13Y';

const read = (html: string, url: string) =>
  normalizeListingData(extractListingData(html, url), url, 'SeLoger');

describe('les 30 € de SeLoger : le bloc de Castorus n’est jamais l’annonce', () => {
  it('le bloc de Castorus porte son abonnement, « 30€/mois », là où le lecteur générique le prenait', () => {
    expect(widget()).toContain('prix&quot;:&quot;30€/mois');
    expect(widget()).toContain('<castorus-webcomponent');
  });

  it('une annonce SeLoger sans prix du portail, Castorus injecté : aucun prix, jamais 30 €', () => {
    const { data, implausiblePrice } = read(
      fixture('seloger-sans-prix-avec-castorus.html'),
      CAGNES,
    );
    // Avant la correction : 30, sans prix au m² ni date — ce qu'ont écrit les trois constats.
    expect(data.price).toBeNull();
    expect(implausiblePrice).toBeNull();
    expect(data.portalPricePerSquareMeter).toBeNull();
    expect(data.listingPublishedAt).toBeNull();
  });

  it('une vraie annonce SeLoger, Castorus injecté dans sa description : la page lue comme sans lui', () => {
    const page = fixture('seloger-villeneuve-loubet.html');
    const injected = page.replace(
      /(<section class="css-13o7eu2 Section Description"[^>]*>)/,
      `$1${widget()}`,
    );
    expect(injected).not.toBe(page);
    const withCastorus = read(injected, VILLENEUVE);
    expect(withCastorus.data.price).toBe(365000);
    expect(withCastorus.data).toEqual(read(page, VILLENEUVE).data);
  });

  it('le composant injecté est retiré avant toute lecture, le reste de la page est intact', () => {
    const html = `<main><p>Prix : 365 000 €</p>${widget()}</main>`;
    const cleaned = withoutInjectedWidgets(html);
    expect(cleaned).not.toContain('castorus-webcomponent');
    expect(cleaned).not.toContain('30€');
    expect(cleaned.startsWith('<main><p>Prix : 365 000 €</p>')).toBe(true);
    expect(cleaned.endsWith('</main>')).toBe(true);
    expect(withoutInjectedWidgets('<main>rien</main>')).toBe('<main>rien</main>');
  });

  it('le lecteur générique ne prend jamais un montant par mois', () => {
    expect(extractHtml(widget()).price).toBeUndefined();
    expect(extractHtml('<p>Prix : 2 452 € par mois</p>').price).toBeUndefined();
    expect(extractHtml('<p>Prix : 1 200 €/mois</p>').price).toBeUndefined();
    expect(extractHtml('<p>Prix : 365 000 €</p>').price).toBe(365000);
  });
});
