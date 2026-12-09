import { expect, test } from './test';

import { expectOneFilled, login, openAccountMenu } from './support';

// Lot L — « Pilotage », pour les opérateurs seuls. Un compte qui n'est pas opérateur ne voit ni la
// page (introuvable), ni l'export (404), ni l'entrée du menu. Quand le compte des tests est
// opérateur sur l'essai (`ACM_OPERATOR_EMAILS` de la branche `essai`, geste de Jean-Guy, et
// `E2E_OPERATOR=1` dans `.env.e2e.local`), la spec joue la vue de l'opérateur : sur la base d'essai,
// aucune agence ne compte (la démonstration et les tests ne comptent jamais), la page ne montre donc
// que des totaux à zéro ; la preuve des chiffres est le test SQL (`supabase/tests/pilotage.sql`).

const operator = process.env.E2E_OPERATOR === '1';

test('un compte qui n’est pas opérateur ne voit pas le pilotage', async ({ page }) => {
  test.skip(
    operator,
    'Le compte des tests est opérateur sur l’essai : la vue de l’opérateur se joue.',
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page);

  const menu = await openAccountMenu(page);
  await expect(menu.getByRole('menuitem', { name: /^Pilotage/ })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.goto('/pilotage');
  await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
  await expect(page.getByTestId('pilotage-vendeur')).toHaveCount(0);

  const exported = await page.request.get('/pilotage/export');
  expect(exported.status()).toBe(404);
  expect(await exported.text()).not.toContain('Mois;Agence');
});

test('un opérateur lit des compteurs, par mois, et les exporte', async ({ page }) => {
  test.skip(!operator, 'Le compte des tests n’est pas opérateur sur l’essai (E2E_OPERATOR).');
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page);

  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: /^Pilotage/ }).click();
  await expect(page).toHaveURL(/\/pilotage$/);
  await expect(page.getByRole('heading', { name: 'Pilotage', level: 1 })).toBeVisible();

  for (const section of ['vendeur', 'acquereur', 'refus', 'prospection', 'plateforme']) {
    await expect(page.getByTestId(`pilotage-${section}`)).toBeVisible();
  }
  await expect(
    page.getByTestId('pilotage-vendeur').getByRole('columnheader', { name: 'Total' }),
  ).toBeVisible();
  await expect(page.getByTestId('pilotage-vendeur-mandats_signes')).toContainText('Mandats signés');
  await expectOneFilled(page, 'Pilotage');

  // Le mois d'avant, par la flèche : l'adresse le porte.
  await page.getByRole('link', { name: 'Mois précédent' }).click();
  await expect(page).toHaveURL(/\/pilotage\?mois=\d{4}-\d{2}$/);
  await expect(page.getByTestId('pilotage-month')).not.toHaveValue('');
  await expect(page.getByTestId('pilotage-vendeur')).toBeVisible();

  const exported = await page.request.get('/pilotage/export');
  expect(exported.status()).toBe(200);
  expect(exported.headers()['content-type']).toContain('text/csv');
  expect(exported.headers()['cache-control']).toContain('no-store');
  const csv = await exported.text();
  expect(csv.replace(/^\uFEFF/, '').startsWith('Mois;Agence;Dossiers vendeur créés')).toBe(true);
  expect(csv).toContain('2026-08;Total;');
});
