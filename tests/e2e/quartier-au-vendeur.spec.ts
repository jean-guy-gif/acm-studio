import { expect, test, type Page } from './test';

import {
  demoCredentials,
  expectNoHorizontalScroll,
  expectNoVerticalScroll,
  expectOneFilled,
  login,
  resetDemoByScreen,
  openStudyLinkOnPhone,
  expectStudyPrintedWell,
  studyPrintedPages,
} from './support';

// Mission 159 — le quartier montré au vendeur, sur l'URL d'essai, avec le compte de l'agence de
// démonstration (remise à zéro avant et après ; « Préparer ma démo » ne sème rien) :
//   1. Bien vendeur : « Créer le lien « Vivre ici » » prépare le dossier d'adresse de démonstration ;
//   2. « Avant le rendez-vous » : rien coché d'avance ; on coche tous les blocs lus, le compteur suit,
//      « Enregistrer le choix », relu après rechargement ; le déroulé compte les écrans ;
//      lot « Quartier » (10/12) : l'étape 1 de « Votre décision de prix », les six ventes proposées
//      cochées d'avance, une décochée, et « Enregistrer la décision » qui emporte aussi le quartier ;
//   3. l'Étude de marché : les blocs cochés, « telles qu'au … », jamais Academia ni la valeur
//      indicative ;
//   4. le Live de Mme Garcia : les blocs du quartier juste après « Votre valeur perçue », les ventes
//      réelles juste avant « Analyse des prix » ; chaque écran du quartier tient sans défiler aux trois
//      fenêtres de la tablette, en français et en anglais ;
//   5. le Live commencé : le choix ne se modifie plus.

const TABLETS = [
  { width: 1024, height: 700 },
  { width: 1180, height: 750 },
  { width: 820, height: 1110 },
] as const;
// Correctifs 161 — ni la rue inventée du dossier de démonstration d'Academia (« Avenue de la
// Demonstration »), ni le mot, devant le vendeur (M114).
const FORBIDDEN = /[Aa]cademia|[Ee]stimation|[Vv]aleur indicative|[Ff]iabilit|[Dd][eé]monstration/;

async function garciaId(page: Page): Promise<string> {
  const href = await page
    .locator('[data-testid="demo-dossier"][data-stage="ready"] a')
    .first()
    .getAttribute('href');
  const id = /\/builder\/([^/]+)\//.exec(href ?? '')?.[1];
  expect(id, 'Le dossier de démo « ready » est introuvable').toBeTruthy();
  return id!;
}

// Academia ne répond pas (panne, délai) : la spec s'arrête proprement, notée « skipped » avec ce
// message, sans faire échouer le reste de la suite (Jean-Guy, 18/11). Un écran qui manquerait alors
// qu'Academia a répondu reste, lui, un échec.
const ACADEMIA_DOWN = 'Academia ne répond pas';
async function waitForAcademia(
  page: Page,
  answered: () => Promise<boolean>,
  failedTestId: string,
  timeout: number,
): Promise<void> {
  let outcome = 'waiting' as 'answered' | 'failed' | 'waiting';
  try {
    await expect
      .poll(
        async () => {
          if (await answered()) outcome = 'answered';
          else if ((await page.getByTestId(failedTestId).count()) > 0) outcome = 'failed';
          else outcome = 'waiting';
          return outcome;
        },
        { timeout, intervals: [1_000, 2_000, 5_000] },
      )
      .not.toBe('waiting');
  } catch {
    // Le délai est dépassé : Academia n'a pas répondu.
  }
  if (outcome !== 'answered') {
    const detail =
      outcome === 'failed'
        ? ((await page.getByTestId(failedTestId).first().textContent()) ?? '').trim()
        : `aucune réponse en ${Math.round(timeout / 1000)} s`;
    test.skip(true, `${ACADEMIA_DOWN} (${detail})`);
  }
}

