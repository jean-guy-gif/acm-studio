import { competitorFacts } from '@/features/prospecting/services/competitor-facts';
import Link from 'next/link';

import { badgeBrand, badgeNeutral, badgeRejected, badgeSelected } from '@/components/ui/styles';
import { buyerLetterHref } from '@/features/buyer-prospecting/services/buyer-letter-href';
import type { BuyerOriginLabel } from '@/features/buyer-prospecting/types';
import { GONE_SINCE_MEETING_LABEL } from '@/features/competitor-refresh/services/price-refresh';
import { CompetitorMandateLine } from '@/features/competitor-mandate/components/competitor-mandate-line';
import type { ProspectingStep } from '@/features/competitor-mandate/services/mandate-columns';
import { ProspectingCardActions } from '@/features/prospecting/components/prospecting-card-actions';
import { prospectingCardStep, stoppedCardStep } from '@/features/prospecting/services/card-step';
import { cardCopy } from '@/features/prospecting/services/group-prospecting';
import { OPPOSED_MESSAGE, oppositionBadge } from '@/features/prospecting/services/opposition';
import { followUpDate, shortDate } from '@/features/prospecting/services/prospecting-status';
import type { ProspectingCard as Card } from '@/features/prospecting/types';
import { cardAlertLabel, type CardAlert } from '@/features/today/services/mandate-alerts';

// Mission 86 — à qui s'adresser (M83), en badge court sur la carte.
export const STEP_BADGES: Record<ProspectingStep, { label: string; className: string }> = {
  colleague: { label: 'Exclusivité · appeler le confrère', className: badgeRejected },
  owner: { label: 'Propriétaire · aller sonner', className: badgeBrand },
  check: { label: 'À vérifier', className: badgeNeutral },
};

export { competitorFacts };

