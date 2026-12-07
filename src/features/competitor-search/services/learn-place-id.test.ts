import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  cardsConfirmCity,
  greenAcresPagePlaceId,
  learnablePlaceId,
  placeIdFromSearchUrl,
} from '@/features/competitor-search/services/learn-place-id';
import { readSearchPage } from '@/features/competitor-search/services/read-search-page';
import { readSearchPages } from '@/features/competitor-search/services/read-search-pages';

const FIXTURES = path.resolve(__dirname, '../__fixtures__/filtre');
const fixture = (name: string) => readFileSync(path.join(FIXTURES, name), 'utf8');

// Mission 150 (mesuré le 10/11) — la page de commune de SeLoger redirige vers sa nouvelle adresse,
// l'identifiant dans le chemin ; écrit en majuscules, c'est celui de `?locations=`.
describe('SeLoger, la nouvelle adresse de commune', () => {
  it('l’identifiant du chemin, en majuscules', () => {
    expect(
      placeIdFromSearchUrl(
        'https://www.seloger.com/recherche/achat/immobilier/provence-alpes-cote-d-azur/vence-06140/ad08fr2109',
      ),
    ).toEqual({ portal: 'seloger', placeId: 'AD08FR2109' });
    expect(
      placeIdFromSearchUrl(
        'https://www.seloger.com/recherche/achat/immobilier/provence-alpes-cote-d-azur/vence-06140/ad08fr2109/',
      ),
    ).toEqual({ portal: 'seloger', placeId: 'AD08FR2109' });
  });

  it('rien d’autre n’est lu comme un identifiant', () => {
    for (const url of [
      'https://www.seloger.com/immobilier/achat/immo-vence-06/',
      'https://www.seloger.com/recherche/achat/immobilier/provence-alpes-cote-d-azur/vence-06140',
      'https://www.seloger.com/annonces/achat/maison/vence-06/ad08fr2109.htm',
    ]) {
      expect(placeIdFromSearchUrl(url), url).toBeNull();
    }
  });

  it('appris seulement si les cartes confirment la commune du bien', () => {
    const url =
      'https://www.seloger.com/recherche/achat/immobilier/provence-alpes-cote-d-azur/vence-06140/ad08fr2109';
    expect(learnablePlaceId(url, ['Vence', 'Vence', 'Saint-Paul'], 'Vence')).toEqual({
      portal: 'seloger',
      placeId: 'AD08FR2109',
    });
    expect(learnablePlaceId(url, ['Nice', 'Nice', 'Vence'], 'Vence')).toBeNull();
  });
});

describe('placeIdFromSearchUrl — l’identifiant relevé dans l’adresse de l’onglet', () => {
  it('relève les identifiants des trois portails (adresses réelles du 01/10)', () => {
    expect(
      placeIdFromSearchUrl(
        'https://www.seloger.com/classified-search?distributionTypes=Buy&estateTypes=Apartment&locations=AD08FR2038&numberOfRoomsMin=4',
      ),
    ).toEqual({ portal: 'seloger', placeId: 'AD08FR2038' });
    expect(
      placeIdFromSearchUrl(
        'https://www.maisonsetappartements.fr/views/Search.php?lang=fr&TypeAnnonce=VEN&TypeBien=APP&villes=2123&departement=&quartier=&nb_piece=4',
      ),
    ).toEqual({ portal: 'maisons_appartements', placeId: '2123' });
    expect(
      placeIdFromSearchUrl(
        'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-gr_3668-type-properties-project_type-properties-hab_appartement-on-mn_p-400000',
      ),
    ).toEqual({ portal: 'green_acres', placeId: 'gr_3668' });
    expect(
      placeIdFromSearchUrl(
        'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-city_7123-type-properties',
      ),
    ).toEqual({ portal: 'green_acres', placeId: 'city_7123' });
  });

  it('n’apprend rien d’une recherche sur plusieurs communes, ni sans commune, ni de Bien’ici', () => {
    expect(
      placeIdFromSearchUrl(
        'https://www.seloger.com/classified-search?locations=AD08FR2038,AD08FR1',
      ),
    ).toBeNull();
    expect(
      placeIdFromSearchUrl(
        'https://www.green-acres.fr/x?searchQuery=cn-fr-lg-fr-city_id-gr_1-city_id-gr_2',
      ),
    ).toBeNull();
    expect(
      placeIdFromSearchUrl('https://www.green-acres.fr/x?searchQuery=cn-fr-lg-fr-hab_house-on'),
    ).toBeNull();
    expect(
      placeIdFromSearchUrl('https://www.maisonsetappartements.fr/views/Search.php?villes='),
    ).toBeNull();
    expect(
      placeIdFromSearchUrl('https://www.bienici.com/recherche/achat/nice-06000/appartement'),
    ).toBeNull();
    expect(placeIdFromSearchUrl('pas une adresse')).toBeNull();
  });
});

