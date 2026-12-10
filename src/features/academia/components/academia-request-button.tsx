'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import {
  createLivingHereLink,
  type LivingHereLinkState,
} from '@/features/academia/actions/living-here-link';
import { btnSecondary, errorText, link } from '@/components/ui/styles';

// Lot « Quartier » (maquette Q1, validée par Jean-Guy le 10/12) — « Créer le Dossier d'adresse »,
// en contour, dans l'étape du quartier de « Votre décision de prix » : la demande même que fait la
// carte « Le bien dans Academia » de Bien vendeur (M157, M161), avec ses messages. Prête ou en
// préparation, la page se relit : le dossier d'adresse, au-dessus, dit l'attente et se relit seul.
type Problem = { message: string; toProperty: boolean };

export function problemOf(result: LivingHereLinkState): Problem | null {
  switch (result.state) {
    case 'ready':
    case 'waiting':
    case 'idle':
      return null;
    case 'ambiguous':
      return {
        message:
          'Academia ne reconnaît pas l’adresse avec certitude : choisissez-la sur Bien vendeur.',
        toProperty: true,
      };
    case 'address_not_found':
      return {
        message: 'Academia ne trouve pas cette adresse : corrigez l’adresse du bien.',
        toProperty: true,
      };
    case 'no_address':
      return {
        message: 'Il faut l’adresse du bien pour créer le Dossier d’adresse.',
        toProperty: true,
      };
    case 'closed':
      return {
        message: 'Academia n’est pas ouvert pour votre agence.',
        toProperty: false,
      };
    case 'failed':
      return { message: result.message, toProperty: false };
  }
}

export function AcademiaRequestButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState<Problem | null>(null);

  const create = () =>
    start(async () => {
      setProblem(null);
      const result = await createLivingHereLink(projectId, null).catch((): LivingHereLinkState => ({
        state: 'failed',
        message: 'Connexion perdue : réessayez dans un moment.',
        retry: true,
      }));
      const next = problemOf(result);
      if (next) setProblem(next);
      else router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={`${btnSecondary} text-sm`}
          disabled={pending}
          onClick={create}
          data-testid="neighbourhood-step-create"
        >
          {pending ? 'Demande en cours…' : 'Créer le Dossier d’adresse'}
        </button>
        <a href="#votre-prix" className={`${link} text-sm`}>
          Passer à votre prix
        </a>
      </div>
      <p className="text-xs text-zinc-500 stage:text-white/50">
        La même demande que sur Bien vendeur&nbsp;: elle crée aussi le lien «&nbsp;Vivre ici&nbsp;»
        du bien, montré au vendeur sur «&nbsp;Votre bien&nbsp;».
      </p>
      {problem ? (
        <p className={errorText} role="alert" data-testid="neighbourhood-step-create-failed">
          {problem.message}{' '}
          {problem.toProperty ? (
            <Link href={`/builder/${projectId}/property`} className={link}>
              Bien vendeur
            </Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
