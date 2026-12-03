import {
  FOLLOW_UP_DUE_AFTER_DAYS,
  parisDay,
  sortContacts,
  type FollowUpContact,
} from '@/features/meeting-conclusion/services/follow-up-contacts';
import type { ConclusionOutcome } from '@/features/meeting-conclusion/types';
import {
  DEED_NOTICE_DAYS,
  RENEWAL_NOTICE_DAYS,
} from '@/features/mandate-life/services/mandate-dates';
import { marketUpdateRuns } from '@/features/mandate-life/services/mandate-stage';
import {
  MANDATE_STAGE_LABELS,
  type MandateLife,
  type MandateStage,
} from '@/features/mandate-life/types';

// Mission 130 — « Une seule prochaine étape » : ce que le Suivi demande au conseiller, daté. Une
// tâche est DUE le jour de son échéance et après (en retard) ; la liste « À faire aujourd'hui »
// ne montre que les tâches dues, la plus ancienne d'abord ; la carte d'un vendeur montre sa plus
// ancienne étape, due ou à venir. Pur : tout se lit déjà en base, aucune donnée nouvelle.
//   • relancer un vendeur à relancer, à sa date de prochaine relance (M105, M108), sinon 7 jours
//     après le dernier contact (M96) ;
//   • faire le Point marché d'un mandat signé : le premier un mois après la signature (la date du
//     rendez-vous pour un mandat d'avant la M90), puis un mois après le dernier point (décision de
//     Jean-Guy, 05/11 : mensuel) ; un mandat sans concurrent retenu n'a rien à relire ;
//   • démarcher les concurrents prêts d'un mandat signé (cartes « Prêt à envoyer », M86) : dû dès
//     qu'une carte est prête, jamais « en retard » ;
//   • organiser une visite qu'un acquéreur a demandée sur un mandat de l'agence (M119) : elle n'a
//     pas de date prévue, elle est due dès qu'elle existe et ne se dit jamais « en retard ».

// Mission 132 — `buyer_recontact` : un acquéreur sans échange depuis 30 jours, « Reprendre contact
// avec la famille Keller » ; il ne tient à aucun dossier vendeur (`buyerId`, `projectId` vide).
// Mission 133, 134 — `propose_buyers` : un nouveau bien appelle les acquéreurs prêts de l'agence,
// « 4 acquéreurs pour la maison de Vence (140 m², 779 000 €) » — une tâche par bien (mandat signé,
// vendeur à relancer avec un prix, concurrent retenu, nouveau venu, bien démarché), due à l'arrivée
// du bien, jamais en retard ; elle compte les acquéreurs prêts à qui il n'a pas encore été proposé et
// disparaît à zéro (M134 : les envois notés, `buyer_proposals`).
// Mission 135 — `buyer_relaunch` : un lien de sélection resté 48 h sans réponse, « Relancer M. et Mme
// Lambert : sélection envoyée le 04/11, pas de réponse » ; une 2e relance 5 jours après, pas au-delà.
// Mission 136 — `buyer_watch` : ce que la veille de la nuit a trouvé, « 2 nouveaux biens pour la
// famille Keller », ou un bien trouvé pour plusieurs acquéreurs, « 2 acquéreurs pour … » (M134).
// Mission 137 B — `offer_expiry` : une offre d'achat sans réponse du vendeur, rappelée la veille de
// son dernier jour de validité, en tête.
// Mission 138 — `offer_answer` : la réponse du vendeur à une offre (acceptée ou refusée), en tête
// avant tout, jusqu'au « Fait » du conseiller.
export type SuiviTaskKind =
  | 'offer_answer'
  | 'offer_expiry'
  | 'visit'
  // Lancement, mission 7 — le compte rendu d'une visite confirmée dont l'heure est passée.
  | 'visit_report'
  | 'propose_buyers'
  | 'buyer_watch'
  | 'buyer_relaunch'
  | 'market_update'
  | 'prospect'
  | 'follow_up'
  | 'buyer_recontact'
  // Mission 139 — le point proposé à un acquéreur prêt à visiter (tous les 14 jours), et le point
  // de la semaine, chaque lundi, à chaque acquéreur actif.
  | 'buyer_meeting'
  | 'buyer_weekly_report'
  // Mission 145 (partie B) — un bien sans mandat que veulent des acquéreurs prêts : une alerte pour
  // rentrer le mandat, jamais une proposition. « Relancer plus tôt ? » : la relance d'un vendeur à
  // relancer pas encore due ; « Démarcher » : un concurrent ou un bien démarché en mandat simple ou
  // chez un particulier.
  | 'follow_up_early'
  | 'prospect_buyers'
  // Lot C (Jean-Guy, 28/11) — la vie du mandat : « Préparer l'acte », 15 jours avant l'acte prévu,
  // puis « Noter la vente » le jour de l'acte ; « Préparer le renouvellement » (ou « Faire le point
  // avant la reconduction »), 30 jours avant la fin du mandat.
  | 'deed_prepare'
  | 'sale_record'
  | 'mandate_renewal';

