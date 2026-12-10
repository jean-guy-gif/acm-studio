import 'server-only';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { AcademiaRequestButton } from '@/features/academia/components/academia-request-button';
import { NeighbourhoodChoicePanel } from '@/features/academia/components/neighbourhood-choice-panel';
import type { AddressViewProperty } from '@/features/academia/queries/read-address-view';
import { readNeighbourhoodChoice } from '@/features/academia/queries/read-neighbourhood-choice';
import type { AcademiaAccess } from '@/features/academia/services/academia-api-access';
import { errorText, hintText, link } from '@/components/ui/styles';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

// Mission 159 — le choix du quartier montré au vendeur se lit à part du reste de la page, comme le
// dossier d'adresse (M158) : une Academia lente ou muette ne retient rien d'autre.
// Lot « Quartier » (maquette Q1, validée par Jean-Guy le 10/12) — c'est l'étape 1 de « Votre
// décision de prix » : tant que le Dossier d'adresse n'est pas prêt, l'étape le dit et propose de
// le créer ; le prix ne l'attend jamais (« Passer à votre prix »).
export function NeighbourhoodStep({ children }: { children: ReactNode }) {
  return (
    <section
      id="quartier"
      className="flex scroll-mt-24 flex-col gap-3 rounded-xl border border-brand/30 bg-brand/5 p-4 stage:border-white/15 stage:bg-white/5"
      data-testid="neighbourhood-step"
    >
      {children}
    </section>
  );
}

function StepHead() {
  return <h3 className="font-semibold">1 · Le quartier montré au vendeur</h3>;
}

export function NeighbourhoodStepLoading() {
  return (
    <NeighbourhoodStep>
      <StepHead />
      <p className={hintText} role="status">
        Lecture du Dossier d’adresse d’Academia…
      </p>
    </NeighbourhoodStep>
  );
}

export async function NeighbourhoodChoiceSection({
  agencyId,
  projectId,
  property,
  access,
}: {
  agencyId: string;
  projectId: string;
  property: AddressViewProperty;
  access: AcademiaAccess;
}) {
  const state = await readNeighbourhoodChoice({
    admin: createServiceRoleClient(),
    client: await createClient(),
    agencyId,
    projectId,
    property,
    access,
  });
  if (state.kind === 'closed') return null;
  if (state.kind === 'ready') {
    return (
      <NeighbourhoodStep>
        <NeighbourhoodChoicePanel
          projectId={projectId}
          blocks={state.blocks}
          statuses={state.statuses}
          savedKeys={state.saved.snapshot?.keys ?? []}
          savedSales={state.saved.snapshot?.blocks.ventes ?? null}
          subject={{ rooms: state.facts.rooms, surface: state.facts.surface }}
          stale={state.saved.stale}
          locked={state.saved.locked}
        />
      </NeighbourhoodStep>
    );
  }
  const toProperty = (label: string) => (
    <Link href={`/builder/${projectId}/property`} className={link}>
      {label}
    </Link>
  );
  return (
    <NeighbourhoodStep>
      <StepHead />
      {state.kind === 'none' && property.address ? (
        <div className="flex flex-col gap-2" data-testid="neighbourhood-step-none">
          <p className="text-sm font-semibold">Le Dossier d’adresse n’est pas encore créé</p>
          <p className={hintText}>
            Le vendeur ne verra rien du quartier tant qu’Academia n’a pas préparé le dossier de
            cette adresse&nbsp;: {property.address}.
          </p>
          <AcademiaRequestButton projectId={projectId} />
        </div>
      ) : null}
      {state.kind === 'none' && !property.address ? (
        <p className={hintText} data-testid="neighbourhood-step-no-address">
          Ajoutez l’adresse du bien&nbsp;: le Dossier d’adresse se calcule pour ce bien.{' '}
          {toProperty('Compléter le bien vendeur')}
        </p>
      ) : null}
      {state.kind === 'waiting' ? (
        <p className={hintText} role="status" data-testid="neighbourhood-step-waiting">
          <span className="font-semibold text-zinc-800 stage:text-white">
            Academia prépare le dossier.
          </span>{' '}
          Entre 20 et 60 secondes&nbsp;: le Dossier d’adresse, plus haut, se vérifie seul. Vous
          pouvez fixer votre prix en attendant.
        </p>
      ) : null}
      {state.kind === 'request_failed' ? (
        <div className="flex flex-col gap-2" data-testid="neighbourhood-step-request-failed">
          <p className={hintText}>
            Academia n’a pas pu préparer le dossier de cette adresse pour l’instant, ou l’a
            effacé&nbsp;: demandez-le de nouveau.
          </p>
          <AcademiaRequestButton projectId={projectId} />
        </div>
      ) : null}
      {state.kind === 'missing_facts' ? (
        <p className={hintText} data-testid="neighbourhood-step-missing">
          Ajoutez le type, les pièces et la surface du bien&nbsp;: le Dossier d’adresse se calcule
          pour ce bien. {toProperty('Compléter le bien vendeur')}
        </p>
      ) : null}
      {/* Une lecture en échec le dit, jamais « rien » (M98). */}
      {state.kind === 'failed' ? (
        <p className={errorText} role="alert" data-testid="neighbourhood-choice-failed">
          Le quartier à montrer au vendeur n’a pas pu être lu&nbsp;: rechargez la page.
        </p>
      ) : null}
    </NeighbourhoodStep>
  );
}
