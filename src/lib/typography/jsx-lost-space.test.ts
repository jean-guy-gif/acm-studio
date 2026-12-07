import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Essai de Jean-Guy en production (07/12) : « Sur 30jours », « au moins 2portails lus » en bas de
// /erreurs. Le compilateur de Next (SWC) perd l'espace qui commence un texte JSX quand ce texte
// suit `{…}` ou une balise sur la même ligne, court sur plusieurs lignes et contient une entité
// (`&nbsp;`, `&#x202f;`) : `Sur {n} jours, à chaque\n recherche&nbsp;: …` donne « Sur 30jours » ;
// sans entité, ou sur une seule ligne, l'espace reste (reproduit avec `next/dist/build/swc`). Écrire
// `{' '}` ne tient pas : Prettier le remet en espace simple. La règle : dans ce cas, le texte
// commence par `&nbsp;` (« 30&nbsp;jours », « 3&nbsp;ans »), que le compilateur garde. Prettier
// pouvant recréer le cas à chaque retour à la ligne, ce test le refuse dans tout `src`.
const SRC = join(process.cwd(), 'src');

const ENTITY = /&[#a-zA-Z0-9]+;/;

export function lostSpacesIn(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const siblings = (node.parent as ts.JsxElement | ts.JsxFragment).children ?? [];
      const previous = siblings[siblings.indexOf(node) - 1];
      const text = source.slice(node.pos, node.end);
      const lines = text.split('\n');
      const afterSomething =
        previous != null &&
        (ts.isJsxExpression(previous) ||
          ts.isJsxElement(previous) ||
          ts.isJsxSelfClosingElement(previous) ||
          ts.isJsxFragment(previous));
      if (
        afterSomething &&
        /^[ \t]+\S/.test(lines[0] ?? '') &&
        lines.filter((line) => line.trim() !== '').length > 1 &&
        ENTITY.test(text)
      ) {
        const { line } = file.getLineAndCharacterOfPosition(node.pos);
        found.push(`${name}:${line + 1}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });

describe('un texte JSX ne perd jamais son espace à la compilation', () => {
  it('le détecteur trouve les cas que le compilateur abîme, et eux seuls', () => {
    const sample = [
      'export const A = ({ n }: { n: number }) => (',
      '  <div>',
      '    <p>',
      '      Sur {n} jours, à chaque recherche',
      '      (concurrents)&nbsp;: la suite.',
      '    </p>',
      '    <p>',
      '      <b>Le quartier.</b> Au choix du conseiller',
      '      des informations&#x202f;; la suite.',
      '    </p>',
      '    <p>Sur {n} jours&nbsp;: une seule ligne.</p>',
      '    <p>',
      '      Sur {n} jours, sans entité',
      '      sur deux lignes.',
      '    </p>',
      '    <p>',
      '      Sur {n}&nbsp;jours, à chaque recherche',
      '      (concurrents)&nbsp;: la suite.',
      '    </p>',
      '  </div>',
      ');',
    ].join('\n');
    expect(lostSpacesIn('sample.tsx', sample)).toEqual(['sample.tsx:4', 'sample.tsx:8']);
  });

  it('aucun texte de src ne tombe dans ce cas', () => {
    const found = files(SRC).flatMap((path) =>
      lostSpacesIn(relative(SRC, path), readFileSync(path, 'utf8')),
    );
    expect(found).toEqual([]);
  });
});