// L'ordre des tâches dues : par valeur, puis par ancienneté (décision de Jean-Guy, 05/11) —
// relancer un vendeur, organiser une visite, proposer un mandat à ses acquéreurs (M133), faire le
// Point marché, reprendre contact avec un acquéreur (M132), démarcher.
const KIND_ORDER: Record<SuiviTaskKind, number> = {
  // Mission 138 — la réponse du vendeur à une offre, en tête de tout (décision du 06/11).
  offer_answer: -2,
  // Lot C — une vente qui se conclut, puis un mandat qui arrive à son terme, avant les relances.
  sale_record: -0.6,
  deed_prepare: -0.5,
  mandate_renewal: -0.3,
  // Mission 137 B — une offre qui expire passe ensuite avant tout (décision du 06/11).
  offer_expiry: -1,
  follow_up: 0,
  follow_up_early: 0.5,
  // Lancement, mission 7 — le compte rendu se saisit juste après la visite : avant d'organiser
  // les suivantes.
  visit_report: 0.8,
  visit: 1,
  propose_buyers: 2,
  buyer_watch: 3,
  buyer_relaunch: 4,
  market_update: 5,
  buyer_recontact: 6,
  // Mission 139 — après « Reprendre contact », avant le démarchage, désormais le dernier.
  buyer_meeting: 7,
  buyer_weekly_report: 8,
  prospect_buyers: 8.5,
  prospect: 9,
};

