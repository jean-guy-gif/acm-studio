import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { KeepHyphens } from '@/components/ui/keep-hyphens';

// Lot F — un nom de commune ne se coupe pas au trait d'union : le mot est gardé d'un bloc, le texte
// reste le même caractère pour caractère.
describe('KeepHyphens', () => {
  it('garde d’un bloc chaque mot à trait d’union, rien d’autre', () => {
    const html = renderToStaticMarkup(
      createElement(KeepHyphens, { text: 'Appartement · 3 pièces · 65 m² · Juan-les-Pins' }),
    );
    expect(html).toBe(
      'Appartement · 3 pièces · 65 m² · <span class="whitespace-nowrap">Juan-les-Pins</span>',
    );
    expect(html.replace(/<[^>]+>/g, '')).toBe('Appartement · 3 pièces · 65 m² · Juan-les-Pins');
  });

  it('un texte sans trait d’union reste tel quel ; un tiret isolé n’est pas un mot', () => {
    expect(
      renderToStaticMarkup(createElement(KeepHyphens, { text: 'Maison · 5 pièces · Vence' })),
    ).toBe('Maison · 5 pièces · Vence');
    expect(renderToStaticMarkup(createElement(KeepHyphens, { text: 'Vence - Nice' }))).toBe(
      'Vence - Nice',
    );
  });
});
