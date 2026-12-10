'use client';

import { useState, useTransition } from 'react';

import { btnSecondary, inputBase } from '@/components/ui/styles';
import { confirmBuyerProspectAddress } from '@/features/buyer-prospecting/actions/buyer-prospect-actions';
import { confirmCompetitorAddress } from '@/features/competitor-locator/actions/confirm-competitor-address';
import { openLocatorProperty } from '@/features/competitor-locator/client';
import { ADDRESS_MAX_LENGTH } from '@/features/competitor-locator/services/advisor-address';
import { LOCATOR_SHARING_OFF_MESSAGE } from '@/features/competitor-locator/types';
import { openableListingUrl } from '@/lib/listing-link';

const smallBtn = `${btnSecondary} px-3 py-1.5 text-xs`;
// Le Localisateur n'ouvre qu'une vue toutes les 2 s : le bouton attend autant.
const OPEN_COOLDOWN_MS = 2_000;

// Lot « Ouvrir l'annonce depuis la Prospection » (constat de Jean-Guy, 10/12) — le Localisateur
// ne connaît un bien qu'une fois son annonce ouverte : le conseiller l'ouvre d'ici, d'un clic, dans
// un nouvel onglet. Comme « Voir l'annonce » du Live (M152), le portail ne reçoit pas l'adresse
// d'ACM (ni référent ni lien vers l'onglet d'ACM). Au retour sur l'onglet, la page relit le
// Localisateur (M75, M84). Rien ne s'imprime.
function ListingLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      className={`${smallBtn} self-start`}
      data-testid="open-listing"
    >
      Ouvrir l’annonce ↗
    </a>
  );
}

// La phrase de l'écran ; quand c'est le Localisateur qui n'a pas ouvert le bien, le lien de
// l'annonce vient juste dessous.
export function LocatorMessage({
  message,
  listingHref,
}: {
  message: string;
  listingHref: string | null;
}) {
  return (
    <>
      <p role="status" className="text-xs text-amber-700 stage:text-amber-300">
        {message}
      </p>
      {listingHref ? <ListingLink href={listingHref} /> : null}
    </>
  );
}

// Mission 84 — sur une ligne de la liste de tournée, de quoi confirmer l'adresse sans quitter
// ACM : valider celle que le Localisateur propose, l'ouvrir dans le Localisateur (ACM relit au
// retour sur l'onglet), ou la saisir. Une fois confirmée — par le conseiller ou par le
// Localisateur (mission 90) — « Corriger l'adresse » reste toujours disponible. Rien ne s'imprime.
export function ConfirmAddressActions({
  projectId,
  competitorId,
  listingUrl,
  canAccept,
  confirmed,
  buyerProspectId = null,
  startTyping = false,
  onDone,
}: {
  projectId: string;
  competitorId: string;
  listingUrl: string | null;
  // Le Localisateur propose une adresse, pas encore confirmée.
  canAccept: boolean;
  confirmed: boolean;
  // Mission 120 — une carte née d'une recherche acquéreur, sans concurrent.
  buyerProspectId?: string | null;
  // Mission 146 (partie B) — « Corriger l'adresse » de « … » ouvre directement la saisie, et la
  // carte replie ses choix une fois l'adresse enregistrée.
  startTyping?: boolean;
  onDone?: () => void;
}) {
  const [typing, setTyping] = useState(startTyping);
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  // Le Localisateur n'a pas ouvert le bien : « Ouvrir l'annonce » passe sous sa phrase.
  const [locatorRefused, setLocatorRefused] = useState(false);
  const [cooling, setCooling] = useState(false);
  const [pending, startTransition] = useTransition();

  const listingHref = confirmed ? null : openableListingUrl(listingUrl);

  const submit = (input: { mode: 'accept' } | { mode: 'typed'; address: string }) => {
    setMessage(null);
    setLocatorRefused(false);
    startTransition(async () => {
      const result = buyerProspectId
        ? await confirmBuyerProspectAddress(buyerProspectId, input)
        : await confirmCompetitorAddress(projectId, competitorId, input);
      if (!result.ok) {
        setMessage(result.error);
        return;
      }
      setTyping(false);
      setAddress('');
      onDone?.();
    });
  };

  const locate = async () => {
    if (!listingUrl) {
      return;
    }
    setMessage(null);
    setLocatorRefused(false);
    setCooling(true);
    window.setTimeout(() => setCooling(false), OPEN_COOLDOWN_MS);
    const result = await openLocatorProperty(listingUrl);
    if (!result.ok) {
      setLocatorRefused(result.reason === 'refused');
      setMessage(
        result.reason === 'sharing_off'
          ? `${LOCATOR_SHARING_OFF_MESSAGE}.`
          : (result.message ??
              'Le Localisateur n’a pas ouvert ce bien. Vous pouvez saisir l’adresse.'),
      );
    }
  };

  return (
    <div className="flex flex-col gap-1.5 py-0.5 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        {canAccept ? (
          <button
            type="button"
            className={smallBtn}
            disabled={pending}
            onClick={() => submit({ mode: 'accept' })}
          >
            C’est la bonne adresse
          </button>
        ) : null}
        {!confirmed && listingUrl ? (
          <button type="button" className={smallBtn} disabled={cooling} onClick={locate}>
            Localiser moi-même
          </button>
        ) : null}
        {!typing ? (
          <button type="button" className={smallBtn} onClick={() => setTyping(true)}>
            {confirmed ? 'Corriger l’adresse' : 'Saisir l’adresse'}
          </button>
        ) : null}
        {listingHref && !(message && locatorRefused) ? <ListingLink href={listingHref} /> : null}
      </div>
      {typing ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit({ mode: 'typed', address });
          }}
        >
          <input
            type="text"
            autoFocus
            maxLength={ADDRESS_MAX_LENGTH}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="14 chemin des Oliviers, 06800 Cagnes-sur-Mer"
            aria-label="Adresse du bien concurrent"
            className={`${inputBase} min-w-0 flex-1`}
          />
          <button type="submit" className={smallBtn} disabled={pending}>
            {pending ? 'Enregistrement…' : 'Confirmer l’adresse'}
          </button>
          <button type="button" className={smallBtn} onClick={() => setTyping(false)}>
            Annuler
          </button>
        </form>
      ) : null}
      {message ? (
        <LocatorMessage message={message} listingHref={locatorRefused ? listingHref : null} />
      ) : null}
    </div>
  );
}