describe('cardsConfirmCity — la commune du bien est la plus fréquente sur les cartes', () => {
  it('confirmée en tête, même avec des suggestions d’autres communes', () => {
    expect(cardsConfirmCity(['Nice', 'Nice', 'Antibes', null], 'Nice')).toBe(true);
  });

  it('« St Laurent Du Var » = « Saint-Laurent-du-Var »', () => {
    expect(cardsConfirmCity(['St Laurent Du Var', 'Nice'], 'Saint-Laurent-du-Var')).toBe(false);
    expect(
      cardsConfirmCity(['St Laurent Du Var', 'St Laurent Du Var'], 'Saint-Laurent-du-Var'),
    ).toBe(true);
  });

  it('non confirmée : absente, à égalité, ou aucune carte ne dit sa commune', () => {
    expect(cardsConfirmCity(['Antibes', 'Antibes'], 'Nice')).toBe(false);
    expect(cardsConfirmCity(['Nice', 'Antibes'], 'Nice')).toBe(false);
    expect(cardsConfirmCity([null, null], 'Nice')).toBe(false);
  });
});

describe('learnablePlaceId — sur les pages réelles du conseiller', () => {
  const learn = (file: string, url: string, city: string) => {
    const read = readSearchPage(fixture(file), url);
    if (!read.ok) throw new Error(`${file} illisible`);
    return learnablePlaceId(
      url,
      read.portal.candidates.map((candidate) => candidate.city),
      city,
    );
  };

  it('Green Acres Nice : 13 cartes Nice sur 24 (le reste en suggestions) → appris', () => {
    const url =
      'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-gr_3668-type-properties-project_type-properties-hab_appartement-on';
    expect(learn('green-acres.html', url, 'Nice')).toEqual({
      portal: 'green_acres',
      placeId: 'gr_3668',
    });
  });

  // Mission 150 — la page de commune de SeLoger redirige vers sa nouvelle adresse (mesuré le 10/11 :
  // ses cartes y gardent le titre « Maison À Vendre - Vence - 645 000 € - … », la commune en second
  // segment). La page réelle de Nice, lue sous cette adresse, fait apprendre son identifiant.
  it('SeLoger, la nouvelle adresse de commune : la page réelle confirme Nice → AD08FR2038 appris', () => {
    const url =
      'https://www.seloger.com/recherche/achat/immobilier/provence-alpes-cote-d-azur/nice-06000/ad08fr2038';
    expect(learn('seloger.html', url, 'Nice')).toEqual({
      portal: 'seloger',
      placeId: 'AD08FR2038',
    });
    expect(learn('seloger.html', url, 'Antibes')).toBeNull();
  });

  it('M&A et SeLoger Nice → appris ; la même page pour un bien à Antibes → rien', () => {
    const ma =
      'https://www.maisonsetappartements.fr/views/Search.php?lang=fr&TypeAnnonce=VEN&TypeBien=APP&villes=2123&nb_piece=4';
    expect(learn('maisons-appartements.html', ma, 'Nice')).toEqual({
      portal: 'maisons_appartements',
      placeId: '2123',
    });
    expect(learn('maisons-appartements.html', ma, 'Antibes')).toBeNull();
    const sl =
      'https://www.seloger.com/classified-search?locations=AD08FR2038&estateTypes=Apartment';
    expect(learn('seloger.html', sl, 'Nice')).toEqual({ portal: 'seloger', placeId: 'AD08FR2038' });
  });

  it('Green Acres « city_7123 » sans aucune carte à Antibes → rien n’est appris', () => {
    const url =
      'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-city_7123-type-properties';
    expect(learn('green-acres-maison.html', url, 'Antibes')).toBeNull();
  });
});

