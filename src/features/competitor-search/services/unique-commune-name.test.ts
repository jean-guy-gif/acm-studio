import { describe, expect, it } from 'vitest';

import { isUniqueCommuneName } from '@/features/competitor-search/services/unique-commune-name';

const commune = (nom: string, code: string) => ({ nom, code });

describe('isUniqueCommuneName — un seul nom en France, dans le département du bien', () => {
  it('Vence : une seule commune, dans les Alpes-Maritimes', () => {
    expect(isUniqueCommuneName([commune('Vence', '06157')], 'Vence', '06140')).toBe(true);
    // La recherche par nom rend aussi des noms voisins : seul le nom exact compte.
    expect(
      isUniqueCommuneName(
        [commune('Saint-Laurent-du-Var', '06123'), commune('Saint-Laurent', '22311')],
        'Saint Laurent du Var',
        '06700',
      ),
    ).toBe(true);
  });

  it('Gourdon : deux communes de ce nom, rien n’est appris par la page', () => {
    expect(
      isUniqueCommuneName(
        [commune('Gourdon', '06068'), commune('Gourdon', '46127')],
        'Gourdon',
        '06620',
      ),
    ).toBe(false);
  });

  it('une seule commune de ce nom, mais dans un autre département : rien', () => {
    expect(isUniqueCommuneName([commune('Vence', '06157')], 'Vence', '83000')).toBe(false);
  });

  it('référentiel muet, nom inconnu, sans code postal : rien', () => {
    expect(isUniqueCommuneName(null, 'Vence', '06140')).toBe(false);
    expect(isUniqueCommuneName([], 'Vence', '06140')).toBe(false);
    expect(isUniqueCommuneName([commune('Vence', '06157')], 'Vence', null)).toBe(false);
    expect(isUniqueCommuneName([commune('Vence', '06157')], '', '06140')).toBe(false);
  });

  it('la Corse et l’outre-mer : le département du code INSEE face au code postal', () => {
    expect(isUniqueCommuneName([commune('Ajaccio', '2A004')], 'Ajaccio', '20000')).toBe(true);
    expect(isUniqueCommuneName([commune('Les Abymes', '97101')], 'Les Abymes', '97139')).toBe(true);
  });
});
