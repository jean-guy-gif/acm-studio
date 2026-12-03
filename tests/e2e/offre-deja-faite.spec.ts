import { expect, test, type Page } from './test';

import { demoCredentials, expectOneFilled, login, openFold, resetDemoByScreen } from './support';

// Lot E (Jean-Guy, 03/12, maquette E0 et ses deux retouches) — « Noter une offre déjà faite », joué
// sur la démo remise à zéro, avec M. et Mme Rossi et l'appartement de M. et Mme Delmas (Antibes) :
// - « Avec prêt », la page de l'offre ne mène plus au mur : son bouton ouvre la saisie ;
// - la saisie, sur place, porte le seul bouton plein ; l'offre notée acceptée fait passer la fiche
//   « Offre acceptée le … » (jamais « hors d'ACM » dans un bouton ni un badge), la précision en
//   petite ligne, et la prochaine étape « Le compromis » ;
// - le dossier de M. et Mme Delmas atteint « Offre acceptée », avec la même petite ligne.
// `E2E_CAPTURES=1` range les captures dans `missions/maquettes/lot-e/`.

const HIDE_PREVIEW_TOOLBAR = 'vercel-live-feedback { display: none !important; }';
const NOTE = 'Faite avec le modèle de l’agence, aucune offre signée dans ACM.';

test.use({ realPhotos: process.env.E2E_CAPTURES === '1' });

async function capture(page: Page, name: string): Promise<void> {
  if (process.env.E2E_CAPTURES !== '1') return;
  await page.addStyleTag({ content: HIDE_PREVIEW_TOOLBAR });
  await page.screenshot({ path: `missions/maquettes/lot-e/${name}.png`, fullPage: true });
}