export type SuiviTask = {
  kind: SuiviTaskKind;
  projectId: string;
  sellerName: string;
  // Le jour d'échéance, à Paris (AAAA-MM-JJ).
  dueOn: string;
  // Relance : la date venait-elle d'une relance ou de la conclusion (sinon, la règle des 7 jours) ?
  datePosed?: boolean;
  // Point marché : le dernier point (AAAA-MM-JJ), null pour le premier.
  lastPointOn?: string | null;
  // Démarchage : le nombre de concurrents prêts ; visites : le nombre de demandes à organiser.
  count?: number;
  // Démarchage : le jour où la plus ancienne adresse prête est apparue, s'il est connu (une
  // adresse d'avant la M102 n'en a pas : rien n'est déduit, M47).
  readyOn?: string | null;
  // Visite : l'acquéreur de la plus ancienne demande. Reprendre contact : l'acquéreur.
  buyerName?: string | null;
  // Mission 132 — reprendre contact : la fiche acquéreur, et les jours sans échange.
  buyerId?: string;
  sinceDays?: number;
  // Mission 134 — proposer un bien : sa clé, son libellé neutre, son origine, ses chiffres.
  propertyKey?: string;
  propertyLabel?: string;
  origin?: 'mandate' | 'follow_up' | 'competitor' | 'newcomer' | 'prospect';
  property?: { propertyType: string | null; city: string | null };
  figures?: { surfaceArea: number | null; price: number | null };
  // Mission 135 — la relance : le jour d'envoi de la sélection, et son lien expiré.
  sentOn?: string;
  linkExpired?: boolean;
  // Mission 136 — un bien trouvé par la veille pour plusieurs acquéreurs : lesquels.
  watchBuyers?: { id: string; name: string }[];
  // La refonte, lot B — « à faire aujourd'hui », une carte par personne : les acquéreurs d'une
  // tâche qui en réunit plusieurs. Les visites à organiser d'un mandat (une entrée par demande), et
  // les acquéreurs prêts à qui proposer un bien. Rien de plus que ce que la tâche compte déjà.
  visitBuyers?: { id: string; name: string }[];
  proposeBuyers?: { id: string; name: string }[];
  // Mission 137 B — l'offre d'achat et son dernier jour de validité (AAAA-MM-JJ).
  offerId?: string;
  validUntil?: string;
  // Mission 138 — la réponse du vendeur, et la visite d'où l'offre est née.
  decision?: 'accepted' | 'refused';
  visitId?: string;
  // Mission 139 — le point de la semaine : le lundi de la semaine qu'il raconte (AAAA-MM-JJ).
  weekStart?: string;
  // Lancement, mission 7 — le compte rendu à saisir : le jour et l'heure confirmés de la visite.
  scheduledAt?: string;
  // Lot F — une visite déjà confirmée sur un mandat clos : son étape (« Sous compromis »…), la
  // mention qui dit au conseiller de prévenir l'acquéreur.
  closedStage?: string;
  // Mission 145 — relance d'un vendeur à relancer : les acquéreurs prêts qui correspondent à son
  // bien (l'argument), et le jour de la relance prévue (« Relancer plus tôt ? »).
  readyBuyers?: number;
  plannedOn?: string;
  // Lot C — la fin du mandat (AAAA-MM-JJ) et sa reconduction tacite ; la date prévue de l'acte.
  endsOn?: string;
  tacit?: boolean;
  deedPlannedOn?: string;
  // Mission 145 — démarcher un bien que veulent des acquéreurs prêts : la carte de Prospection
  // (concurrent ou bien démarché), son libellé, son adresse à confirmer, et ses acquéreurs d'origine.
  prospectCard?: {
    kind: 'competitor' | 'buyer_prospect';
    id: string;
    label: string;
    toConfirm: boolean;
    originBuyerIds: string[];
    // Un bien démarché : l'origine dont le courrier au propriétaire se prépare (M120 A).
    letterOriginId: string | null;
  };
};

export type SuiviTaskInput = {
  projectId: string;
  sellerName: string;
  outcome: ConclusionOutcome | null;
  isExample: boolean;
  concludedAt: string | null;
  signedAt: string | null;
  // La date de première relance posée à la conclusion (M108).
  firstFollowUpOn: string | null;
  contacts: Pick<FollowUpContact, 'contactedAt' | 'nextFollowUpOn'>[];
  // Le plus récent point marché (ISO), null s'il n'y en a pas.
  lastPointAt: string | null;
  // Les points n'ont pas pu être lus : aucune tâche Point marché n'est déduite (une lecture en
  // échec n'est jamais lue comme « aucun point », M98).
  pointsUnknown?: boolean;
  // Les concurrents retenus du mandat (hors « Ne plus solliciter »), et ceux prêts à envoyer.
  competitorCount: number;
  readyCount: number;
  // La plus ancienne adresse prête (ISO) ; sinon le démarchage date de la signature.
  readySince?: string | null;
  // Les demandes de visite vivantes (ni annulées ni faites, acquéreur non archivé) sur ce mandat.
  // Lot D — `confirmed` : le jour et l'heure sont posés (« Confirmer la visite », M142) ;
  // `ofSaleBuyer` : l'acquéreur du compromis (une deuxième visite avant l'acte).
  visits: {
    requestedAt: string;
    buyerName: string | null;
    buyerId?: string;
    confirmed?: boolean;
    ofSaleBuyer?: boolean;
  }[];
  // Lot C — l'étape du mandat (`mandateStage`) et ses faits ; sans étape (un appelant d'avant le
  // lot C), le Point marché suit la règle d'avant. Aujourd'hui (AAAA-MM-JJ, à Paris) : le jour de
  // l'acte, « Préparer l'acte » devient « Noter la vente ».
  stage?: MandateStage | 'unknown' | null;
  life?: MandateLife;
  today?: string;
  // Lot D (Jean-Guy, 03/12) — le mandat est sous compromis, vendu ou terminé sans vente
  // (`mandateClosed`) : ni démarchage de ses concurrents, ni visite à organiser.
  mandateClosed?: boolean;
};

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// AAAA-MM-JJ + n jours.
export function addDays(day: string, days: number): string {
  const [, y, m, d] = DAY.exec(day) ?? [];
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d) + days)).toISOString().slice(0, 10);
}

