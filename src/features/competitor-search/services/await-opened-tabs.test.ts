import { describe, expect, it } from 'vitest';

import {
  TABS_POLL_MS,
  TABS_WAIT_MS,
  awaitOpenedTabs,
  countOurTabs,
} from '@/features/competitor-search/services/await-opened-tabs';

// Défaut vu en production le 07/12 (Jean-Guy, biens idéaux à Antibes) — les onglets fermés, puis
// « Relire les portails » : l'extension rouvre les onglets en arrière-plan, mais la lecture part
// aussitôt, avant que Chrome leur ait donné leur adresse, et ne voit aucun onglet. La lecture
// attend donc que les onglets ouverts soient là.

const ours = (url: string) => url.includes('antibes');

// Une liste d'onglets qui se remplit au fil du temps : chaque appel rend l'état suivant.
function lister(states: (readonly string[] | null)[]) {
  let calls = 0;
  return {
    list: async () => states[Math.min(calls++, states.length - 1)] ?? null,
    calls: () => calls,
  };
}

function clock() {
  let time = 0;
  return {
    now: () => time,
    sleep: async (ms: number) => {
      time += ms;
    },
  };
}

describe('awaitOpenedTabs — la lecture attend les onglets rouverts', () => {
  it('attend que les onglets ouverts aient leur adresse, puis rend la main', async () => {
    const tabs = lister([
      [],
      ['https://www.seloger.com/recherche/antibes-06600'],
      [
        'https://www.seloger.com/recherche/antibes-06600',
        'https://www.bienici.com/recherche/achat/antibes-06600',
      ],
    ]);
    const time = clock();
    const ready = await awaitOpenedTabs({
      before: 0,
      opened: 2,
      list: tabs.list,
      isOurs: ours,
      ...time,
    });
    expect(ready).toBe(true);
    expect(tabs.calls()).toBe(3);
    expect(time.now()).toBe(2 * TABS_POLL_MS);
  });

  it('compte les onglets déjà ouverts de cette recherche, pas ceux d’une autre', async () => {
    const tabs = lister([
      ['https://www.bienici.com/recherche/achat/antibes-06600', 'https://www.seloger.com/nice'],
      [
        'https://www.bienici.com/recherche/achat/antibes-06600',
        'https://www.seloger.com/nice',
        'https://www.green-acres.fr/immobilier/antibes',
      ],
    ]);
    const ready = await awaitOpenedTabs({
      before: 1,
      opened: 1,
      list: tabs.list,
      isOurs: ours,
      ...clock(),
    });
    expect(ready).toBe(true);
    expect(tabs.calls()).toBe(2);
  });

  it('aucun onglet ouvert : rien à attendre, l’extension n’est pas interrogée', async () => {
    const tabs = lister([[]]);
    expect(await awaitOpenedTabs({ before: 2, opened: 0, list: tabs.list, isOurs: ours })).toBe(
      true,
    );
    expect(tabs.calls()).toBe(0);
  });

  it('un onglet qui ne vient pas : la lecture part au bout du délai avec ce qui est là', async () => {
    const tabs = lister([['https://www.seloger.com/recherche/antibes-06600']]);
    const time = clock();
    const ready = await awaitOpenedTabs({
      before: 0,
      opened: 2,
      list: tabs.list,
      isOurs: ours,
      ...time,
    });
    expect(ready).toBe(false);
    expect(time.now()).toBe(TABS_WAIT_MS);
  });

  it('une liste illisible n’est jamais lue comme « tout est là » : on attend encore', async () => {
    const tabs = lister([null, null, ['https://www.seloger.com/recherche/antibes-06600']]);
    const ready = await awaitOpenedTabs({
      before: 0,
      opened: 1,
      list: tabs.list,
      isOurs: ours,
      ...clock(),
    });
    expect(ready).toBe(true);
    expect(tabs.calls()).toBe(3);
  });
});

describe('countOurTabs — les onglets de cette recherche avant l’ouverture', () => {
  it('compte les seuls onglets de cette recherche ; illisible : zéro', async () => {
    expect(
      await countOurTabs(
        async () => [
          'https://www.seloger.com/recherche/antibes-06600',
          'https://www.seloger.com/nice',
        ],
        ours,
      ),
    ).toBe(1);
    expect(await countOurTabs(async () => null, ours)).toBe(0);
  });
});