async function dossierId(page: Page, seller: string): Promise<string> {
  await page.goto('/ma-demo');
  const href = await page
    .locator('[data-testid="demo-dossier"]')
    .filter({ hasText: seller })
    .first()
    .locator('a')
    .getAttribute('href');
  const id = /\/builder\/([^/?#]+)/.exec(href ?? '')?.[1];
  expect(id, `Le dossier de démo de ${seller} est introuvable`).toBeTruthy();
  return id as string;
}

test('une offre déjà faite : notée sur la fiche, la vente suit sur les deux dossiers', async ({
  page,
}) => {
  test.setTimeout(8 * 60_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await login(page, demoCredentials());
  await resetDemoByScreen(page);
  const delmas = await dossierId(page, 'M. et Mme Delmas');

  await page.goto('/acquereurs?vue=agence&q=rossi');
  await page.getByRole('link', { name: 'M. et Mme Rossi', exact: true }).first().click();
  await expect(page.getByTestId('buyer-name')).toHaveText('M. et Mme Rossi');
  const buyerUrl = page.url().split('?')[0].split('#')[0];

  // « Avec prêt » : la page de l'offre dit le mur et ouvre la saisie (retouche 1).
  await page.goto(`${buyerUrl}/offre`);
  const ask = page.getByTestId('offer-ask-mode');
  if (await ask.isVisible()) {
    await ask.getByRole('button', { name: 'Avec prêt', exact: true }).click();
  }
  const wall = page.getByTestId('offer-loan-blocked');
  await expect(wall).toBeVisible();
  await capture(page, 'E2-offre-avec-pret');
  await wall.getByTestId('offer-note-outside').click();

  // La saisie, ouverte sur la fiche : le seul bouton plein de l'écran.
  const form = page.getByTestId('outside-offer-form');
  await expect(form).toBeVisible();
  await expect(form.getByRole('heading', { name: 'Noter une offre déjà faite' })).toBeVisible();
  await expectOneFilled(page, 'La saisie d’une offre déjà faite');
  await expect(form.getByTestId('outside-offer-add-item')).toHaveText(
    'Ajouter ce bien à sa sélection',
  );
  // Chaque bien dit d'où il vient, son prix et quand il lui est parvenu (Jean-Guy, 03/12).
  await expect(form).toContainText(
    /Mandat de M\. et Mme Delmas · 395\s000\s€ · visité le \d\d\/\d\d/,
  );
  await expect(form).toContainText(/Annonce du marché · [\d\s]+€ · envoyé le \d\d\/\d\d/);
  await form
    .locator('label')
    .filter({ hasText: 'Antibes' })
    .filter({ hasText: '65' })
    .first()
    .click();
  await form.getByLabel('Prix de l’offre (€)').fill('372000');
  await expect(form.getByRole('button', { name: 'Acceptée', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await capture(page, 'E2-saisie-ordinateur');
  await form.getByTestId('outside-offer-submit').click();

  // La fiche : « Offre acceptée le … », la précision en petite ligne, la prochaine étape.
  const badge = page.getByTestId('buyer-sale-badge');
  await expect(badge).toContainText('Offre acceptée le');
  await expect(page.getByTestId('buyer-sale-outside')).toHaveText(NOTE);
  await expect(page.getByTestId('buyer-next-step')).toContainText('Le compromis');
  await expect(page.getByTestId('buyer-sale')).toContainText(NOTE);
  await expect(page.getByTestId('buyer-sale-amount')).toContainText('372');
  // Retouche 2 : jamais « hors d'ACM » dans un bouton, un lien ou un badge.
  await expect(page.getByRole('button', { name: /hors d.ACM/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /hors d.ACM/i })).toHaveCount(0);
  await expect(badge).not.toContainText(/hors d.ACM/i);
  await expectOneFilled(page, 'La fiche, l’offre acceptée');
  await capture(page, 'E2-fiche-offre-acceptee');

  // Le dossier du vendeur : « Offre acceptée », M. et Mme Rossi, la même petite ligne.
  await page.goto(`/builder/${delmas}`);
  const section = page.getByTestId('son-mandat');
  await expect(
    section.locator('[data-testid="mandate-step"][data-status="current"]'),
  ).toContainText('Offre acceptée');
  const offerRow = section.locator('[data-row="offer"]');
  await expect(offerRow).toContainText('M. et Mme Rossi');
  await expect(offerRow).toContainText(NOTE);
  await expect(page.getByTestId('overview-next-step-title')).toHaveText('Noter le compromis');
  await capture(page, 'E2-dossier-vendeur');

  // « Corriger » : l'offre notée acceptée par erreur devient refusée ; la fiche quitte « Sous
  // offre » et le dossier de M. et Mme Delmas redescend à « Mandat signé ».
  await page.goto(buyerUrl);
  await page.getByTestId('buyer-sale-correct').click();
  const correction = page.getByTestId('outside-offer-form');
  await expect(correction.getByRole('heading', { name: 'Corriger l’offre notée' })).toBeVisible();
  await expect(correction.getByLabel('Prix de l’offre (€)')).toHaveValue(/^372\s000$/);
  await expectOneFilled(page, 'Corriger une offre notée');
  await correction.getByRole('button', { name: 'Refusée', exact: true }).click();
  await capture(page, 'E2-corriger');
  await correction.getByTestId('outside-offer-submit').click();
  await expect(page.getByTestId('buyer-sale-badge')).toHaveCount(0);
  await expect(page.getByTestId('buyer-sale')).toHaveCount(0);
  await expect(page.getByTestId('buyer-next-step')).not.toContainText('Le compromis');
  await openFold(page, 'buyer-all');
  const noted = page.getByTestId('buyer-outside-offer');
  await expect(noted).toHaveCount(1);
  await expect(noted).toContainText('372');
  await expect(noted).toContainText('Offre refusée le');

  await page.goto(`/builder/${delmas}`);
  await expect(
    page.getByTestId('son-mandat').locator('[data-testid="mandate-step"][data-status="current"]'),
  ).not.toContainText('Offre acceptée');
  await expect(page.getByTestId('son-mandat').locator('[data-row="offer"]')).toHaveCount(0);

  // Le geste reste dans « Autres actions » d'une autre fiche (hors d'une vente).
  await page.goto('/acquereurs?vue=agence&q=lambert');
  await page
    .getByRole('link', { name: /Lambert/ })
    .first()
    .click();
  await openFold(page, 'buyer-all');
  await expect(page.getByTestId('buyer-outside-offer-link')).toHaveText(
    'Noter une offre déjà faite',
  );
});
