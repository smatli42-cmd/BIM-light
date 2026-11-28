// Prohlížečové testy: Skrýt v pohledu a Zobrazit skryté prvky ve 3D (požadavek uživatele 2026-11-28, Revit
// Skrýt v pohledu – prvky, žárovka Zobrazit skryté prvky, Odkrýt prvek). 3D pohled si skrytí pamatuje.
import { expect, test, type Page } from '@playwright/test';
import type { Element } from '@bim-light/core';
import { model } from './helpers.ts';

const elements3d = (page: Page) => page.evaluate(() => [...window.__bim3d!.elements()].sort());
const view3d = (page: Page) => page.evaluate(() => Object.values(window.__bim!.model().views3d)[0]!);

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skryti-pohled&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const els = Object.values((await model(page)).elements as unknown as Record<string, Element>);
  const roof = els.find((e) => e.category === 'roof')!.id;
  return { roof };
}

/** Klik ve 3D na prvek (bod, kde ho paprsek trefí). */
async function click3d(page: Page, id: string) {
  const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), id);
  if (!at) throw new Error(`prvek ${id} není ve 3D vidět`);
  await page.mouse.click(at.x, at.y);
}

/** Klik do půdorysu přes Obsah (3D okno se zavře), pak zpět do 3D přes Obsah. */
async function planAndBack(page: Page) {
  await page.getByTestId('tab-contents').click();
  await page.getByTestId('ct-project').click();
  await page.locator('[data-testid^="open-storey-"]').first().click();
  await expect(page.getByTestId('window-3d')).toHaveCount(0);
  await page.locator('[data-testid^="open-3d-"]').first().click();
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
}

test('úkol paměť skrytí (oprava): Alt+H skryje střechu, půdorys z Obsahu a zpět do 3D – střecha pořád skrytá', async ({
  page,
}) => {
  const { roof } = await openScene(page);
  await click3d(page, roof);
  await page.keyboard.press('Alt+H');
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  await planAndBack(page);
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  await expect(page.getByTestId('temp-frame')).toContainText('Dočasně skryto: 1');
});
