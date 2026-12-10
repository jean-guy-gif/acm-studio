'use client';

import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

// Lot « Quartier » (Jean-Guy, 10/12) — « Enregistrer la décision » enregistre aussi le choix du
// quartier quand il n'est pas figé : un conseiller qui coche ses ventes, saisit son prix et touche
// le bouton plein ne perd jamais son choix. L'étape du quartier dit ici ce qu'elle a à enregistrer
// (rien : null) ; le formulaire du prix les enregistre ensemble. Un échec du quartier, ou une
// Academia lente, ne retient pas le prix : l'étape le dit elle-même, son choix toujours à l'écran.

export type DecisionDraftResult = { ok: true } | { ok: false; error: string };
type DraftSaver = () => Promise<DecisionDraftResult>;

type DecisionDraft = {
  register: (saver: DraftSaver | null) => void;
  // null : rien à enregistrer.
  saveDraft: () => Promise<DecisionDraftResult | null>;
};

const DecisionDraftContext = createContext<DecisionDraft | null>(null);

const DRAFT_LOST = 'Le choix du quartier n’a pas pu être enregistré\u00a0: réessayez.';

// Le brouillon, sans React : une exception de l'étape (réseau, serveur) devient un échec dit, jamais
// une erreur qui retiendrait le prix.
export function createDecisionDraft(): DecisionDraft {
  let saver: DraftSaver | null = null;
  return {
    register: (next) => {
      saver = next;
    },
    saveDraft: async () => {
      if (!saver) return null;
      try {
        return await saver();
      } catch {
        return { ok: false, error: DRAFT_LOST };
      }
    },
  };
}

// Le message du formulaire du prix, selon ce qu'est devenu le quartier.
export function decisionSavedMessage(quartier: DecisionDraftResult | null): string {
  if (quartier == null) return 'Décision enregistrée.';
  return quartier.ok
    ? 'Décision et choix du quartier enregistrés.'
    : 'Décision enregistrée. Le choix du quartier ne l’est pas encore\u00a0: voyez l’étape 1.';
}

export function DecisionDraftProvider({ children }: { children: ReactNode }) {
  const value = useMemo(() => createDecisionDraft(), []);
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
