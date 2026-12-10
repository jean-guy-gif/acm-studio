import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { MarketStudyDocument } from '@/features/market-study/components/market-study-document';
import {
  buildMarketStudy,
  type MarketStudyCompetitorRow,
  type MarketStudyInput,
} from '@/features/market-study/services/build-market-study';
import {
  cardHeight,
  closestSales,
  packCards,
  rankingChunks,
  rankingPages,
  studyCivility,
  studyKind,
} from '@/features/market-study/services/study-story';
import type { StudyCard } from '@/features/market-study/types';
import {
  NEIGHBOURHOOD_BLOCK_KEYS,
  parseNeighbourhoodBlocks,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import { ENGLISH_STUDY } from '@/lib/client-texts/study-en';
import { FRENCH_STUDY } from '@/lib/client-texts/study-fr';
import type { StudyKind, StudyTexts } from '@/lib/client-texts/study-types';
import clientView from '@/test-fixtures/academia-vue-bien-client.json';

// Mission 163 A — l'Étude en fil conducteur (maquette M163-fil-conducteur) : les pages dans l'ordre,
// les titres-conclusions composés depuis les chiffres, un chapitre sans données qui disparaît du
// résumé et de la numérotation, et des avis qui ne disent que ce que portent les chiffres.

const MADE_AT = '2026-11-19T10:00:00.000Z';

function competitor(
  id: string,
  order: number,
  price: number,
  extra: Partial<MarketStudyCompetitorRow> = {},
): MarketStudyCompetitorRow {
  return {
    id,
    price,
    property_type: 'house',
    rooms_count: 5,
    bedrooms_count: 3,
    surface_area: 135,
    city: 'Vence',
    district: 'Les Collines',
    display_order: order,
    created_at: '2026-10-01T09:00:00.000Z',
    energy_rating: 'C',
    ges_rating: null,
    general_condition: null,
    outdoor_spaces: ['garden'],
    parking_types: [],
    exposure: 'south',
    photo_urls: [`https://cdn.portail.test/${id}.jpg`],
    price_drop_amount: null,
    price_drop_percentage: null,
    days_on_market: null,
    listing_published_at: '2026-10-15T00:00:00.000Z',
    listing_gone_at: null,
    synthesis_hide_photo: false,
    ...extra,
  };
}

const quartier = {
  blocks: parseNeighbourhoodBlocks(clientView)!,
  keys: [...NEIGHBOURHOOD_BLOCK_KEYS],
  takenAt: '2026-11-17T18:00:00Z',
};

function input(extra: Partial<MarketStudyInput> = {}): MarketStudyInput {
  return {
    madeAt: MADE_AT,
    sellerName: 'Mme Garcia',
    property: {
      property_type: 'Maison',
      city: 'Vence',
      district: 'Les Collines',
      surface_area: 135,
      land_area: 900,
      rooms_count: 5,
      bedrooms_count: 3,
      energy_rating: 'C',
      ges_rating: null,
      general_condition: null,
      outdoor_spaces: ['garden'],
      parking_types: [],
      exposure: 'south',
    },
    coverPhotoUrl: null,
    competitors: [
      competitor('c1', 0, 740000, { exposure: 'south_east' }),
      competitor('c2', 1, 729000, { surface_area: 142, exposure: 'south_west' }),
      competitor('c3', 2, 749000),
      competitor('c4', 3, 715000, { surface_area: 130 }),
      competitor('c5', 4, 760000, { surface_area: 150 }),
    ],
    studyPrice: { amount: 745000, proposed: false },
    agency: {
      name: 'Agence Horizon Côte d’Azur',
      logoUrl: null,
      postalAddress: '70 rue du Bonheur, 06140 Vence',
      professionalCard: 'CPI 0000 0000 000 000 000',
      professionalCardIssuer: 'CCI Nice Côte d’Azur',
      financialGuarantee: null,
      advisorName: 'Claire Dumas',
      advisorPhone: '06 39 98 00 01',
      advisorEmail: 'claire.dumas@example.com',
      advisorPhotoUrl: null,
      advisorQr: null,
    },
    brandDeclarations: '',
    quartier,
    ...extra,
  };
}

const plain = (text: string) => text.replace(/[  ]/g, ' ');

describe('le fil de l’Étude : les pages dans l’ordre', () => {
  it('couverture, résumé, biens en vente, ventes, prix, une page par bloc du quartier, la suite', () => {
    const study = buildMarketStudy(input());
    const story = study.story;
    expect(story.competitors?.pages.map((page) => page.length)).toEqual([3, 2]);
    expect(story.competitors?.band.number).toBe('01');
    expect(story.sales?.band.number).toBe('02');
    expect(story.ranking?.band.number).toBe('03');
    // Lot « Quartier » — une page entière par bloc qui a quelque chose à montrer, dans l'ordre, puis
    // la page « en bref » (les habitants, la copropriété) ; chacune son numéro, à la suite
    // (corrections du 10/12).
    expect(story.quartier?.pages.map((page) => page.block)).toEqual([
      'permis',
      'risques',
      'urbanisme',
      'en-bref',
    ]);
    expect(story.quartier?.pages.map((page) => page.band.number)).toEqual(['04', '05', '06', '07']);
    // La place du prix en tête du résumé, encadrée à la couleur de son tiers.
    // Les renvois du résumé suivent les pages imprimées (`study-print.test.ts`).
    expect(story.summary.items.map((item) => [item.chapter, item.tier])).toEqual([
      ['ranking', 'orange'],
      ['competitors', null],
      ['sales', null],
      ['quartier', null],
    ]);
    expect(story.summary.items.every((item) => /^page \d+$/.test(item.page))).toBe(true);
    expect(story.summary.title).toBe('Quatre choses que cette étude vous apprend sur votre maison');
    expect(story.summary.kpis.map((kpi) => [kpi.value, kpi.sup, kpi.rest])).toEqual([
      ['5', null, null],
      ['11', null, null],
      ['4', 'e', 'sur 6'],
      // Correctifs 163 — plus le nombre de sources : la moitié des maisons en vente attendent un
      // acheteur depuis au moins 35 jours (annonces du 15/10, étude du 19/11).
      ['35', null, 'jours'],
    ]);

    const html = renderToStaticMarkup(createElement(MarketStudyDocument, { document: study }));
    const pages = [...html.matchAll(/data-study-page="([a-z]+)"/g)].map((match) => match[1]);
    expect(pages).toEqual([
      'cover',
      'summary',
      'competitors',
      'competitors',
      'sales',
      'ranking',
      'quartier',
      'quartier',
      'quartier',
      'quartier',
      'next',
    ]);
  });

  it('les titres-conclusions, recomposés depuis les chiffres', () => {
    const story = buildMarketStudy(input()).story;
    expect(plain(story.cover.title)).toBe('Votre maison à Vence face au marché');
    expect(plain(story.cover.line!)).toBe(
      'Maison · 5 pièces · 135 m² · 900 m² de terrain · Les Collines',
    );
    expect(plain(story.competitors!.band.title)).toBe(
      'Cinq maisons comme la vôtre sont en vente aujourd’hui',
    );
    expect(plain(story.competitors!.band.lead)).toMatch(/^De 715 000 € à 760 000 €\./);
    expect(plain(story.ranking!.band.title)).toBe(
      'À 745 000 €, trois maisons en vente sont moins chères que la vôtre',
    );
    expect(plain(story.sales!.band.title)).toBe(
      'Onze maisons comme la vôtre se sont vendues autour de chez vous'.replace('Onze', '11'),
    );
    // Lot « Quartier » (planches Q2, Q3) — chaque page a son titre, recomposé depuis les chiffres.
    expect(story.quartier!.pages.map((page) => plain(page.band.title))).toEqual([
      'Deux permis de construire à moins de 300 m',
      'Quatre risques figureront dans le dossier de votre acheteur',
      'Rien de relevé sur votre parcelle',
      'Votre quartier en chiffres',
    ]);
    // La page « en bref » : une ligne par bloc, un seul avis.
    const brief = story.quartier!.pages.at(-1)!;
    expect(brief.rows.map((row) => [row.title, plain(row.text)])).toEqual([
      ['Habitants', expect.stringMatching(/^1 120 habitants, /)],
      [
        'Copropriété',
        expect.stringMatching(
          /^Une copropriété de 6 lots d’habitation, construite entre 1975 et 1993\./,
        ),
      ],
    ]);
    expect(brief.avis).toMatch(/^Ces chiffres sont publics/);
    expect(story.summary.lead.startsWith('Madame, voici ce que disent')).toBe(true);
    expect(story.summary.value).toContain('nous l’avons retenu ensemble\u00a0: 745');
  });

  it('la couverture n’a plus de verdict ; le conseiller y est nommé sans mot qui dise son genre', () => {
    const study = buildMarketStudy(input());
    const html = renderToStaticMarkup(createElement(MarketStudyDocument, { document: study }));
    const cover = html.slice(0, html.indexOf('data-study-page="summary"'));
    expect(cover).not.toMatch(/Attention|vous êtes|data-tier/);
    expect(cover).toContain('Préparée pour');
    expect(html).toContain('L’avis de Claire Dumas');
    expect(html).not.toMatch(/conseill(er|ère)\(ère\)|votre conseillère|votre conseiller,/i);
  });

  it('une fiche ne montre que les lignes qui diffèrent, puis « Équivalent sur : … »', () => {
    const story = buildMarketStudy(input()).story;
    const [first, second, third] = story.competitors!.pages[0]!;
    expect(first!.diffs.map((line) => [line.label, line.status])).toEqual([
      ['Exposition', 'competitor_weakness'],
    ]);
    expect(first!.equivalentOn).toMatch(/^Équivalent sur\s: surface/);
    expect(second!.diffs.map((line) => line.label)).toEqual(['Surface', 'Exposition']);
    expect(plain(second!.diffs[0]!.value)).toBe('142 m² (vous : 135 m²)');
    expect(third!.diffs).toEqual([]);
    expect(third!.equivalentAll).toBe('Équivalente à votre maison sur tous les critères.');
  });
});

// Lot « Quartier », corrections (Jean-Guy, 10/12) — le dossier qu'il a essayé : cinq biens en vente,
// six ventes cochées sur 29 reçues, aucun permis, rien à l'urbanisme, les risques et les habitants,
// pas encore de prix. Dix pages avant ; plus de page presque vide.
function emptyAround() {
  const blocks = structuredClone(quartier.blocks);
  blocks.permis!.build = [];
  const zero = Object.fromEntries(
    Object.keys(blocks.urbanisme!.parcel.counts).map((key) => [key, 0]),
  ) as NonNullable<typeof blocks.urbanisme>['parcel']['counts'];
  blocks.urbanisme = {
    ...blocks.urbanisme!,
    parcel: { counts: zero, nearest: null },
    within40: { counts: zero, nearest: null },
    within300: { counts: zero, nearest: null },
  };
  const sales = blocks.ventes!;
  blocks.ventes = {
    ...sales,
    chosen: true,
    received: 29,
    receivedPrices: { low: 500000, high: 990000 },
    list: sales.list.slice(0, 6),
  };
  return {
    ...quartier,
    blocks,
    keys: ['permis', 'ventes', 'risques', 'urbanisme', 'population'] as typeof quartier.keys,
  };
}

describe('corrections du 10/12 : plus de page presque vide', () => {
  it('le grand chiffre des ventes du résumé dit toutes les ventes reçues', () => {
    const story = buildMarketStudy(input({ quartier: emptyAround() })).story;
    expect(story.summary.kpis[1]!.value).toBe('29');
    expect(plain(story.summary.kpis[1]!.label)).toBe(
      'maisons vendues autour de chez vous depuis 2021',
    );
    // Comme la ligne du chapitre des ventes, sur la même page.
    expect(
      plain(story.summary.items.find((item) => item.chapter === 'sales')!.title[0]!.text),
    ).toMatch(/^29 /);
  });

  it('aucun permis, rien à l’urbanisme, les habitants : une seule page, une ligne chacun', () => {
    const study = buildMarketStudy(
      input({
        quartier: emptyAround(),
        studyPrice: null,
        neighbourhood: {
          url: 'https://app.myacademia.ai/l/x',
          validUntil: null,
          qr: { size: 21, path: '' },
          printAddress: true,
        },
      }),
    );
    const story = study.story;
    // Les risques gardent leur page ; le reste, « en bref ». Les numéros à la suite.
    expect(story.quartier!.pages.map((page) => [page.block, page.band.number])).toEqual([
      ['risques', '03'],
      ['en-bref', '04'],
    ]);
    const brief = story.quartier!.pages[1]!;
    expect(plain(brief.band.title)).toBe(
      'Ni permis de construire ni élément d’urbanisme autour de chez vous',
    );
    expect(brief.rows.map((row) => [row.title, plain(row.text)])).toEqual([
      ['Permis de construire', 'Aucun permis de construire à moins de 300 m.'],
      ['Urbanisme', 'Rien de relevé sur votre parcelle ni à moins de 300 m.'],
      ['Habitants', expect.stringMatching(/^1 120 habitants, /)],
    ]);
    expect(brief.avis).toMatch(/^Aucun permis de construire ni élément d’urbanisme/);
    // « Vivre ici » sur la page « en bref », à l'écran et imprimé.
    const html = renderToStaticMarkup(createElement(MarketStudyDocument, { document: study }));
    const screen = html.slice(0, html.indexOf('data-testid="market-study-print"'));
    expect(screen.slice(screen.lastIndexOf('data-study-page="quartier"'))).toContain(
      'app.myacademia.ai/l/x',
    );
    // Dix pages imprimées avant (une page par bloc) : huit désormais — la couverture, le résumé, les
    // biens en vente sur deux pages, les ventes, les risques, « en bref », la suite.
    const pages = story.print.pages;
    expect(pages).toHaveLength(8);
    // Le résumé renvoie à la page imprimée où commence chaque chapitre.
    for (const item of story.summary.items) {
      const at = pages.findIndex((page) =>
        page.units.some((unit) => unit.kind === 'band' && unit.chapter === item.chapter),
      );
      expect(item.page).toBe(`page ${at + 1}`);
    }
    // La ligne du quartier dit ce que montre sa première page, les risques ; le reste en dessous.
    const item = story.summary.items.find((entry) => entry.chapter === 'quartier')!;
    expect(item.title[0]!.text).toBe('Les risques de votre adresse.');
    expect(plain(item.sub)).toBe(
      'Aucun permis de construire à moins de 300 m. Rien de relevé sur votre parcelle. Votre acheteur recevra l’état des risques avant de signer.',
    );
    const quartierPage = pages.findIndex((page) =>
      page.units.some((unit) => unit.kind === 'band' && unit.chapter === 'quartier'),
    );
    expect(
      pages[quartierPage]!.units.find(
        (unit) => unit.kind === 'band' && unit.chapter === 'quartier',
      )!.index,
    ).toBe(0);
  });

  it('les numéros des chapitres : chaque page du quartier le sien, à la suite', () => {
    const study = buildMarketStudy(input());
    const numbers = [
      study.story.competitors!.band.number,
      study.story.sales!.band.number,
      study.story.ranking!.band.number,
      ...study.story.quartier!.pages.map((page) => page.band.number),
    ];
    expect(numbers).toEqual(['01', '02', '03', '04', '05', '06', '07']);
    const html = renderToStaticMarkup(createElement(MarketStudyDocument, { document: study }));
    const screen = html.slice(0, html.indexOf('data-testid="market-study-print"'));
    const quartierPages = screen.split('data-study-page="quartier"').slice(1);
    expect(quartierPages.every((page, index) => page.includes(`>0${4 + index}</span>`))).toBe(true);
  });

  it('en anglais, la page « en bref »', () => {
    const story = buildMarketStudy(input({ quartier: emptyAround(), language: 'en' })).story;
    const brief = story.quartier!.pages.at(-1)!;
    expect(brief.band.title).toBe('No building permit and no planning item around your home');
    expect(brief.rows.map((row) => row.title)).toEqual([
      'Building permits',
      'Local plan',
      'Residents',
    ]);
    expect(story.summary.kpis[1]!.value).toBe('29');
  });
});

describe('un chapitre sans données disparaît du résumé et de la numérotation', () => {
  it('sans quartier ni ventes : 01 les biens, 02 le prix, et la suite', () => {
    const story = buildMarketStudy(input({ quartier: null })).story;
    expect(story.sales).toBeNull();
    expect(story.quartier).toBeNull();
    expect(story.competitors?.band.number).toBe('01');
    expect(story.ranking?.band.number).toBe('02');
    expect(story.summary.title).toBe('Deux choses que cette étude vous apprend sur votre maison');
    expect(story.summary.lead).not.toContain('et les ventes');
    expect(story.next.sources.map((row) => row.label)).toEqual(['Les biens en vente']);
  });

  it('ventes non cochées : le chapitre des ventes sort, le quartier reste', () => {
    const story = buildMarketStudy(
      input({ quartier: { ...quartier, keys: ['urbanisme', 'risques'] } }),
    ).story;
    expect(story.sales).toBeNull();
    expect(story.quartier?.pages.map((page) => [page.block, page.band.number])).toEqual([
      ['risques', '03'],
      ['urbanisme', '04'],
    ]);
    expect(story.summary.items.map((item) => item.chapter)).toEqual([
      'ranking',
      'competitors',
      'quartier',
    ]);
  });

  it('sans prix convenu : ni classement ni prix retenu, « nous le fixerons ensemble »', () => {
    const story = buildMarketStudy(input({ studyPrice: null })).story;
    expect(story.ranking).toBeNull();
    expect(story.summary.items[0]!.chapter).toBe('competitors');
    expect(story.summary.value).toContain('Le prix, nous le fixerons ensemble.');
    expect(story.next.is).toContain('le prix, nous le fixerons ensemble.');
    const english = buildMarketStudy({ ...input({ studyPrice: null }), language: 'en' }).story;
    expect(english.summary.value).toContain('We will set the price together.');
    expect(english.next.is).toContain('we will set the price together.');
    expect(story.summary.kpis.some((kpi) => kpi.sup)).toBe(false);
  });

  it('un appartement : ses mots et ses papiers ; un autre type : « bien »', () => {
    const flat = buildMarketStudy(
      input({
        property: { ...input().property!, property_type: 'Appartement', land_area: 900 },
        competitors: [competitor('a1', 0, 400000, { property_type: 'apartment' })],
        quartier: null,
      }),
    ).story;
    expect(plain(flat.cover.title)).toBe('Votre appartement à Vence face au marché');
    expect(flat.cover.line).not.toContain('terrain');
    expect(flat.next.papers).toContain('Le règlement de copropriété');
    expect(flat.next.papers).not.toContain('L’attestation d’assainissement');
    expect(flat.competitors!.band.title).toBe(
      'Un appartement comme le vôtre est en vente aujourd’hui',
    );
    expect(studyKind('Terrain')).toBe('bien');
  });
});

describe('les règles de mise en page', () => {
  const card = (diffs: number): StudyCard => ({
    id: String(diffs),
    kicker: '',
    label: '',
    photoUrl: null,
    price: '',
    perSquareMeter: null,
    since: null,
    drop: null,
    diffs: Array.from({ length: diffs }, (_, i) => ({
      label: String(i),
      value: '',
      status: 'competitor_advantage' as const,
    })),
    equivalentOn: diffs ? 'x' : null,
    equivalentAll: diffs ? null : 'x',
  });

  it('trois fiches par page au plus, l’avis avec la dernière', () => {
    const shape = (n: number) =>
      packCards(Array.from({ length: n }, () => card(1))).map((p) => p.length);
    expect(shape(1)).toEqual([1]);
    expect(shape(2)).toEqual([2]);
    expect(shape(3)).toEqual([2, 1]);
    expect(shape(5)).toEqual([3, 2]);
    expect(shape(6)).toEqual([3, 3]);
    expect(shape(7)).toEqual([3, 3, 1]);
  });

  it('une fiche aux nombreuses différences prend plus de place', () => {
    expect(cardHeight(card(9))).toBeGreaterThan(cardHeight(card(1)));
    expect(packCards([card(9), card(9), card(9)]).map((p) => p.length)).toEqual([2, 1]);
  });

  it('le classement se coupe à 9 lignes, puis par 18 : le résumé cite les vraies pages', () => {
    expect(rankingPages(6)).toBe(1);
    expect(rankingPages(9)).toBe(1);
    expect(rankingPages(10)).toBe(2);
    expect(rankingPages(27)).toBe(2);
    expect(rankingPages(28)).toBe(3);
    const rows = Array.from({ length: 12 }, (_, i) => i);
    expect(rankingChunks(rows).map((chunk) => chunk.length)).toEqual([9, 3]);
    expect(rankingChunks(rows.slice(0, 4))).toEqual([[0, 1, 2, 3]]);
  });

  it('une page par bloc qui a quelque chose à montrer, puis « en bref » ; « Vivre ici » sur la dernière', () => {
    const study = buildMarketStudy(
      input({
        neighbourhood: {
          url: 'https://app.myacademia.ai/l/x',
          validUntil: null,
          qr: { size: 21, path: '' },
          printAddress: true,
        },
      }),
    );
    const html = renderToStaticMarkup(createElement(MarketStudyDocument, { document: study }));
    const screen = html.slice(0, html.indexOf('data-testid="market-study-print"'));
    expect(screen.split('data-study-page="quartier"').length - 1).toBe(4);
    // « Vivre ici » sur la page « en bref », la dernière, et sur elle seule.
    const last = screen.slice(screen.lastIndexOf('data-study-page="quartier"'));
    expect(last).toContain('app.myacademia.ai/l/x');
    expect(screen.split('app.myacademia.ai/l/x').length - 1).toBe(
      last.split('app.myacademia.ai/l/x').length - 1,
    );
    // « Comment en parler à un acheteur » sur la page des risques seulement.
    expect(study.story.quartier!.pages.map((page) => page.talk)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  it('aucune catastrophe reconnue, plus de dix permis, quatre sortes : rien de faux ni de caché', () => {
    const blocks = structuredClone(quartier.blocks);
    blocks.risques!.disasters = { count: 0, latest: null, types: [] };
    const none = buildMarketStudy(
      input({ quartier: { ...quartier, blocks }, language: 'en' }),
    ).story.quartier!.pages.find((page) => page.block === 'risques')!;
    expect(none.band.kpis).toEqual([
      { value: '0', label: 'natural disasters recognised in the town' },
    ]);
    expect(none.band.note).toBeNull();
    const many = structuredClone(quartier.blocks);
    many.risques!.disasters = {
      count: 9,
      latest: '2023-03-31',
      types: [
        { kind: 'flood', count: 4 },
        { kind: 'ground', count: 2 },
        { kind: 'drought', count: 2 },
        { kind: 'storm', count: 1 },
      ],
    };
    const permit = many.permis!.build[0]!;
    many.permis!.build = Array.from({ length: 12 }, (_, i) => ({
      ...permit,
      distance: 20 * (i + 1),
    }));
    const story = buildMarketStudy(input({ quartier: { ...quartier, blocks: many } })).story;
    const risks = story.quartier!.pages.find((page) => page.block === 'risques')!;
    // Trois sortes au plus en grand : la quatrième n'est pas perdue, elle est comptée avec la
    // troisième.
    expect(risks.band.kpis!.map((kpi) => [kpi.value, plain(kpi.label)])).toEqual([
      ['9', 'catastrophes naturelles reconnues sur la commune, la dernière le 31 mars 2023'],
      ['4', 'inondations et coulées de boue'],
      ['2', 'mouvements de terrain'],
      ['3', 'autres'],
    ]);
    const permits = story.quartier!.pages.find((page) => page.block === 'permis')!;
    expect(permits.rows).toHaveLength(11);
    expect(permits.rows.at(-1)!.text).toBe('Et 2 autres permis, plus loin.');
    // Du plus proche au plus lointain.
    expect(permits.rows[0]!.text).toMatch(/à 20\u00a0m$/);
  });

  it('en anglais : les grands chiffres des ventes et le titre des risques', () => {
    const story = buildMarketStudy(input({ language: 'en' })).story;
    expect(story.sales!.band.kpis!.map((kpi) => kpi.label)).toEqual([
      expect.stringMatching(/^sales of houses from 101 to 169\u00a0m²$/),
      'around your home',
      'sales are counted from this year',
    ]);
    expect(story.sales!.columns).toEqual({
      date: 'Date',
      street: 'Street',
      sold: 'Property sold',
      price: 'Price',
    });
    const risks = story.quartier!.pages.find((page) => page.block === 'risques')!;
    expect(risks.band.title).toBe('Four risks will be in your buyer’s file');
    expect(risks.rows.map((row) => row.title)).toEqual(['Flooding', 'Clay', 'Earthquake', 'Radon']);
    expect(risks.rows.find((row) => row.title === 'Clay')?.gauge?.label).toBe('2 of 3');
    const planning = story.quartier!.pages.find((page) => page.block === 'urbanisme')!;
    expect(planning.band.kpis!.map((kpi) => plain(kpi.label))).toEqual([
      'planning items on your plot',
      'planning items within 40 m',
      'planning items 40 to 300 m away',
    ]);
    expect(JSON.stringify(story.quartier)).not.toMatch(/ sur \d|commune\b/);
  });

  it('les risques en jauges, les catastrophes par sorte, chaque fait à son échelle', () => {
    const risks = buildMarketStudy(input()).story.quartier!.pages.find(
      (page) => page.block === 'risques',
    )!;
    expect(risks.band.kpis?.map((kpi) => [kpi.value, plain(kpi.label)])).toEqual([
      ['2', 'catastrophes naturelles reconnues sur la commune, la dernière le 31 mars 2023'],
      ['1', 'inondation et coulée de boue'],
      ['1', 'mouvement de terrain'],
    ]);
    expect(risks.heading).toBe('Les risques permanents');
    expect(
      risks.rows.map((row) => [row.title, row.gauge?.label ?? null, plain(row.scale ?? '')]),
    ).toEqual([
      ['Inondation', null, 'dans la commune'],
      ['Argiles', '2 sur 3', 'à l’adresse de votre maison'],
      ['Séisme', '4 sur 5', 'dans la commune'],
      ['Radon', '1 sur 3', 'dans la commune'],
    ]);
    expect(risks.avis).toContain('territoire à risque important d’inondation');
    // Jamais le libellé de la source pour une sorte de catastrophe.
    expect(JSON.stringify(risks)).not.toMatch(/Coulées de Boue|Mouvement de Terrain/);
  });

  it('les six ventes les plus proches : pièces, puis surface, puis la plus récente', () => {
    const sale = (month: string, rooms: number | null, surface: number | null) => ({
      month,
      type: 'maison' as const,
      rooms,
      surface,
      price: 1,
      distance: null,
      street: null,
    });
    const list = [
      sale('2021-01', 7, 135),
      sale('2022-01', 5, 150),
      sale('2023-01', 5, 134),
      sale('2024-01', 5, 134),
      sale('2025-01', null, 135),
    ];
    expect(closestSales(list, { rooms: 5, surface: 135 }, 3)).toEqual([3, 2, 1]);
  });
});

describe('les ventes cochées une par une (lot « Quartier »)', () => {
  it('l’Étude montre exactement les ventes cochées ; le titre compte toutes les ventes reçues', () => {
    const all = quartier.blocks.ventes!;
    const chosen = {
      ...quartier,
      blocks: {
        ...quartier.blocks,
        ventes: {
          ...all,
          chosen: true,
          received: all.list.length,
          receivedPrices: {
            low: Math.min(...all.list.map((sale) => sale.price)),
            high: Math.max(...all.list.map((sale) => sale.price)),
          },
          list: [all.list[0]!, all.list[2]!, all.list[5]!],
        },
      },
    };
    const story = buildMarketStudy(input({ quartier: chosen })).story;
    expect(story.sales?.rows).toHaveLength(3);
    expect(plain(story.sales!.tableTitle)).toBe(
      'Les trois ventes que j’ai retenues pour votre maison',
    );
    expect(plain(story.sales!.tableNote ?? '')).toBe(
      `Choisies une à une parmi les ${all.list.length} ventes.`,
    );
    expect(plain(story.sales!.band.title)).toContain(String(all.list.length));
    // Un choix d’avant ce lot : les six plus proches, comme avant.
    expect(buildMarketStudy(input()).story.sales?.rows).toHaveLength(6);
  });
});

describe('la formule de politesse, tirée du nom du dossier', () => {
  it('Madame, Monsieur, les deux, ou rien', () => {
    expect(studyCivility('Mme Garcia')).toBe('madame');
    expect(studyCivility('Madame Garcia')).toBe('madame');
    expect(studyCivility('M. Lefebvre')).toBe('monsieur');
    expect(studyCivility('M. et Mme Lopez')).toBe('both');
    expect(studyCivility('Mr and Mrs Bernard')).toBe('both');
    expect(studyCivility('M. Martin et Mme Durand')).toBe('both');
    expect(studyCivility('Famille Keller')).toBeNull();
    expect(studyCivility('Mathilde Roux')).toBeNull();
    const none = buildMarketStudy(input({ sellerName: 'Famille Keller' })).story;
    expect(none.summary.lead.startsWith('Voici ce que disent')).toBe(true);
  });
});

// Les phrases, dans toutes leurs variantes : jamais « estimation », jamais une valeur du bien, ni
// pression ni urgence (M85) (Jean-Guy, 20/11).
describe('les variantes des phrases', () => {
  const KINDS: StudyKind[] = ['maison', 'appartement', 'bien'];
  const COUNTS = [0, 1, 2, 3, 5, 12];
  const FORBIDDEN =
    /estim|valuation|valued|urgent|vite|dépêch|tardez|dernière chance|immédiat|hurry|act fast|right away|garanti|guarantee/i;
  const range = { from: '1 €', to: '2 €' };

  function variants(t: StudyTexts): string[] {
    const out: string[] = [];
    for (const kind of KINDS) {
      out.push(t.coverTitle(kind, 'Vence'), t.coverTitle(kind, null), t.footer(kind, null, 'x'));
      out.push(t.summary.valueTitle(kind), ...t.next.papers(kind));
      for (const step of t.next.steps(kind)) out.push(step.title, step.text);
      for (const proposed of [true, false]) out.push(t.ranking.source('x', proposed, kind));
      for (const flag of [true, false])
        out.push(t.summary.how(flag, flag, !flag, kind), t.next.is(kind, 'x', flag, null));
      for (const n of COUNTS) {
        out.push(t.summary.title(n, kind), t.summary.kpiCompetitors(n, kind));
        out.push(t.summary.kpiSales(n, kind, 2021));
        out.push(t.competitors.title(n, kind), t.competitors.lead(n, kind, range));
        out.push(t.competitors.item(n, kind, null), t.sales.title(Math.max(n, 1), kind));
        out.push(t.sales.item(Math.max(n, 1), kind, range, 2021));
        for (const likeness of [null, { rooms: true, surface: true, facts: '5 pièces' }]) {
          out.push(t.sales.itemSub(Math.max(n, 1), Math.min(Math.max(n, 1), 6), kind, likeness));
          out.push(t.sales.tableTitle(Math.max(n, 1), 6, kind, likeness != null));
        }
        out.push(t.sales.chosenTitle(Math.max(n, 1), kind));
        out.push(
          t.sales.chosenNote(Math.max(n, 1), n + 6),
          t.sales.chosenSub(n + 6, Math.max(n, 1)),
        );
        out.push(t.sales.tableNote({ rooms: true, surface: false, facts: null }));
        out.push(t.summary.kpiDays(n, n % 2 === 0), t.summary.kpiDaysLabel(kind));
        out.push(t.sales.avis(Math.max(n, 1), kind, '5 pièces', '135 m²'));
        out.push(t.ranking.title('1 €', n, kind), t.ranking.lead(Math.max(n, 1), kind));
        out.push(t.ranking.itemAfter(n + 1, n, kind), t.ranking.itemSub('1 €', false, n, kind));
        out.push(t.ranking.itemSub('1 €', true, n, kind));
        for (const strengths of [null, 'son exposition sud'])
          out.push(t.ranking.avis(n, kind, strengths));
        for (const advantaged of [0, 1, 2])
          for (const onlySurface of [true, false])
            for (const strengths of [null, 'son exposition sud'])
              out.push(
                t.competitors.avis(
                  Math.max(n, 1),
                  kind,
                  advantaged,
                  advantaged ? 'la surface' : null,
                  onlySurface,
                  strengths,
                ),
                t.competitors.itemSub(
                  Math.max(n, 1),
                  advantaged,
                  advantaged ? 'la surface' : null,
                  advantaged,
                  advantaged ? 'l’exposition' : null,
                  kind,
                ),
              );
        out.push(t.quartier.avisPermits(n, n ? 3 : null, '300 m'), t.quartier.avisParcel(n));
        out.push(t.quartier.permits(n, '300 m'), t.quartier.parcelCount(Math.max(n, 1)));
      }
    }
    out.push(t.summary.value('745 000 €', false), t.summary.value('745 000 €', true));
    out.push(t.summary.value(null, false), t.quartier.avisFlood);
    for (const kind of KINDS)
      for (const price of ['agreed', 'proposed', null] as const)
        for (const flag of [true, false]) out.push(t.next.is(kind, 'x', flag, price));
    out.push(t.quartier.avisRisks, ...t.sales.read, t.ranking.verdictNote);
    return out;
  }

  it('en français et en anglais : ni estimation, ni valeur, ni pression', () => {
    for (const texts of [FRENCH_STUDY, ENGLISH_STUDY]) {
      const offenders = variants(texts).filter(
        (text) => FORBIDDEN.test(text) || text.includes('undefined'),
      );
      expect(offenders).toEqual([]);
    }
  });

  it('l’avis des biens en vente ne dit que ce que portent les chiffres', () => {
    const t = FRENCH_STUDY.competitors;
    expect(t.avis(5, 'maison', 0, null, false, null)).toBe(
      'Vos acheteurs ne verront pas votre maison seule\u00a0: ils la compareront à ces cinq-là. Aucune n’a d’avantage sur la vôtre dans ce que disent les annonces. L’annonce doit montrer ce qui fera choisir la vôtre.',
    );
    expect(t.avis(5, 'maison', 2, 'la surface', true, 'son exposition sud')).toBe(
      'Vos acheteurs ne verront pas votre maison seule\u00a0: ils la compareront à ces cinq-là. Deux sont plus grandes\u202f; la vôtre a pour elle son exposition sud. C’est ce que l’annonce doit montrer.',
    );
  });

  it('un atout du bien n’est jamais un critère où un bien en vente est meilleur', () => {
    const story = buildMarketStudy(
      input({
        competitors: [
          competitor('c1', 0, 740000, { surface_area: 160 }),
          competitor('c2', 1, 729000, { surface_area: 100, exposure: 'north' }),
        ],
      }),
    ).story;
    expect(story.competitors!.avis).not.toMatch(/135/);
    expect(story.competitors!.avis).toContain('son exposition sud');
    expect(story.ranking!.avis).not.toMatch(/135/);
  });

  it('une annonce retirée a sa fiche, mais ne compte pas dans les phrases', () => {
    const story = buildMarketStudy(
      input({
        competitors: [
          competitor('c1', 0, 740000),
          competitor('c2', 1, 729000, {
            surface_area: 170,
            listing_gone_at: '2026-11-10T00:00:00.000Z',
          }),
        ],
      }),
    ).story;
    expect(story.competitors!.pages.flat()).toHaveLength(2);
    expect(story.competitors!.avis).toContain('à celle-ci');
    expect(story.competitors!.avis).toContain('n’a pas d’avantage');
    const gone = buildMarketStudy(
      input({
        competitors: [competitor('c1', 0, 740000, { listing_gone_at: '2026-11-10T00:00:00.000Z' })],
      }),
    ).story;
    expect(gone.competitors!.avis).toBeNull();
    expect(gone.summary.kpis.some((kpi) => kpi.value === '0')).toBe(false);
  });

  it('« en tout » seulement quand chaque permis dit son nombre de logements', () => {
    const blocks = structuredClone(quartier.blocks);
    blocks.permis!.build = blocks.permis!.build.map((permit, i) => ({
      ...permit,
      dwellings: i === 0 ? null : permit.dwellings,
    }));
    const story = buildMarketStudy(
      input({ quartier: { ...quartier, blocks: { ...blocks, risques: null } } }),
    ).story;
    const permits = story.quartier!.pages.find((page) => page.block === 'permis')!;
    expect(permits.avis).toContain('Deux permis');
    expect(permits.avis).not.toContain('en tout');
  });

  it('dans le fil, l’avantage partagé entre deux biens se dit « ou », jamais « et »', () => {
    const story = buildMarketStudy(
      input({
        competitors: [
          competitor('c1', 0, 740000, { surface_area: 160 }),
          competitor('c2', 1, 729000, { energy_rating: 'A' }),
        ],
      }),
    ).story;
    expect(story.competitors!.avis).toContain('Deux ont l’avantage sur la surface ou le DPE');
  });
});