// AAAA-MM-JJ + 1 mois, le même jour du mois ; le 31 donne le dernier jour du mois suivant.
export function addOneMonth(day: string): string {
  const [, y, m, d] = DAY.exec(day) ?? [];
  const year = Number(y);
  const month = Number(m); // 1 à 12 ; le mois suivant est l'index `month` en base 0
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(Number(d), lastDay))).toISOString().slice(0, 10);
}

// Le nombre de jours de `from` à `to` (AAAA-MM-JJ), positif si `to` est après.
export function daysBetween(from: string, to: string): number {
  const time = (day: string) => {
    const [, y, m, d] = DAY.exec(day) ?? [];
    return Date.UTC(Number(y), Number(m) - 1, Number(d));
  };
  return Math.round((time(to) - time(from)) / 86_400_000);
}

const dayOf = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : parisDay(date);
};

// Mission 130 — le jour où le vendeur est à relancer : la date posée avec la dernière relance
// (M105) ; avant toute relance, celle posée à la conclusion (M108) ; sinon, le lendemain du
// septième jour après le dernier contact (M96 : « au-delà de 7 jours »).
export function followUpDueOn(
  concludedAt: string | null,
  contacts: Pick<FollowUpContact, 'contactedAt' | 'nextFollowUpOn'>[],
  firstFollowUpOn: string | null,
): { day: string; posed: boolean } | null {
  const latest = sortContacts(contacts)[0];
  if (latest?.nextFollowUpOn) return { day: latest.nextFollowUpOn, posed: true };
  if (!latest && firstFollowUpOn) return { day: firstFollowUpOn, posed: true };
  const last = dayOf(latest?.contactedAt ?? concludedAt);
  return last ? { day: addDays(last, FOLLOW_UP_DUE_AFTER_DAYS + 1), posed: false } : null;
}

// Mission 130 — le prochain Point marché d'un mandat signé : un mois après la signature (la date
// du rendez-vous avant la M90), puis un mois après le dernier point.
export function nextMarketUpdateOn(
  signedAt: string | null,
  concludedAt: string | null,
  lastPointAt: string | null,
): string | null {
  const base = dayOf(lastPointAt) ?? dayOf(signedAt) ?? dayOf(concludedAt);
  return base ? addOneMonth(base) : null;
}

