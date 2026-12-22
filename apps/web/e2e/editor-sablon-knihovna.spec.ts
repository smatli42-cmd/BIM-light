// Vstup do editoru šablon z okna Knihovna (PS6, zadání koordinátora 2026-12-22): oddíl Vlastní šablony v kartě
// Nábytek – klik vkládá kus, ⋯ › Upravit šablonu otevře editor, + Nová šablona založí prázdnou.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'navrh-p2b-sablony PS6 / knihovna';

async function openOwn(page: Page) {
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-tab-furniture').click();
  await page.getByTestId('lib-furn-own').getByRole('button').first().click();
}
const tile = (page: Page) =>
  page.getByTestId('lib-furn-own-grid').locator('.lib-tile').filter({ hasText: 'Konferenční stolek' });

test(`${P}: ⋯ › Upravit šablonu otevře editor, klik na dlaždici vloží kus, + Nová šablona`, async ({
  page,
}) => {
  await openFlag(page, '&flags=editor-sablon&ukazka=editor-sablon');
  await openOwn(page);
  await expect(tile(page)).toContainText('6 měr');
  await tile(page).locator('.lib-dots').click();
  await page.getByTestId('lib-own-edit').click();
  await expect(page.getByTestId('tpl-title')).toContainText('Konferenční stolek');

  await openOwn(page);
  await tile(page).locator('.lib-prev').click();
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().items).length);
  const before = await count();
  const at = await page.evaluate(() => window.__bim!.toPage(4300, 3000));
  await page.mouse.click(at.x, at.y);
  await expect.poll(count).toBe(before + 1);

  await openOwn(page);
  await page.getByTestId('lib-furn-own-new').click();
  await expect(page.getByTestId('tpl-empty')).toBeVisible();
});

test(`${P}: s vypnutým přepínačem se oddíl nekreslí`, async ({ page }) => {
  await openFlag(page, '&ukazka=editor-sablon');
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-tab-furniture').click();
  await expect(page.getByTestId('lib-furn-mine')).toBeVisible();
  await expect(page.getByTestId('lib-furn-own')).toHaveCount(0);
});
