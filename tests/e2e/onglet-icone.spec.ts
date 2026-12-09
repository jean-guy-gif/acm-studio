import { expect, test, type Page } from './test';

import { login, loginPath } from './support';

// Lot « Icône » (Jean-Guy, 09/12) — l'icône de l'onglet suit l'entrée du menu surlignée, et change
// en passant d'une rubrique à l'autre par le menu, sans recharger la page : Vendeurs, Acquéreurs,
// Prospection, puis Vendeurs. Un seul lien d'icône à chaque étape ; la connexion a l'icône Vendeurs.

const iconLinks = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]')].map(
      (link) => new URL((link as HTMLLinkElement).href).pathname,
    ),
  );

test('l’onglet prend l’icône de la rubrique ouverte, sans recharger', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // La page de connexion, par l'adresse qui pose le passe de l'essai (protégé par Vercel).
  await page.goto(loginPath());
  // Next.js envoie les métadonnées d'une page dynamique après son premier affichage : on les attend.
  await expect.poll(() => iconLinks(page), { timeout: 15_000 }).toEqual(['/icon.png']);
  await login(page);

  const menu = page.getByRole('navigation', { name: 'Menu principal' });
  await page.goto('/vendeurs');
  await expect.poll(() => iconLinks(page)).toEqual(['/icon.png']);
  // Un repère posé sur la page : il disparaîtrait si la page se rechargeait.
  await page.evaluate(() => ((window as unknown as { acmSamePage: boolean }).acmSamePage = true));

  for (const [label, path, icon] of [
    ['Acquéreurs', /\/acquereurs/, '/icon-acquereurs.png'],
    ['Prospection', /\/prospection/, '/icon-prospection.png'],
    ['Vendeurs', /\/vendeurs/, '/icon.png'],
  ] as const) {
    await menu.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect.poll(() => iconLinks(page), { timeout: 15_000 }).toEqual([icon]);
    expect(
      await page.evaluate(() => (window as unknown as { acmSamePage?: boolean }).acmSamePage),
    ).toBe(true);
  }

  const served = await page.request.get('/icon-acquereurs.png');
  expect(served.status()).toBe(200);
  expect(served.headers()['content-type']).toContain('image/png');
});
