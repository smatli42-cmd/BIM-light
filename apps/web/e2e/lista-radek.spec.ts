// Prohlížečové testy: spodní lišta v jednom řádku a záložky se záhlavím okna v jednom řádku (připomínka
// uživatele 2026-11-30, notebook 1600 × 900 a „Aa Malé“). Co se nevejde, je v „Zobrazení ⋯“; nic nezmizí.
import { expect, test, type Page } from './base.ts';
import { open, viewMore } from './helpers.ts';
import { uiSize } from './rozhrani-helpers.ts';

/** Lišta je v jednom řádku; po změně velikosti okna se chvíli přeskládává, proto se čeká (fronta DS2-5). */
const oneRow = (page: Page) => expect(() => measureRow(page)).toPass({ timeout: 5000 });

/** Výška jedné řádky lišty: výška tlačítka lišty + rezerva na okraje. */
async function measureRow(page: Page) {
  const btn = (await page.getByTestId('view-more').boundingBox())!;
  const bar = (await page.getByTestId('bottombar').boundingBox())!;
  expect(bar.height).toBeLessThanOrEqual(btn.height * 1.6);
  // Nic neleží pod nebo vedle lišty (žádný druhý řádek, nic za pravým okrajem).
  const out = await page.evaluate(() => {
    const b = document.querySelector('.bottombar')!.getBoundingClientRect();
    return [...document.querySelectorAll('.bottombar > *')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && (r.bottom > b.bottom + 0.5 || r.right > innerWidth + 0.5)).length;
  });
  expect(out).toBe(0);
}

for (const [width, height] of [
  [1366, 768],
  [1600, 900],
] as const) {
  for (const size of ['small', 'medium'] as const) {
    test(`připomínka 2026-11-30 / spodní lišta jeden řádek při ${width}×${height}, velikost ${size}`, async ({
      page,
    }) => {
      await open(page);
      await uiSize(page, size);
      await page.setViewportSize({ width, height });
      await oneRow(page);
      // Nahoře o řádek méně (revize rozhraní R2): nad výkresem jen horní lišta, řádek příkazů a jeden pruh
      // záložek přes celé okno; okno půdorysu záhlaví nemá.
      await expect(page.getByTestId('window').locator('.window-head')).toHaveCount(0);
      const strip = (await page.getByTestId('tab-strip').boundingBox())!;
      const canvas = (await page.getByTestId('drawing-canvas').boundingBox())!;
      expect(canvas.y - (strip.y + strip.height)).toBeLessThanOrEqual(4);
    });
  }
}

test('připomínka 2026-11-30 / úzké okno: lišta se nezalomí, položky přetečou do Zobrazení ⋯', async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 900, height: 700 });
  await oneRow(page);
  await expect(page.getByTestId('view-more')).toContainText('+');
  // Přeteklé položky jsou dosažitelné v nabídce (rozvržení oken ustupuje první).
  await viewMore(page);
  // Nízké okno: celá nabídka zůstane na obrazovce (část s přepínači se posouvá), nic nevyjede nad okraj.
  const menu = (await page.getByTestId('view-more-menu').boundingBox())!;
  expect(menu.y).toBeGreaterThanOrEqual(0);
  expect(menu.y + menu.height).toBeLessThanOrEqual(700);
  await expect(page.getByTestId('layout-2')).toBeVisible();
  await page.getByTestId('layout-2').click();
  await expect(page.locator('.window')).toHaveCount(2);
});

test('připomínka 2026-11-30 / méně používané volby jsou v Zobrazení ⋯ s popisky, IFC v Souboru', async ({
  page,
}) => {
  await open(page);
  await viewMore(page);
  const menu = page.getByTestId('view-more-menu');
  for (const t of ['Skutečná tloušťka čar', 'Izolovat popisy', 'Pera a barvy', 'Zobrazit vše ve 3D'])
    await expect(menu).toContainText(t);
  for (const id of ['overrides-menu', 'structure-menu', 'phase-menu', 'hatch-scale', 'cut-plane'])
    await expect(menu.getByTestId(id)).toBeVisible();
  // Přepínač zavře nabídku a zapne volbu.
  await page.getByTestId('merge-toggle').click();
  await expect(menu).toBeHidden();
  await expect(page.getByTestId('merge-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('project-menu').click();
  await expect(page.getByTestId('export-ifc')).toBeVisible();
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-gallery')).toHaveAttribute('href', '#galerie');
});
