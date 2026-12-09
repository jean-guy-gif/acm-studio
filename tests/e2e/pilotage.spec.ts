import { expect, test } from './test';

import { expectOneFilled, login, openAccountMenu } from './support';

// Lot L — « Pilotage », pour les opérateurs seuls. Le compte des tests, qui n'est pas opérateur, ne
// voit ni la page (introuvable), ni l'export (404), ni l'entrée du menu. La vue de l'opérateur se
// joue avec un compte à part, opérateur sur l'essai seulement (`E2E_OPERATOR_EMAIL` et
// `E2E_OPERATOR_PASSWORD` dans `.env.e2e.local`, son adresse dans `ACM_OPERATOR_EMAILS` de la branche
// `essai`) : jamais le compte des tests partagé, qu'un opérateur ouvrirait à la lecture des notes
// par l'IA (payante) et à d'autres écrans (relecteur, 09/12). Sur la base d'essai, aucune agence ne
// compte (la démonstration et les tests ne comptent jamais) : la page n'y montre que des totaux à
// zéro ; la preuve des chiffres est le test SQL (`supabase/tests/pilotage.sql`).

const operatorEmail = process.env.E2E_OPERATOR_EMAIL;
const operatorPassword = process.env.E2E_OPERATOR_PASSWORD;

test('un compte qui n’est pas opérateur ne voit pas le pilotage', async ({ page }) => {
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
  test.skip(
    !operatorEmail || !operatorPassword,
    'Pas de compte opérateur pour l’essai (E2E_OPERATOR_EMAIL, E2E_OPERATOR_PASSWORD).',
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page, { email: operatorEmail!, password: operatorPassword! });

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
  const shown = await page.getByTestId('pilotage-month').inputValue();
  await page.getByRole('link', { name: 'Mois précédent' }).click();
  await expect(page).toHaveURL(/\/pilotage\?mois=\d{4}-\d{2}$/);
  const previous = new URL(page.url()).searchParams.get('mois');
  expect(previous! < shown).toBe(true);
  await expect(page.getByTestId('pilotage-month')).toHaveValue(previous!);
  await expect(page.getByTestId('pilotage-vendeur')).toBeVisible();

  const exported = await page.request.get('/pilotage/export');
  expect(exported.status()).toBe(200);
  expect(exported.headers()['content-type']).toContain('text/csv');
  expect(exported.headers()['cache-control']).toContain('no-store');
  const csv = await exported.text();
  expect(csv.replace(/^\uFEFF/, '').startsWith('Mois;Agence;Dossiers vendeur créés')).toBe(true);
  expect(csv).toContain('2026-08;Total;');
});
