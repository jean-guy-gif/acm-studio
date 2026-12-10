'use client';

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

// Lot « Quartier » (Jean-Guy, 10/12) — « Enregistrer la décision » enregistre aussi le choix du
// quartier quand il n'est pas figé : un conseiller qui coche ses ventes, saisit son prix et touche
// le bouton plein ne perd jamais son choix. L'étape du quartier dit ici ce qu'elle a à enregistrer
// (rien : null) ; le formulaire du prix l'enregistre d'abord, puis le prix. Un échec du quartier ne
// retient pas le prix : l'étape le dit elle-même, son choix toujours à l'écran.

export type DecisionDraftResult = { ok: true } | { ok: false; error: string };
type DraftSaver = () => Promise<DecisionDraftResult>;

type DecisionDraft = {
  register: (saver: DraftSaver | null) => void;
  // null : rien à enregistrer.
  saveDraft: () => Promise<DecisionDraftResult | null>;
};

const DecisionDraftContext = createContext<DecisionDraft | null>(null);

export function DecisionDraftProvider({ children }: { children: ReactNode }) {
  const saver = useRef<DraftSaver | null>(null);
  const value = useMemo<DecisionDraft>(
    () => ({
      register: (next) => {
        saver.current = next;
      },
      saveDraft: async () => (saver.current ? saver.current() : null),
    }),
    [],
  );
  return <DecisionDraftContext.Provider value={value}>{children}</DecisionDraftContext.Provider>;
}

// Le formulaire du prix : ce qu'il enregistre d'abord (rien hors du fournisseur).
export function useDecisionDraft(): DecisionDraft | null {
  return useContext(DecisionDraftContext);
}

// L'étape du quartier : ce qu'elle a à enregistrer, tenu à jour à chaque rendu ; null quand il n'y a
// rien (rien de changé, ou le choix figé).
export function useRegisterDecisionDraft(saver: DraftSaver | null): void {
  const draft = useContext(DecisionDraftContext);
  useEffect(() => {
    draft?.register(saver);
    return () => draft?.register(null);
  }, [draft, saver]);
}
