'use client';

import { useEffect, useRef, useState } from 'react';

import { errorText, hintText, inputBase, socleBtnQuiet } from '@/components/ui/styles';
import Link from 'next/link';

import {
  prepareSellerVisitRequest,
  prepareVisitMessages,
  type VisitMessage,
} from '@/features/buyer-messages/actions/visit-messages';
import { followUpShareHrefs } from '@/features/meeting-conclusion/services/follow-up-share';

// Mission 139 — les deux messages prêts d'une visite faite, modifiables : à l'acquéreur (dans sa
// langue) et, pour un bien de l'agence, au vendeur. Copier / SMS / WhatsApp / E-mail, avec le texte
// tel qu'il est à l'écran ; l'outil n'envoie rien.
function MessageBox({
  title,
  testId,
  initial,
}: {
  title: string;
  testId: string;
  initial: VisitMessage;
}) {
  const [text, setText] = useState(initial.message);
  const [note, setNote] = useState<string | null>(null);
  const hrefs = followUpShareHrefs(text, initial.phone, initial.email, initial.subject);
  return (
    <div className="flex flex-col gap-2" data-testid={testId}>
      <span className="text-sm font-semibold text-zinc-800 stage:text-white">{title}</span>
      <textarea
        className={`${inputBase} w-full`}
        rows={Math.min(10, text.split('\n').length + 1)}
        value={text}
        aria-label={title}
        data-testid={`${testId}-text`}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={socleBtnQuiet}
          onClick={() => {
            navigator.clipboard
              ?.writeText(text)
              .then(() => setNote('Message copié.'))
              .catch(() => setNote('La copie a échoué\u00a0: sélectionnez le message.'));
          }}
        >
          Copier
        </button>
        {hrefs.sms ? (
          <a className={socleBtnQuiet} href={hrefs.sms}>
            SMS
          </a>
        ) : null}
        {hrefs.whatsapp ? (
          <a
            className={socleBtnQuiet}
            href={hrefs.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
        ) : null}
        <a className={socleBtnQuiet} href={hrefs.email}>
          E-mail
        </a>
      </div>
      {note ? (
        <p role="status" className={hintText}>
          {note}
        </p>
      ) : null}
    </div>
  );
}

// Mission 146 (partie B) — le panneau seul : « Messages prêts », l'étape ou le lien de la carte
// (`VisitActions`), l'ouvre ; il prépare les messages dès qu'il paraît.
export function VisitMessagesPanel({ requestId }: { requestId: string }) {
  const [messages, setMessages] = useState<{
    buyer: VisitMessage;
    seller: VisitMessage | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void prepareVisitMessages(requestId)
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessages({ buyer: result.buyer, seller: result.seller });
      })
      .catch(() => setError('Connexion perdue\u00a0: réessayez.'));
  }, [requestId]);

  return (
    <div className="flex w-full flex-col gap-3" data-testid="visit-messages">
      {error ? (
        <p role="alert" className={errorText}>
          {error}
        </p>
      ) : messages ? (
        <>
          <MessageBox title="À l’acquéreur" testId="visit-message-buyer" initial={messages.buyer} />
          {messages.seller ? (
            <MessageBox
              title="Au vendeur"
              testId="visit-message-seller"
              initial={messages.seller}
            />
          ) : null}
        </>
      ) : (
        <p className={hintText}>Préparation des messages…</p>
      )}
    </div>
  );
}

// Lot K (07/12) — « Proposer une visite au vendeur » : le message prêt, modifiable, avec les jours et
// heures que l'acquéreur propose, à ses coordonnées (Copier / SMS / WhatsApp / E-mail) ; l'outil
// n'envoie rien ; son dossier reste à un toucher.
export function VisitSellerRequestPanel({ requestId }: { requestId: string }) {
  const [prepared, setPrepared] = useState<{ seller: VisitMessage; projectId: string } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void prepareSellerVisitRequest(requestId)
      .then((result) => {
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setPrepared({ seller: result.seller, projectId: result.projectId });
      })
      .catch(() => setError('Connexion perdue\u00a0: réessayez.'));
  }, [requestId]);

  return (
    <div className="flex w-full flex-col gap-3" data-testid="visit-seller-request">
      {error ? (
        <p role="alert" className={errorText}>
          {error}
        </p>
      ) : prepared ? (
        <>
          <MessageBox title="Au vendeur" testId="visit-seller-message" initial={prepared.seller} />
          <Link
            href={`/builder/${prepared.projectId}`}
            className="self-start text-sm font-semibold text-brand-deep underline underline-offset-4 stage:text-white"
            data-testid="visit-seller-file"
          >
            Ouvrir son dossier
          </Link>
        </>
      ) : (
        <p className={hintText}>Préparation du message…</p>
      )}
    </div>
  );
}