// Lot J (Jean-Guy, 07/12) — la page de commune de Green Acres (`/immobilier/vence`) ne porte pas
// l'identifiant dans son adresse, mais dans un champ caché unique, mesuré le 07/12 sur cinq pages :
// Vence `city_7098`, Nice `gr_3668`, Antibes `gr_7365` (avec Juan-les-Pins), Saint-Laurent-du-Var
// `city_7228`, 23 cartes de la commune chacune.
describe('Green Acres, la page de commune', () => {
  const VENCE = 'https://www.green-acres.fr/immobilier/vence';
  const field = (value: string) =>
    `<form><input type="hidden" id="city_id" name="city_id" value="${value}"></form>`;

  it('le champ caché « city_id », dans n’importe quel ordre d’attributs', () => {
    expect(greenAcresPagePlaceId(field('city_7098'))).toBe('city_7098');
    expect(
      greenAcresPagePlaceId('<input value="gr_7365" name="city_id" id=\'city_id\' type="hidden"/>'),
    ).toBe('gr_7365');
    // Les recherches enregistrées le portent aussi, le même que leur adresse.
    expect(greenAcresPagePlaceId(fixture('green-acres.html'))).toBe('gr_3668');
    expect(greenAcresPagePlaceId(fixture('green-acres-maison.html'))).toBe('city_7123');
  });

  it('rien quand le champ manque, se contredit ou n’a pas la forme d’un identifiant', () => {
    expect(greenAcresPagePlaceId('<input id="city" value="city_7098">')).toBeNull();
    expect(greenAcresPagePlaceId(field('city_7098') + field('city_7099'))).toBeNull();
    expect(greenAcresPagePlaceId(field('city_7098') + field('city_7098'))).toBe('city_7098');
    expect(greenAcresPagePlaceId(field('vence'))).toBeNull();
    expect(greenAcresPagePlaceId(field('city_7098;x'))).toBeNull();
  });

  it('appris sur la page de commune quand les cartes confirment la commune', () => {
    expect(
      learnablePlaceId(VENCE, ['Vence', 'Vence', 'Saint-Paul-de-Vence'], 'Vence', 'city_7098'),
    ).toEqual({ portal: 'green_acres', placeId: 'city_7098', fromPage: true });
    expect(
      learnablePlaceId(
        'https://www.green-acres.fr/immobilier/saint-laurent-du-var',
        ['Saint Laurent Du Var', 'Saint Laurent Du Var'],
        'Saint-Laurent-du-Var',
        'city_7228',
      ),
    ).toEqual({ portal: 'green_acres', placeId: 'city_7228', fromPage: true });
  });

  it('rien sans cartes qui confirment, ni hors de Green Acres, ni avec un identifiant forgé', () => {
    expect(learnablePlaceId(VENCE, ['Nice', 'Nice'], 'Vence', 'city_7098')).toBeNull();
    expect(learnablePlaceId(VENCE, ['Vence'], 'Vence', 'vence')).toBeNull();
    expect(learnablePlaceId(VENCE, ['Vence'], 'Vence', null)).toBeNull();
    expect(
      learnablePlaceId(
        'https://www.seloger.com/immobilier/achat/immo-vence-06/',
        ['Vence'],
        'Vence',
        'city_7098',
      ),
    ).toBeNull();
  });

  it('l’adresse de l’onglet l’emporte sur la page', () => {
    const url =
      'https://www.green-acres.fr/maison-a-vendre?searchQuery=cn-fr-lg-fr-city_id-gr_3668-type-properties';
    expect(learnablePlaceId(url, ['Nice'], 'Nice', 'city_1')).toEqual({
      portal: 'green_acres',
      placeId: 'gr_3668',
    });
  });
});

// Lot J (relecteur) — la preuve sur une vraie page : la recherche de Nice enregistrée dans le dépôt
// a pour adresse canonique la page de commune `/immobilier/nice` et porte `city_id` = gr_3668.
describe('Green Acres, la page de commune réelle de Nice', () => {
  const NICE = 'https://www.green-acres.fr/immobilier/nice';
  const html = readFileSync(
    path.resolve(__dirname, '../__fixtures__/green-acres-resultats-nice.html'),
    'utf8',
  );

  it('la lecture garde l’identifiant de la page et ses cartes confirment Nice', () => {
    const read = readSearchPages([{ html, url: NICE }]);
    expect(read.learnInput).toHaveLength(1);
    const [entry] = read.learnInput;
    expect(entry!.pagePlaceId).toBe('gr_3668');
    expect(learnablePlaceId(entry!.url, entry!.cardCities, 'Nice', entry!.pagePlaceId)).toEqual({
      portal: 'green_acres',
      placeId: 'gr_3668',
      fromPage: true,
    });
    expect(
      learnablePlaceId(entry!.url, entry!.cardCities, 'Antibes', entry!.pagePlaceId),
    ).toBeNull();
  });
});
