// Défaut vu en production le 07/12 (Jean-Guy, biens idéaux à Antibes) — l'extension crée les
// onglets des portails en arrière-plan ; tant que Chrome n'a pas reçu la première réponse du
// portail, l'onglet n'a pas encore d'adresse, et la lecture ne le voit pas : « Relire les
// portails », qui lit aussitôt après avoir rouvert les onglets fermés, disait « Aucun onglet …
// n'a pu être lu ». Avant de lire, on attend donc que les onglets ouverts soient là : le compte
// des onglets de CETTE recherche (`isOurs`) atteint celui d'avant l'ouverture plus les onglets
// ouverts, ou le délai passe et la lecture part avec ce qui est là — un portail qui manque se dit
// alors, comme avant (« aucune page lue — Relire les portails »). La lecture elle-même attend
// ensuite que chaque page soit construite (mission 46). L'extension n'est pas modifiée.

export const TABS_WAIT_MS = 15_000;
export const TABS_POLL_MS = 500;

// Les adresses des onglets de recherche ouverts ; null : la liste n'a pas pu être lue.
export type SearchTabLister = () => Promise<readonly string[] | null>;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function countOurTabs(
  list: SearchTabLister,
  isOurs: (url: string) => boolean,
): Promise<number> {
  const urls = await list();
  return urls == null ? 0 : urls.filter(isOurs).length;
}

// Vrai : tous les onglets ouverts sont là ; faux : le délai est passé.
export async function awaitOpenedTabs({
  before,
  opened,
  list,
  isOurs,
  timeoutMs = TABS_WAIT_MS,
  pollMs = TABS_POLL_MS,
  sleep = pause,
  now = () => Date.now(),
}: {
  before: number;
  opened: number;
  list: SearchTabLister;
  isOurs: (url: string) => boolean;
  timeoutMs?: number;
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}): Promise<boolean> {
  if (opened <= 0) return true;
  const target = before + opened;
  const start = now();
  for (;;) {
    const urls = await list();
    // Une liste illisible n'est jamais lue comme « tout est là » (M98) : on attend encore.
    if (urls != null && urls.filter(isOurs).length >= target) return true;
    if (now() - start >= timeoutMs) return false;
    await sleep(pollMs);
  }
}
