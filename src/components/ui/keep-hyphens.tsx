import type { ReactNode } from 'react';

// Lot F (Jean-Guy, 03/12) — un nom de commune ne se coupe pas au trait d'union (« Juan-les- » puis
// « Pins », sur téléphone) : chaque mot qui porte un trait d'union entre deux lettres est gardé
// d'un bloc. Le texte reste le même, caractère pour caractère (aucun trait d'union insécable, qu'une
// recherche ne retrouverait pas) : seule la coupure de ligne change.
const HYPHENATED = /(\S*\p{L}-\p{L}\S*)/u;

export function KeepHyphens({ text }: { text: string }): ReactNode {
  const parts = text.split(HYPHENATED);
  if (parts.length === 1) return text;
  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