// Toutes les étapes d'un dossier, dues ou à venir, de la plus ancienne à la plus récente.
export function dossierTasks(input: SuiviTaskInput): SuiviTask[] {
  const base = { projectId: input.projectId, sellerName: input.sellerName };
  const tasks: SuiviTask[] = [];
  if (input.outcome === 'follow_up') {
    const due = followUpDueOn(input.concludedAt, input.contacts, input.firstFollowUpOn);
    if (due) tasks.push({ ...base, kind: 'follow_up', dueOn: due.day, datePosed: due.posed });
  }
  if (input.outcome === 'signed') {
    const signedDay = dayOf(input.signedAt) ?? dayOf(input.concludedAt);
    // Retouche 3 (Jean-Guy, 28/11) — le Point marché s'arrête dès l'offre acceptée.
    const marketRuns = input.stage === undefined || marketUpdateRuns(input.stage);
    if (input.competitorCount > 0 && !input.pointsUnknown && marketRuns) {
      const next = nextMarketUpdateOn(input.signedAt, input.concludedAt, input.lastPointAt);
      if (next) {
        tasks.push({
          ...base,
          kind: 'market_update',
          dueOn: next,
          lastPointOn: dayOf(input.lastPointAt),
        });
      }
    }
    if (input.readyCount > 0 && signedDay && !input.mandateClosed) {
      // Dû au plus tôt à la signature : une adresse trouvée avant ne range pas la tâche plus tôt.
      const readyOn = dayOf(input.readySince);
      tasks.push({
        ...base,
        kind: 'prospect',
        dueOn: readyOn && readyOn > signedDay ? readyOn : signedDay,
        count: input.readyCount,
        readyOn,
      });
    }
    tasks.push(...mandateLifeTasks(input, base));
    // Lot D — un mandat clos n'organise plus la visite d'un nouvel acquéreur : restent celles de
    // l'acquéreur du compromis ; les autres demandes restent sur Visites. Lot F (Jean-Guy, 03/12) —
    // une visite confirmée n'est plus « à organiser » : elle l'est déjà.
    const toOrganize = input.visits
      .filter((visit) => visit.confirmed !== true)
      .filter((visit) => !input.mandateClosed || visit.ofSaleBuyer === true);
    const visitTask = (
      visits: SuiviTaskInput['visits'],
      closedStage?: string,
    ): SuiviTask | null => {
      const sorted = [...visits].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
      const first = sorted[0];
      const firstDay = dayOf(first?.requestedAt);
      if (!first || !firstDay) return null;
      return {
        ...base,
        kind: 'visit',
        dueOn: firstDay,
        count: sorted.length,
        buyerName: first.buyerName,
        visitBuyers: sorted.flatMap((visit) =>
          visit.buyerId ? [{ id: visit.buyerId, name: visit.buyerName ?? '' }] : [],
        ),
        ...(closedStage ? { closedStage } : {}),
      };
    };
    const organize = visitTask(toOrganize);
    if (organize) tasks.push(organize);
    // Lot F (Jean-Guy, 03/12) — sur un mandat sous compromis, vendu ou terminé, une visite déjà
    // confirmée d'un autre acquéreur garde sa ligne, avec la mention : le conseiller le prévient.
    if (input.mandateClosed) {
      const warn = visitTask(
        input.visits.filter((visit) => visit.confirmed === true && visit.ofSaleBuyer !== true),
        input.stage && input.stage !== 'unknown' && input.stage in MANDATE_STAGE_LABELS
          ? MANDATE_STAGE_LABELS[input.stage]
          : 'Sous compromis, vendu ou terminé',
      );
      if (warn) tasks.push(warn);
    }
  }
  return sortTasks(tasks);
}

// Lot C — les tâches de la vie du mandat. Le renouvellement, tant que le mandat n'est ni sous
// compromis, ni vendu, ni terminé (question 19) ; l'acte, sous compromis, jusqu'à la vente notée.
function mandateLifeTasks(
  input: SuiviTaskInput,
  base: Pick<SuiviTask, 'projectId' | 'sellerName'>,
): SuiviTask[] {
  const { stage, life } = input;
  if (!life) return [];
  const tasks: SuiviTask[] = [];
  if ((stage === 'signed' || stage === 'offer_accepted') && life.endsOn) {
    tasks.push({
      ...base,
      kind: 'mandate_renewal',
      dueOn: addDays(life.endsOn, -RENEWAL_NOTICE_DAYS),
      endsOn: life.endsOn,
      tacit: life.tacitRenewal,
    });
  }
  if (stage === 'under_compromise' && life.deedPlannedOn) {
    const planned = life.deedPlannedOn;
    tasks.push(
      input.today != null && input.today >= planned
        ? { ...base, kind: 'sale_record', dueOn: planned, deedPlannedOn: planned }
        : {
            ...base,
            kind: 'deed_prepare',
            dueOn: addDays(planned, -DEED_NOTICE_DAYS),
            deedPlannedOn: planned,
          },
    );
  }
  return tasks;
}

