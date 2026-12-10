import type { ReactNode } from 'react';

// Lot « Quartier » (maquette Q1, validée par Jean-Guy le 10/12) — « Votre décision de prix » en deux
// étapes, lues dans l'ordre : le quartier montré au vendeur, puis le prix. Une navigation, jamais
// un avancement inventé (M97) : chaque étape s'enregistre par son bouton, « Enregistrer la
// décision » emporte aussi le choix du quartier quand il n'est pas figé.
export function DecisionSteps() {
  const step = (number: number, label: string, href: string) => (
    <a
      href={href}
      className="inline-flex items-center gap-2 font-semibold text-brand-deep hover:underline stage:text-brand"
    >
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-deep text-xs font-bold text-white">
        {number}
      </span>
      {label}
    </a>
  );
  return (
    <nav
      aria-label="Les deux étapes de la décision"
      className="flex flex-wrap items-center gap-3 text-sm"
    >
      {step(1, 'Le quartier montré au vendeur', '#quartier')}
      <span className="h-0.5 w-10 bg-zinc-300 stage:bg-white/20" aria-hidden />
      {step(2, 'Votre prix', '#votre-prix')}
    </nav>
  );
}

// L'étape du prix : encadrée et titrée seulement quand l'étape du quartier la précède.
export function PriceStep({ shown, children }: { shown: boolean; children: ReactNode }) {
  if (!shown) return <>{children}</>;
  return (
    <section
      id="votre-prix"
      className="flex scroll-mt-24 flex-col gap-4 rounded-xl border border-zinc-200 p-4 stage:border-white/10"
      data-testid="price-step"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">2 · Votre prix</h3>
        <span className="text-xs text-zinc-500 stage:text-white/50">
          Affiché au vendeur à la fin du Live
        </span>
      </div>
      {children}
    </section>
  );
}
