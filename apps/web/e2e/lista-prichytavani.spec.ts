// Spodní lišta: přichytávání jedním tlačítkem s nabídkou ▾ (pokyn uživatele 2026-12-22: řada F3–F11 zabírala
// tolik místa, že se do lišty nic jiného nevešlo).
import { expect, test, type Page } from './base.ts';
import { settingsPick, uiSize } from './rozhrani-helpers.ts';

const T = 'pokyn uživatele 2026-12-22 / přichytávání jedním tlačítkem';

async function start(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
}

const width = async (page: Page) => (await page.getByTestId('snap-toggle').boundingBox())!.width;

test(`${T}: v liště jen Přichytávání ▾, na 1366 px nic v Zobrazení ⋯`, async ({ page }) => {
  await start(page, 1366, 768);
  const bar = page.getByTestId('bottombar');
  await expect(bar.getByTestId('snap-toggle')).toBeVisible();
  await expect(bar.getByTestId('snap-menu')).toBeVisible();
  for (const id of [
    'bar-F3',
    'bar-F7',
    'bar-F8',
    'bar-F9',
    'bar-F10',
    'bar-F11',
    'guides-toggle',
    'step-menu',
  ])
    await expect(bar.getByTestId(id), id).toHaveCount(0);
  await expect(page.getByTestId('view-more')).not.toContainText('+');
});

test(`${T}: nabídka má přepínače, úchopy, mřížku a kroky, po přepnutí zůstane otevřená`, async ({ page }) => {
  await start(page, 1366, 768);
  await settingsPick(page, 'theme-toggle');
  await uiSize(page, 'large');
  await page.getByTestId('snap-menu').click();
  const menu = page.getByTestId('snap-menu-menu');
  for (const id of [
    'bar-F7',
    'bar-F8',
    'bar-F9',
    'bar-F10',
    'bar-F11',
    'bar-osnap-midpoint',
    'bar-osnap-all',
    'bar-osnap-none',
    'opt-grid',
    'step-50',
    'rotate-step-45',
  ])
    await expect(menu.getByTestId(id), id).toBeInViewport({ ratio: 1 });
  const box = (await menu.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1366);
  for (const id of ['bar-F8', 'step-50', 'bar-osnap-midpoint', 'rotate-step-30']) {
    await menu.getByTestId(id).click();
    await expect(menu).toBeVisible();
  }
  await expect(menu.getByTestId('bar-F8')).toHaveAttribute('aria-checked', 'true');
  await expect(menu.getByTestId('step-50')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
});

test(`${T}: zapnuté Ortho a kroky jsou vidět na tlačítku, šířka se nemění`, async ({ page }) => {
  await start(page, 1920, 1080);
  const button = page.getByTestId('snap-toggle');
  await expect(button).toContainText('Přichytávání');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  const w = await width(page);
  await page.keyboard.press('F8');
  await expect(button).toContainText('Ortho');
  await page.getByTestId('snap-menu').click();
  await page.getByTestId('step-50').click();
  await page.getByTestId('bar-F9').click();
  await expect(button).toContainText('Ortho · 50 mm · Po rastru');
  expect(await width(page)).toBe(w);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test(`${T}: pravý klik na tlačítko otevře nabídku; editor skříně má totéž tlačítko`, async ({ page }) => {
  await start(page, 1700, 1000);
  await page.getByTestId('snap-toggle').click({ button: 'right' });
  await expect(page.getByTestId('snap-menu-menu')).toBeVisible();
  await page.goto('./?ukazka=editor-skrine');
  await page.waitForFunction(() => !!window.__bim);
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  const bar = page.getByTestId('bottombar');
  await expect(bar.getByTestId('snap-menu')).toBeVisible();
  await expect(bar.getByTestId('bar-F8')).toHaveCount(0);
});
