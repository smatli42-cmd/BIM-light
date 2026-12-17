// Etapa R1 revize rozhraní (návrh revize rozhraní 5.2): jedna stavebnice tlačítek, nabídek a okna.
// Nabídky mají stejně vysoké řádky, okna stejnou kostru a tmavý motiv nenechá bílá místa.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, wall } from './helpers.ts';
import { settingsPick } from './rozhrani-helpers.ts';

const rowHeights = (page: Page, menu: string) =>
  page
    .getByTestId(menu)
    .locator('.menu-item:visible')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));

test('návrh revize rozhraní 5.2: řádky nabídek Soubor, Nastavení a Zobrazení ⋯ mají stejnou výšku', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('project-menu').click();
  const file = await rowHeights(page, 'appbar');
  await page.keyboard.press('Escape');
  await page.getByTestId('settings-open').click();
  const settings = await rowHeights(page, 'appbar');
  await page.getByTestId('settings-open').click();
  await page.getByTestId('view-more').click();
  const more = await rowHeights(page, 'view-more-menu');
  const all = [...file, ...settings, ...more];
  expect(file.length).toBeGreaterThan(3);
  expect(more.length).toBeGreaterThan(3);
  expect(Math.max(...all) - Math.min(...all)).toBeLessThanOrEqual(1);
});

test('návrh revize rozhraní 5.2: okno má kostru – hlavička s názvem a ×, obsah, patička s hlavním tlačítkem vpravo', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-versions').click();
  const dlg = page.getByTestId('versions-dialog');
  await expect(dlg.locator('.dlg-head .dlg-title')).toHaveText('Verze v prohlížeči');
  await expect(dlg.locator('.dlg-body')).toBeVisible();
  const start = (await dlg.getByTestId('versions-cleanup').boundingBox())!;
  const close = (await dlg.locator('.dlg-foot-end .btn').boundingBox())!;
  expect(start.x).toBeLessThan(close.x);
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
});

test('návrh revize rozhraní 5.2: v tmavém motivu má záhlaví Nastavení zobrazení barvu plochy, ne bílou', async ({
  page,
}) => {
  await page.goto('./');
  await settingsPick(page, 'theme-toggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  const head = page.getByTestId('display-settings-dialog').locator('.ds-table thead th').first();
  await expect(head).toBeVisible();
  const bg = await head.evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg).not.toBe('rgb(255, 255, 255)');
});

test('návrh revize rozhraní 5.2: Editor typů zavře Esc hned po otevření', async ({ page }) => {
  await open(page);
  await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  await clickAt(page, 2000, 150);
  await page.getByTestId('ib-type').click();
  await page.getByTestId('open-type-editor').click();
  await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('type-editor-dialog')).toHaveCount(0);
});