// Par date d'échéance (la plus proche d'abord) : pour les tâches à venir.
export function sortTasks(tasks: SuiviTask[]): SuiviTask[] {
  return [...tasks].sort(
    (a, b) => a.dueOn.localeCompare(b.dueOn) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind],
  );
}

// Les tâches dues : par valeur, puis la plus ancienne d'abord.
export function sortDueTasks(tasks: SuiviTask[]): SuiviTask[] {
  return [...tasks].sort(
    (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.dueOn.localeCompare(b.dueOn),
  );
}

export function isTaskDue(task: SuiviTask, today: string): boolean {
  return task.dueOn <= today;
}

// Le retard en jours (0 : aujourd'hui) ; un démarchage ou une visite n'a pas de date prévue : dus
// dès qu'ils existent, jamais en retard.
export function taskLateDays(task: SuiviTask, today: string): number {
  // Lot C — le renouvellement n'est en retard qu'une fois la fin du mandat passée ; l'acte à
  // préparer ne l'est jamais (le jour de l'acte, il devient « Noter la vente »).
  if (task.kind === 'mandate_renewal') {
    return Math.max(0, daysBetween(task.endsOn ?? task.dueOn, today));
  }
  return task.kind === 'deed_prepare' ||
    task.kind === 'visit' ||
    task.kind === 'prospect' ||
    task.kind === 'propose_buyers' ||
    task.kind === 'buyer_watch' ||
    task.kind === 'offer_expiry' ||
    task.kind === 'offer_answer' ||
    task.kind === 'buyer_meeting' ||
    task.kind === 'buyer_weekly_report' ||
    task.kind === 'follow_up_early' ||
    task.kind === 'prospect_buyers'
    ? 0
    : Math.max(0, daysBetween(task.dueOn, today));
}

// La prochaine étape d'une carte : la plus ancienne, due ou à venir ; null pour un dossier clos.
// La prochaine étape d'une carte : sa tâche due de plus grande valeur, sinon la plus proche à venir.
export function nextStep(tasks: SuiviTask[], today: string): SuiviTask | null {
  const dues = sortDueTasks(tasks.filter((task) => isTaskDue(task, today)));
  return dues[0] ?? sortTasks(tasks)[0] ?? null;
}

export type SuiviTaskList = {
  // Les tâches dues aujourd'hui ou en retard, par valeur puis la plus ancienne d'abord.
  dues: SuiviTask[];
  // Sans tâche due : la prochaine tâche à venir, s'il y en a une.
  next: SuiviTask | null;
};

// « À faire aujourd'hui » : toute l'agence (M59), sans le dossier d'exemple (M97). Mission 132 —
// plus les tâches des acquéreurs (`buyerTasks`), qui ne tiennent à aucun dossier ; mission 134 —
// et celles des nouveaux biens à proposer.
export function buildSuiviTaskList(
  inputs: SuiviTaskInput[],
  now: Date,
  buyerTasks: SuiviTask[] = [],
): SuiviTaskList {
  const today = parisDay(now);
  const all = sortTasks([
    ...inputs.filter((input) => !input.isExample).flatMap(dossierTasks),
    ...buyerTasks,
  ]);
  const dues = sortDueTasks(all.filter((task) => isTaskDue(task, today)));
  return { dues, next: dues.length > 0 ? null : (all[0] ?? null) };
}
