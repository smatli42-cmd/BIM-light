// Prohlížečový test: čitelné názvy v Obsah › Pohledy (připomínka uživatele 2026-12-13: „viděl jsem střechu
// a i se tak jmenoval“ – v úzkém panelu byly názvy uříznuté na „P…“). Nejužší panel (200 px): název nového
// pohledu je celý vidět, je ve viditelné části seznamu, má celý název v title; prázdný půdorys má popisky.
import { expect, test, type Locator } from './base.ts';

const T = 'připomínka uživatele 2026-12-13 / názvy v Pohledech';

/** Text názvu se vejde (není oříznutý trojtečkou) a řádek je ve viditelné části panelu. */
async function readable(row: Locator, name: string, scroll = false) {
  if (scroll) await row.scrollIntoViewIfNeeded();
  await expect(row).toHaveAttribute('title', new RegExp(`^${name} \\(`));
  const fits = await row.locator('.content-name').evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits, `název „${name}“ je oříznutý`).toBe(true);
  await expect(row).toBeInViewport();
}

test(`${T}: v nejužším panelu je název nového pohledu celý a vidět; prázdný půdorys má popisky`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.evaluate(() => document.documentElement.style.setProperty('--content-w', '20rem'));
  await page.getByTestId('ct-views').click();
  for (const name of ['Půdorys krovu', 'Půdorys 1.NP – podle stylu'])
    await readable(page.locator(`[data-testid="saved-view"][data-name="${name}"]`), name, true);

  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Jižní').click();
  await page.getByTestId('ct-views').click();
  await page.getByTestId('view-new-from-window').click();
  await readable(page.locator('[data-testid="view-source"][data-name="Jižní (2)"]'), 'Jižní');

  await page.getByTestId('view-new-blank').click();
  const form = page.getByTestId('new-view');
  for (const label of ['Podlaží', 'Styl', 'Měřítko']) await expect(form.getByText(label)).toBeVisible();
  await expect(page.getByTestId('view-new-blank')).toHaveCount(0);
});