async function switchLanguage(page: Page): Promise<void> {
  await page.getByTestId('live-options').click();
  await page.getByTestId('live-language').click();
  await expect(page.locator('[role="menu"]')).toHaveCount(0, { timeout: 30_000 });
}

async function checkScreen(page: Page, label: string): Promise<void> {
  for (const pass of ['', ' · autre langue']) {
    for (const size of TABLETS) {
      await page.setViewportSize(size);
      await expectNoVerticalScroll(page, `${label}${pass} (${size.width} × ${size.height})`);
      await expectNoHorizontalScroll(page, `${label}${pass} (${size.width} × ${size.height})`);
    }
    await page.setViewportSize(TABLETS[0]);
    expect(await page.locator('main').innerText(), label).not.toMatch(FORBIDDEN);
    await switchLanguage(page);
  }
}

test('le quartier coché bloc par bloc, au Live et dans l’Étude de marché', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  page.on('dialog', (dialog) => void dialog.accept());
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page, demoCredentials());
  await resetDemoByScreen(page);
  const garcia = await garciaId(page);
  const checked: string[] = [];
  let keptSales = 0;

  try {
    await test.step('Bien vendeur : le dossier d’adresse de démonstration', async () => {
      await page.goto(`/builder/${garcia}/property`);
      await page.getByTestId('living-here-create').click();
      await waitForAcademia(
        page,
        async () => (await page.getByTestId('living-here-create').count()) === 0,
        'living-here-failed',
        150_000,
      );
    });

    await test.step('Avant le rendez-vous : coché bloc par bloc, enregistré, relu', async () => {
      await page.goto(`/builder/${garcia}/avant-rendez-vous`);
      const panel = page.getByTestId('neighbourhood-choice');
      // Le dossier d'adresse lu (« Votre fourchette » s'affiche dès qu'il l'est), puis le quartier
      // (la vue « bien-client », un second appel) : Academia a répondu aux deux.
      await waitForAcademia(
        page,
        async () => (await page.getByTestId('your-range').count()) > 0,
        'address-view-failed',
        60_000,
      );
      await waitForAcademia(
        page,
        async () => (await panel.count()) > 0,
        'neighbourhood-choice-failed',
        60_000,
      );
      await expect(panel).toBeVisible({ timeout: 60_000 });
      // Côté conseiller non plus, la rue inventée du dossier de démonstration ne s'écrit pas (M114).
      expect(await page.getByTestId('address-view').innerText()).not.toMatch(/d[eé]monstration/i);
      await expect(panel).toContainText('1 · Le quartier montré au vendeur');
      await expect(page.getByTestId('neighbourhood-choice-count')).toHaveText(
        'Aucun écran ajouté au Live',
      );
      // Les blocs seuls : les ventes, une fois « Ventes réelles » coché, ont leurs propres cases.
      const boxes = panel.locator('input[data-testid^="neighbourhood-choice-"]');
      const count = await boxes.count();
      expect(count, 'Aucun bloc lisible').toBeGreaterThan(1);
      for (let i = 0; i < count; i += 1) {
        await expect(boxes.nth(i)).not.toBeChecked();
        await boxes.nth(i).check();
        const id = (await boxes.nth(i).getAttribute('data-testid'))!.replace(
          'neighbourhood-choice-',
          '',
        );
        checked.push(id);
      }
      await expect(page.getByTestId('neighbourhood-choice-count')).toContainText(
        `${count} écrans ajoutés au Live · environ`,
      );
      // Lot « Quartier » — les ventes une par une : les six proposées cochées d'avance ; on en
      // décoche une, puis « Enregistrer la décision », le bouton plein, emporte aussi le quartier.
      if (checked.includes('ventes')) {
        const salesCount = page.getByTestId('sales-choice-count');
        await expect(salesCount).toHaveText(/^\d+ ventes? cochées? sur \d+$/);
        const proposed = Number((await salesCount.innerText()).split(' ')[0]);
        expect(proposed).toBe(
          Math.min(6, Number((await salesCount.innerText()).split(' ').at(-1))),
        );
        if (proposed > 1) {
          await page.getByTestId('sales-choice-row').locator('input:checked').first().uncheck();
          keptSales = proposed - 1;
        } else {
          keptSales = proposed;
        }
        await expect(salesCount).toContainText(`${keptSales} vente`);
        await page.getByRole('button', { name: 'Enregistrer la décision' }).click();
        await expect(page.getByText('Décision et choix du quartier enregistrés.')).toBeVisible({
          timeout: 60_000,
        });
      } else {
        await panel.getByRole('button', { name: 'Enregistrer le choix du quartier' }).click();
      }
      await expect(panel.getByRole('status')).toHaveText(
        'Choix enregistré : le Live et les documents montreront ces blocs.',
        { timeout: 60_000 },
      );
      await page.reload();
      await expect(page.getByTestId('neighbourhood-choice')).toBeVisible({ timeout: 60_000 });
      for (const id of checked) {
        await expect(page.getByTestId(`neighbourhood-choice-${id}`)).toBeChecked();
      }
      if (checked.includes('ventes')) {
        await expect(page.getByTestId('sales-choice-count')).toContainText(`${keptSales} vente`);
      }
      await expect(page.locator('main')).toContainText('Votre quartier,');
      await expectOneFilled(page, 'Avant le rendez-vous (quartier)');
    });

    await test.step('L’Étude de marché : les blocs cochés, figés, sans Academia', async () => {
      await page.goto(`/builder/${garcia}/etude-de-marche`);
      const study = page.getByTestId('market-study');
      await expect(study).toBeVisible({ timeout: 60_000 });
      // Lot « Quartier » (planches Q2, Q3), corrections du 10/12 — une page entière par bloc qui a
      // quelque chose à montrer (les permis, les risques, l'urbanisme), puis « en bref » pour le
      // reste (les habitants, la copropriété, un bloc vide), chacune avec son titre et son numéro ;
      // les ventes, leur propre chapitre.
      await expect(study.getByTestId('study-quartier')).toBeVisible();
      await expect(study).toContainText('Informations publiques telles qu’au');
      const blocks = checked.filter((id) => id !== 'ventes');
      const shown = await study
        .locator('[data-study-page="quartier"] [data-study-block]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-study-block')));
      expect(shown.length).toBeGreaterThan(0);
      expect(shown.length).toBeLessThanOrEqual(blocks.length);
      expect(shown.filter((block) => block !== 'en-bref')).toEqual(
        ['permis', 'risques', 'urbanisme'].filter((block) => shown.includes(block)),
      );
      if (blocks.includes('risques')) expect(shown).toContain('risques');
      if (blocks.includes('population') || blocks.includes('copropriete'))
        expect(shown.at(-1)).toBe('en-bref');
      await expect(
        study.locator('[data-study-page="quartier"] [data-testid="study-chapter-title"]'),
      ).toHaveCount(shown.length);
      // Toutes numérotées, à la suite.
      const numbers = await study
        .locator('[data-study-page="quartier"] header > span:first-child')
        .allInnerTexts();
      expect(numbers).toHaveLength(shown.length);
      expect(numbers.map(Number)).toEqual(numbers.map((_, index) => Number(numbers[0]) + index));
      if (checked.includes('risques'))
        await expect(study.locator('[data-study-gauge]').first()).toBeVisible();
      if (checked.includes('ventes')) {
        await expect(study.getByTestId('study-sales')).toBeVisible();
        // Lot « Quartier » — l'Étude montre exactement les ventes cochées.
        await expect(
          study.locator('[data-study-page="sales"]').first().locator('tbody tr'),
        ).toHaveCount(keptSales);
      }
      expect(await study.innerText()).not.toMatch(FORBIDDEN);
    });

    // Correctifs 161 — la règle de Laurent (19/11) : les ventes par type et surface, toutes pièces
    // confondues ; 37 sur le dossier de démonstration. Le titre dit le type et la fourchette de
    // surface ; la frise n'écrit jamais deux prix l'un sur l'autre ; imprimé, le bloc tient sur une
    // page A4.
    if (checked.includes('ventes')) {
      await test.step('Les ventes : par surface, lisibles, sur une page imprimée', async () => {
        const study = page.getByTestId('market-study');
        // Lot « Quartier » (planche Q2) — la page des ventes : le titre-conclusion, la fourchette de
        // surface, les grands chiffres, le tableau des ventes cochées ; plus de frise dans l'Étude.
        const block = study.locator('[data-study-page="sales"]');
        await expect(block.getByTestId('study-chapter-title')).toContainText(
          /(maisons|appartements) comme (la|le) vôtre se sont vendu(e)?s autour de chez vous/,
        );
        await expect(block).toContainText(/de \d+ à \d[\d\u202f\u00a0]*\u00a0m²/);
        await expect(block.locator('[data-study-kpis] > div')).toHaveCount(3);
        await expect(block.locator('svg')).toHaveCount(0);
        // Imprimées, les pages où sont les ventes ne débordent pas de leur feuille A4.
        await page.emulateMedia({ media: 'print' });
        await page.setViewportSize({ width: 794, height: 1123 });
        const overflow = await page
          .locator('[data-print-body]:has([data-chapter="sales"])')
          .evaluateAll((bodies) =>
            bodies.some(
              (body) =>
                body.getBoundingClientRect().height > Number(body.getAttribute('data-room-px')) + 1,
            ),
          );
        expect(overflow).toBe(false);
        await page.emulateMedia({ media: 'screen' });
        await page.setViewportSize({ width: 1280, height: 900 });
      });
    }

    // Mission 163 A — tous les blocs cochés, ventes comprises : les pages dans l'ordre de la maquette
    // M163-fil-conducteur, et imprimée, une page A4 par page. Mission 163 C — Mme Garcia n'a pas de
    // prix convenu : pas de « Où se place votre prix ». Lot « Quartier » : une page par bloc coché.
    await test.step('L’Étude en fil conducteur : les pages dans l’ordre, imprimées sans débord', async () => {
      await page.goto(`/builder/${garcia}/etude-de-marche`);
      await expect(page.getByTestId('market-study')).toBeVisible({ timeout: 60_000 });
      const pages = await page
        .locator('[data-study-page]')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-study-page')));
      if (checked.includes('ventes') && checked.length === 6) {
        const quartierPages = pages.filter((name) => name === 'quartier').length;
        expect(pages).toEqual([
          'cover',
          'summary',
          'competitors',
          'competitors',
          'sales',
          ...Array.from({ length: quartierPages }, () => 'quartier'),
          'next',
        ]);
        // Les habitants et la copropriété partagent la page « en bref » : jamais cinq pages.
        expect(quartierPages).toBeLessThanOrEqual(4);
      }
      // Correctifs 163 — imprimée, une page de PDF par page décidée par le code ; et, quartier et
      // ventes compris, les règles des pages imprimées : pleines, numérotées, les renvois justes,
      // l'avis de chaque chapitre avec lui quand il y tient (celui du quartier avait quitté sa page
      // sur une hauteur mal comptée, Jean-Guy, 23/11).
      expect(await studyPrintedPages(page)).toBe(await page.locator('[data-print-page]').count());
      await expectStudyPrintedWell(page);
      // Le lien public, ventes et quartier compris, sur téléphone.
      await openStudyLinkOnPhone(page);
    });

    await test.step('Le Live : à leur place, sans défiler, dans les deux langues', async () => {
      await page.setViewportSize(TABLETS[0]);
      await page.goto(`/live/${garcia}`);
      await expect(page).toHaveURL(new RegExp(`/builder/${garcia}/lancer-le-live$`));
      await page.getByTestId('launch-for-real').click();
      const start = page.locator('main button.btn-filled').first();
      await expect(start).toBeVisible({ timeout: 90_000 });
      // « Démarrer » attend la fin du préchargement des photos (M144), comme au rendez-vous.
      await expect(page.locator('[data-photos-preloaded="true"]')).toHaveCount(1, {
        timeout: 120_000,
      });
      await start.click();
      const main = page.locator('main');
      await expect(main).not.toHaveAttribute('data-live-page', 'intro', { timeout: 30_000 });

      const order: string[] = [];
      const radio = async (field: string, value?: string) => {
        const input = main.locator(`input[name="${field}"]${value ? `[value="${value}"]` : ''}`);
        if ((await input.count()) === 0 || (await input.first().isChecked())) return;
        await input.first().locator('xpath=ancestor::label[1]').click();
      };
      for (let step = 0; step < 60; step += 1) {
        const type = (await main.getAttribute('data-live-page')) ?? '';
        order.push(type);
        if (type === 'price_analysis') break;
        if (type === 'neighbourhood_block' || type === 'neighbourhood_sales') {
          await expect(main.locator('[data-testid^="live-neighbourhood-"]')).toBeVisible();
          await checkScreen(page, `quartier · ${order.length}`);
        }
        // Lot « Quartier » — l'écran des ventes du Live : exactement les ventes cochées sur la frise.
        if (type === 'neighbourhood_sales' && keptSales > 0) {
          await expect(
            main.locator('[data-testid="live-neighbourhood-ventes"] svg circle'),
          ).toHaveCount(keptSales);
        }
        await radio('seller_property_confirmed', 'yes');
        await radio('seller_serious_competitor', 'yes');
        await radio('seller_most_dangerous_comparable_id');
        const price = main.locator('input[data-price-for]').first();
        if (
          (await price.count()) > 0 &&
          (await price.isVisible()) &&
          (await price.inputValue()) === ''
        ) {
          await price.fill('745000');
        }
        const days = main.locator('input[name="seller_estimated_days_on_market"]').first();
        if (
          (await days.count()) > 0 &&
          (await days.isVisible()) &&
          (await days.isEditable()) &&
          (await days.inputValue()) === ''
        ) {
          await days.fill('60');
        }
        const button = page.getByTestId('live-validate');
        const next =
          (await button.count()) > 0
            ? button
            : page.getByRole('button', { name: /Valider et continuer/ }).last();
        await expect(next).toBeEnabled({ timeout: 30_000 });
        const before = `${type}|${await main.textContent()}`;
        await next.click();
        await expect
          .poll(
            async () => `${await main.getAttribute('data-live-page')}|${await main.textContent()}`,
            {
              timeout: 60_000,
            },
          )
          .not.toBe(before);
      }
      // Les blocs du quartier juste après « Votre valeur perçue » (une fois confirmée) ; les ventes
      // juste avant « Analyse des prix ».
      const blocks = checked.filter((id) => id !== 'ventes').length;
      const first = order.indexOf('neighbourhood_block');
      expect(order[first - 1]).toBe('seller_perceived_price');
      expect(order.filter((type) => type === 'neighbourhood_block')).toHaveLength(blocks);
      if (checked.includes('ventes')) {
        expect(order.at(-2)).toBe('neighbourhood_sales');
      }
      expect(order.at(-1)).toBe('price_analysis');
    });

    await test.step('Le Live commencé : le choix ne se modifie plus', async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/builder/${garcia}/avant-rendez-vous`);
      const panel = page.getByTestId('neighbourhood-choice');
      await expect(panel).toContainText(
        'Le Live a commencé : le quartier montré au vendeur ne se modifie plus.',
        { timeout: 60_000 },
      );
      await expect(panel.locator('input[type="checkbox"]').first()).toBeDisabled();
      await expect(
        panel.getByRole('button', { name: 'Enregistrer le choix du quartier' }),
      ).toHaveCount(0);
    });
  } finally {
    // La remise à zéro part d'une page qui a le menu, jamais de la scène du Live.
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/builder');
    await resetDemoByScreen(page);
  }
});
