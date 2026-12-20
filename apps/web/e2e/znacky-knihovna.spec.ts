// Okno Knihovna › Značky 2D (maketa docs/maketa-znacky-2d.md, etapa Z2, ?flags=znacky-menu): Shift+Z dvakrát,
// výběr kategorie se zvýrazní, klik na dlaždici zavře okno a značka visí na kurzoru, ⋯ na levý klik, tažení.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

const T = 'maketa-znacky-2d / Z2';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1740, height: 1000 });
  await page.goto('./?ukazka=znacky&flags=znacky-menu');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.03, 600, 700));
});

const symbolCount = (page: import('@playwright/test').Page) =>
  page.evaluate(() => Object.keys(window.__bim!.model().symbols).length);

test(`${T}: Shift+Z zvolí Značku, druhé Shift+Z otevře okno; kategorie se zvýrazní`, async ({ page }) => {
  await page.getByTestId('drawing-canvas').hover();
  await page.keyboard.press('Shift+Z');
  await expect(page.getByTestId('library')).toHaveCount(0);
  await page.keyboard.press('Shift+Z');
  await expect(page.getByTestId('library')).toBeVisible();
  await expect(page.getByTestId('lib-tab-symbols')).toHaveAttribute('aria-selected', 'true');
  const cat = page.getByTestId('lib-cat-sc-vegetation');
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await expect(cat.locator('xpath=..')).toHaveClass(/sel/);
  await expect(page.locator('.lib-tile')).toHaveCount(2);
});

test(`${T}: klik na dlaždici zavře okno a klik do výkresu značku vloží`, async ({ page }) => {
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-cat-sc-vegetation').click();
  const before = await symbolCount(page);
  await page.locator('.lib-tile', { hasText: 'Keř' }).click();
  await expect(page.getByTestId('library')).toHaveCount(0);
  const at = await px(page, 3000, 3000);
  await page.mouse.click(at.x, at.y);
  await page.mouse.click(at.x + 80, at.y);
  expect(await symbolCount(page)).toBe(before + 1);
});

test(`${T}: ⋯ na levý klik nabídne Duplikovat; tažení dlaždice vloží značku puštěním`, async ({ page }) => {
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-cat-sc-vegetation').click();
  const tile = page.locator('.lib-tile', { hasText: 'Keř' });
  await tile.locator('.lib-dots').click();
  await page.getByText('Duplikovat').click();
  await expect(page.locator('.lib-tile')).toHaveCount(3);
  const before = await symbolCount(page);
  const box = (await tile.first().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 40, box.y + 40, { steps: 3 });
  await expect(page.getByTestId('library')).toHaveCount(0);
  const at = await px(page, 3000, 3000);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  await page.mouse.up();
  expect(await symbolCount(page)).toBe(before + 1);
});

test(`${T}: bez přepínače Shift+Z nemění nástroj (zůstává přiblížení)`, async ({ page }) => {
  await page.goto('./?ukazka=znacky');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('drawing-canvas').hover();
  await page.keyboard.press('Shift+Z');
  expect(await page.evaluate(() => window.__bim!.tool())).not.toBe('symbol');
});
