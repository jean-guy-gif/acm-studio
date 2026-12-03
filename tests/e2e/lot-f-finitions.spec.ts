import { expect, test, type Locator, type Page } from './test';

import {
  demoCredentials,
  expectNoVerticalScroll,
  expectOneFilled,
  login,
  readSlowRevealNotes,
  renameDemoSeller,
  resetDemoByScreen,
} from './support';

// Lot F (Jean-Guy, 03/12) — les finitions, jouées sur la démo remise à zéro :
//  1. petits textes : « Bonjour Deborah, », un concurrent n'est pas « Dans l'agence », une visite
//     confirmée ne compte plus « à organiser », un nom de commune ne se coupe pas au trait d'union
//     sur téléphone, un seul bouton plein sur une Préparation vide ;
//  2. « Aujourd'hui » : la prospection compte pour une seule tâche ;
//  3. Visites, sur téléphone : une seule action par visite ;
//  4. le Live : le dernier écran tient à 1512 × 771, un seul bouton plein sur « Conclusion » ;
//  5. une visite confirmée sur un mandat clos porte sa mention (« Vendu par l'agence » : la maison
//     des Garnier, vendue dans la démo), dans « Aujourd'hui » et sur Visites ;
//  6. une révélation de prix de plus de 2 secondes est notée au journal, avec sa durée.
// `E2E_CAPTURES=1` range une capture par point dans `missions/maquettes/lot-f/` ; `E2E_PHASE=avant`
// prend les captures « avant » sur le code d'avant, sans rien vérifier.

const PHASE = process.env.E2E_PHASE === 'avant' ? 'avant' : 'apres';
const CHECK = PHASE === 'apres';
const HIDE_PREVIEW_TOOLBAR = 'vercel-live-feedback { display: none !important; }';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const MACBOOK = { width: 1512, height: 771 };

test.use({ realPhotos: process.env.E2E_CAPTURES === '1' });

async function capture(page: Page, name: string, target?: Locator): Promise<void> {
  if (process.env.E2E_CAPTURES !== '1') return;
  await page.addStyleTag({ content: HIDE_PREVIEW_TOOLBAR });
  const path = `missions/maquettes/lot-f/${name}-${PHASE}.png`;
  if (target) await target.screenshot({ path });
  else await page.screenshot({ path, fullPage: true });
}

async function openBuyer(page: Page, name: string): Promise<void> {
  await page.goto(`/acquereurs?vue=agence&q=${encodeURIComponent(name.split(' ').at(-1)!)}`);
  await page.getByRole('link', { name, exact: true }).first().click();
  await expect(page.getByTestId('buyer-name')).toHaveText(name);
}