// Mission 86 — une carte de la page Prospection : l'adresse, à qui s'adresser, le concurrent,
// le geste du moment, et TOUJOURS le bien vendeur pour lequel on prospecte. Écran conseiller,
// jamais montré au vendeur.
// Mission 98 — une carte par BIEN : elle rappelle tous les biens vendeurs qui l'ont retenu, et
// son statut vaut pour toutes ses copies. L'adresse et le courrier sont ceux de la copie du bien
// vendeur filtré (le courrier compare NOTRE bien au sien), sinon de la copie de référence.
export function ProspectingCard({
  card,
  sellerId = null,
  buyerOrigins = [],
  buyerProspectId = null,
  readyBuyers = null,
  stopped = false,
}: {
  card: Card;
  // Lot D — tous les mandats de la carte sont sous compromis, vendus ou terminés : plus d'étape
  // ni de courrier ; « … » reste (M107).
  stopped?: boolean;
  sellerId?: string | null;
  // Mission 120 — les recherches acquéreur d'où vient la démarche, chacune avec son courrier.
  buyerOrigins?: BuyerOriginLabel[];
  // Mission 120 — une carte née d'une recherche acquéreur, sans concurrent ni dossier vendeur.
  buyerProspectId?: string | null;
  // Mission 145 (partie B) — des acquéreurs prêts veulent ce bien : de quoi rentrer le mandat.
  readyBuyers?: CardAlert | null;
}) {
  const { row: shared, sellers } = card;
  const { row, seller } = cardCopy(card, sellerId);
  const status = shared.status;
  const step = shared.step;
  const opposed = shared.opposedOn != null;
  const badge = STEP_BADGES[step];
  const facts = competitorFacts(row);
  const addressConfirmed = row.confirmed && row.address != null;
  const followUp = shared.handedAt ? shortDate(followUpDate(shared.handedAt)) : null;
  const basePlan = prospectingCardStep({
    status,
    step,
    opposed,
    addressConfirmed,
    refusedCollaboration: shared.collaborationDeclinedAt != null,
  });
  const plan = stopped ? stoppedCardStep(basePlan) : basePlan;

  return (
    <li
      data-testid="prospecting-card"
      data-origin={buyerProspectId ? 'buyer' : 'seller'}
      className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-3.5 text-sm stage:border-white/10 stage:bg-white/[0.04]"
    >
      <div className="flex flex-col gap-0.5">
        {row.address ? (
          <span className="leading-snug font-semibold text-zinc-900 stage:text-white">
            {row.address}
          </span>
        ) : (
          <span className="leading-snug font-semibold text-zinc-500 italic stage:text-white/60">
            Adresse non localisée
          </span>
        )}
        {row.label ? (
          <span className="text-xs text-zinc-500 stage:text-white/60">{row.label}</span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {row.goneSinceMeeting ? (
          <span data-testid="gone-since-meeting" className={badgeNeutral}>
            {GONE_SINCE_MEETING_LABEL}
          </span>
        ) : null}
        {shared.opposedOn != null ? (
          <span className={badgeRejected}>{oppositionBadge(shared.opposedOn)}</span>
        ) : (
          <span className={`${badge.className} whitespace-nowrap`}>{badge.label}</span>
        )}
        {status === 'meeting' ? (
          <span className={`${badgeSelected} whitespace-nowrap`}>
            RDV obtenu{shared.meetingAt ? ` · ${shortDate(shared.meetingAt)}` : ''}
          </span>
        ) : null}
        {status === 'mandate' ? (
          <span className={`${badgeSelected} whitespace-nowrap`}>
            Mandat rentré{shared.mandateAt ? ` · ${shortDate(shared.mandateAt)}` : ''}
          </span>
        ) : null}
        {/* Mission 115 — la collaboration avec le confrère, obtenue (close) ou refusée (le bien
            se démarche désormais comme un propriétaire). */}
        {status === 'collaboration' ? (
          <span data-testid="collaboration-badge" className={`${badgeSelected} whitespace-nowrap`}>
            Collaboration obtenue
            {shared.collaborationAt ? ` · ${shortDate(shared.collaborationAt)}` : ''}
          </span>
        ) : null}
        {shared.collaborationDeclinedAt != null && status !== 'declined' ? (
          <span
            data-testid="collaboration-declined-badge"
            className={`${badgeNeutral} whitespace-nowrap`}
          >
            Collaboration refusée · {shortDate(shared.collaborationDeclinedAt)}
          </span>
        ) : null}
        {status === 'declined' ? (
          <span className={`${badgeNeutral} whitespace-nowrap`}>
            Pas intéressé{shared.declinedAt ? ` · ${shortDate(shared.declinedAt)}` : ''}
          </span>
        ) : null}
      </div>

      {facts.length > 0 ? (
        <p className="flex flex-wrap gap-x-1.5 text-xs text-zinc-700 stage:text-white/80">
          {facts.map((fact, index) => (
            <span key={fact} className="whitespace-nowrap">
              {index > 0 ? '· ' : ''}
              {fact}
            </span>
          ))}
        </p>
      ) : null}

      {readyBuyers && !opposed ? (
        <p
          data-testid="prospecting-ready-buyers"
          className="text-xs font-semibold text-emerald-800 stage:text-emerald-300"
        >
          {cardAlertLabel(readyBuyers)}
        </p>
      ) : null}

      {status === 'handed' && shared.handedAt ? (
        <p className="text-xs text-zinc-500 stage:text-white/60">
          {step === 'colleague' ? 'Contacté' : 'Remis'} le {shortDate(shared.handedAt)}
          {followUp ? ` · relance conseillée le ${followUp}` : ''}
        </p>
      ) : null}

      {opposed ? (
        <p className="text-xs text-zinc-600 stage:text-white/70">
          {OPPOSED_MESSAGE}&nbsp;: ni courrier, ni tournée, dans aucun dossier de l’agence.
        </p>
      ) : (
        <>
          {/* ACM ne sait pas à qui s'adresser : le conseiller le dit ici (M83) — sur une carte
              acquéreur aussi (décision du 28/10). Mission 146 (partie B) — c'est son étape. */}
          {plan.main?.kind === 'check' ? (
            <CompetitorMandateLine competitor={row.mandate} buyerProspectId={buyerProspectId} />
          ) : null}

          {/* Mission 146 (partie B, C9) — une étape en contour, au plus un lien, et « … » :
              Corriger l'adresse (M90) · Pas intéressé · Annuler · Ne plus solliciter… (M107). */}
          <ProspectingCardActions
            plan={plan}
            projectId={seller.projectId}
            competitorId={row.id}
            oppositionProjectId={card.seller.projectId}
            oppositionCompetitorId={shared.id}
            buyerProspectId={buyerProspectId}
            step={step}
            listingUrl={row.listingUrl}
            canAcceptAddress={row.canAcceptAddress}
            addressConfirmed={addressConfirmed}
            buyerLetterHref={buyerOrigins[0] ? buyerLetterHref(buyerOrigins[0].originId) : null}
          />
        </>
      )}

      {/* Mission 120 — l'origine de la carte : le dossier vendeur, la recherche acquéreur, ou les
          deux (un même bien n'a qu'une carte). */}
      {buyerOrigins.length > 0 ? (
        <p
          className="border-t border-dashed border-zinc-200 pt-2 text-xs text-zinc-500 stage:border-white/10 stage:text-white/55"
          data-testid="buyer-origin"
        >
          Recherche acquéreur&nbsp;:{' '}
          {buyerOrigins.map((origin, index) => (
            <span key={origin.originId}>
              {index > 0 ? '\u202f; ' : ''}
              <Link
                href={`/acquereurs/${origin.buyerId}`}
                className="font-semibold text-brand-deep hover:underline stage:text-brand"
              >
                {origin.buyerName}
              </Link>
              {' · '}
              <Link
                href={buyerLetterHref(origin.originId)}
                target="_blank"
                className="hover:underline"
              >
                {step === 'colleague' ? 'dossier au confrère' : 'courrier'}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {sellers.length > 0 ? (
        <p
          className="border-t border-dashed border-zinc-200 pt-2 text-xs text-zinc-500 stage:border-white/10 stage:text-white/55"
          data-testid="seller-origin"
        >
          Dossier vendeur&nbsp;:{' '}
          {sellers.map((item, index) => (
            <span key={item.projectId}>
              {index > 0 ? '\u202f; ' : ''}
              <Link
                href={`/builder/${item.projectId}`}
                className="font-semibold text-brand-deep hover:underline stage:text-brand"
              >
                {item.name}
              </Link>
              {item.label ? ` · ${item.label}` : ''}
            </span>
          ))}
        </p>
      ) : null}
    </li>
  );
}