test('les finitions du lot F, sur la démo', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  page.on('dialog', (dialog) => void dialog.accept());
  await page.setViewportSize(DESKTOP);
  await login(page, demoCredentials());
  await resetDemoByScreen(page);
  const garciaHref = await page
    .locator('[data-testid="demo-dossier"][data-stage="ready"] a')
    .first()
    .getAttribute('href');
  const garcia = /\/builder\/([^/?#]+)/.exec(garciaHref ?? '')?.[1];
  expect(garcia, 'Le dossier de Mme Garcia est introuvable').toBeTruthy();

  await test.step('2 et 5 — « Aujourd’hui » : la prospection comptée une fois ; la mention', async () => {
    await page.goto('/aujourdhui');
    const summary = page.getByTestId('today-summary');
    await expect(summary).toBeVisible();
    for (const toggle of await page.getByTestId('today-series-toggle').all()) {
      if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    }
    await capture(page, 'F2-aujourdhui');
    // Lot F bis — un seul point médian entre le détail et le retard.
    if (CHECK) expect(await page.getByTestId('today-page').innerText()).not.toMatch(/·\s*·/);
    if (CHECK) {
      // Le chiffre du haut : les tâches de chaque bloc, la prospection pour une seule.
      let expected = 0;
      for (const block of await page.getByTestId('today-block').all()) {
        const key = await block.getAttribute('data-block');
        const note = (await block.locator('h2 small').innerText()).replace(/^·\s*/, '');
        // L'Urgent dit « une vente en cours » : une ligne par tâche, jamais regroupée.
        expected +=
          key === 'prospecting'
            ? 1
            : key === 'urgent'
              ? await block.getByTestId('today-line').count()
              : Number(note);
      }
      await expect(summary).toContainText(`${expected} ${expected > 1 ? 'choses' : 'chose'}`);
    }
    const warned = page
      .getByTestId('today-task')
      .filter({ hasText: /prévenez la famille Moreau/ })
      .first();
    if (CHECK) {
      await expect(warned).toContainText('Vendu par l’agence : prévenez la famille Moreau');
      await capture(page, 'F5-aujourdhui-mention', warned);
    } else {
      await capture(
        page,
        'F5-aujourdhui-mention',
        page
          .getByTestId('today-task')
          .filter({ hasText: /Moreau/ })
          .first(),
      );
    }
  });

  await test.step('5 et 3 — Visites : la mention ; sur téléphone, une seule action', async () => {
    await page.goto('/visites');
    // La visite des Moreau confirmée pour demain, sur la maison des Garnier (vendue).
    const confirmed = page
      .getByTestId('visit-line')
      .filter({ hasText: 'La Colle-sur-Loup' })
      .filter({ has: page.getByTestId('visit-scheduled') })
      .first();
    await expect(confirmed).toBeVisible();
    await capture(page, 'F5-visites-mention', confirmed);
    if (CHECK) {
      await expect(confirmed.getByTestId('visit-closed-stage')).toHaveText('Vendu par l’agence');
      await expect(confirmed).toContainText('Prévenez la famille Moreau avant la visite.');
    }
    await page.setViewportSize(PHONE);
    await page.goto('/visites');
    await capture(page, 'F3-visites-telephone');
    if (CHECK) {
      for (const line of await page
        .getByTestId('visit-line')
        .filter({ hasNot: page.locator('[data-state="done"]') })
        .all()) {
        await expect(line.getByTestId('visit-links')).toBeHidden();
      }
      // Lot F bis — sous le bouton d'une visite confirmée, « Changer la date » reste en lien.
      const confirmedOnPhone = page
        .getByTestId('visit-line')
        .filter({ has: page.getByTestId('visit-scheduled') })
        .first();
      await expect(confirmedOnPhone.getByTestId('visit-change-date-phone')).toBeVisible();
      await expect(confirmedOnPhone.getByTestId('visit-change-date-phone')).toHaveText(
        'Changer la date',
      );
    }
    // 1 — un nom de commune à trait d'union, gardé d'un bloc sur téléphone.
    const hyphenated = page.getByTestId('visit-line').filter({ hasText: 'Mouans-Sartoux' }).first();
    await hyphenated.scrollIntoViewIfNeeded();
    await capture(page, 'F1-commune-telephone', hyphenated);
    if (CHECK) {
      await expect(
        hyphenated.locator('.whitespace-nowrap', { hasText: 'Mouans-Sartoux' }),
      ).toHaveCount(1);
    }
    await page.setViewportSize(DESKTOP);
  });

  await test.step('1 — une visite confirmée ne compte plus « à organiser »', async () => {
    await openBuyer(page, 'Famille Moreau');
    const summary = page.getByTestId('buyer-follow-up-summary');
    await capture(page, 'F1-son-suivi-visite-confirmee', page.getByTestId('buyer-follow-up'));
    if (CHECK) {
      await expect(summary).toContainText('1 visite à organiser');
      await expect(summary).toContainText('1 visite confirmée');
    }
  });

  await test.step('1 — un concurrent n’est pas « Dans l’agence »', async () => {
    await openBuyer(page, 'M. et Mme Roux');
    await page.goto(`${page.url().split('?')[0]!.split('#')[0]}/biens-ideaux`);
    const competitor = page
      .getByTestId('ideal-agency-hit')
      .filter({ hasText: 'Concurrents à prospecter' })
      .first();
    await expect(competitor).toBeVisible();
    await competitor.getByTestId('open-property-sheet').click();
    await page.getByTestId('sheet-retain').click();
    await page.getByTestId('sheet-close').click();
    const current = page.getByTestId('ideal-current-item').last();
    await expect(current).toBeVisible();
    await capture(page, 'F1-concurrent-dans-la-selection', current);
    if (CHECK) {
      await expect(current).toContainText('Concurrent à prospecter');
      await expect(current).not.toContainText('Dans l’agence');
    }
  });

  await test.step('1 — « Bonjour Deborah, » : le nom du dossier prend sa majuscule', async () => {
    expect(renameDemoSeller('M. et Mme Delmas', 'deborah')).toBe(1);
    await page.goto('/visites');
    // La deuxième visite des Rossi, sur l'appartement du mandat d'Antibes.
    const rossi = page
      .getByTestId('visit-line')
      .filter({ hasText: 'Antibes' })
      .filter({ hasText: 'Mandat signé' })
      .filter({ has: page.getByTestId('visit-done-open') })
      .first();
    await rossi.getByTestId('visit-done-open').click();
    const form = page.getByTestId('visit-done-form');
    await form.getByTestId('visit-opinion-interested').click();
    await form.getByTestId('visit-next-keep_searching').click();
    await form.getByTestId('visit-done-save').click();
    await expect(page).toHaveURL(/\/visites\?messages=[0-9a-f-]{36}/);
    const seller = page.getByTestId('visit-message-seller').first();
    await expect(seller).toBeVisible();
    await capture(page, 'F1-bonjour-deborah', seller);
    if (CHECK) {
      await expect(seller).toContainText('Bonjour Deborah,');
    }
  });

  await test.step('4 et 6 — le Live : la note de 1 à 10 et « Conclusion »', async () => {
    const since = new Date();
    await page.setViewportSize(MACBOOK);
    await page.goto(`/live/${garcia}`);
    await expect(page).toHaveURL(new RegExp(`/builder/${garcia}/lancer-le-live$`));
    await page.getByTestId('launch-for-real').click();
    const start = page.locator('main button.btn-filled').first();
    await expect(start).toBeVisible({ timeout: 90_000 });
    await expect(page.locator('[data-photos-preloaded="true"]')).toHaveCount(1, {
      timeout: 120_000,
    });
    await start.click();
    const main = page.locator('main');
    await expect(main).not.toHaveAttribute('data-live-page', 'intro', { timeout: 30_000 });
    const radio = async (field: string, value?: string) => {
      const input = main.locator(`input[name="${field}"]${value ? `[value="${value}"]` : ''}`);
      if ((await input.count()) === 0 || (await input.first().isChecked())) return;
      await input.first().locator('xpath=ancestor::label[1]').click();
    };
    // 6 — la première révélation d'un prix, ralentie de 2,5 s : elle est notée au journal.
    let slowDone = false;
    let conclusionSeen = false;
    for (let step = 0; step < 70; step += 1) {
      const type = (await main.getAttribute('data-live-page')) ?? '';
      if (type === 'closing_question') break;
      await radio('seller_property_confirmed', 'yes');
      await radio('seller_serious_competitor', 'yes');
      await radio('seller_most_dangerous_comparable_id');
      const price = main.locator('input[data-price-for]').first();
      let slowNow = false;
      if (
        (await price.count()) > 0 &&
        (await price.isVisible()) &&
        (await price.inputValue()) === ''
      ) {
        const field = await price.getAttribute('data-price-for');
        await price.fill('745000');
        if (field === 'commercialization_price') {
          await page.getByRole('button', { name: 'Enregistrer le prix' }).click();
          await expect(page.getByText('Prix de commercialisation enregistré.')).toBeVisible();
        }
        slowNow = field === 'seller_estimated_listing_price' && !slowDone;
      }
      if (type === 'conclusion' && !conclusionSeen) {
        conclusionSeen = true;
        await capture(page, 'F4-conclusion');
        if (CHECK) {
          // Le bouton plein du Live (`ctaPrimary`, fond de la marque) : « Valider et continuer »
          // seul ; « Enregistrer le prix » est en contour (`ctaOutline`).
          const filled = await page
            .locator('button[class*="bg-brand-deep"]')
            .evaluateAll((elements) =>
              elements
                .filter((element) => element.checkVisibility())
                .map((element) => (element.textContent ?? '').trim()),
            );
          expect(filled, 'Live — Conclusion : un seul bouton plein').toHaveLength(1);
          await expect(page.getByRole('button', { name: 'Enregistrer le prix' })).not.toHaveClass(
            /bg-brand-deep/,
          );
        }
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
      if (slowNow) {
        slowDone = true;
        let armed = true;
        await page.route('**/*', async (route) => {
          if (armed && route.request().method() === 'POST') {
            armed = false;
            await new Promise((resolve) => setTimeout(resolve, 2_500));
          }
          await route.continue();
        });
      }
      const before = `${type}|${await page.locator('[data-live-step]').textContent()}|${await main.textContent()}`;
      await next.click();
      await expect
        .poll(
          async () =>
            `${await main.getAttribute('data-live-page')}|${await page.locator('[data-live-step]').textContent()}|${await main.textContent()}`,
          { timeout: 60_000 },
        )
        .not.toBe(before);
      if (slowNow) await page.unroute('**/*');
    }
    await expect(main).toHaveAttribute('data-live-page', 'closing_question');
    await main.getByRole('button', { name: '7', exact: true }).click();
    await expect(main.locator('textarea[name="seller_launch_readiness_missing"]')).toBeVisible();
    await capture(page, 'F4-derniere-ecran');
    if (CHECK) {
      await expectNoVerticalScroll(page, 'Live — la note de 1 à 10, à 1512 × 771');
      await expect
        .poll(() => readSlowRevealNotes(since).length, { timeout: 30_000 })
        .toBeGreaterThan(0);
      console.log(`Journal : ${readSlowRevealNotes(since).join(' | ')}`);
    }
  });
});

test('1 — une Préparation vide : un seul bouton plein', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await login(page);
  await page.goto('/builder');
  const empty = page.getByText('Aucun dossier en cours.');
  test.skip(
    (await empty.count()) === 0,
    'L’agence de test a des dossiers : la Préparation n’est pas vide.',
  );
  await capture(page, 'F1-preparation-vide');
  if (CHECK) await expectOneFilled(page, 'Préparation vide');
});
