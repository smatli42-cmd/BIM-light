// Prohlížečové testy: Skrýt v pohledu a Zobrazit skryté prvky ve 3D (požadavek uživatele 2026-11-28, Revit
// Skrýt v pohledu – prvky, žárovka Zobrazit skryté prvky, Odkrýt prvek). 3D pohled si skrytí pamatuje.
import { expect, test, type Page } from './base.ts';
import type { Element } from '@bim-light/core';
import { model } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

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
  await openSection(page, 'contents');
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

test('Revit Skrýt v pohledu: ikona Skrýt (bez výběru šedá) skryje střechu trvale – půdorys a zpět, zavřít a otevřít 3D', async ({
  page,
}) => {
  const { roof } = await openScene(page);
  await expect(page.getByTestId('view3d-hide')).toBeDisabled();
  await click3d(page, roof);
  await page.getByTestId('view3d-hide').click();
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  expect((await view3d(page)).hiddenElements).toEqual([roof]);
  // Trvalé skrytí nemá tyrkysový rámeček (ten je jen u dočasného Alt+H / Alt+I).
  await expect(page.getByTestId('temp-frame')).toHaveCount(0);
  await planAndBack(page);
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  await page.getByTestId('view3d-close').click();
  // Dokud staré okno nezmizí, `drawn()` odpovídá ještě ono a další řádek by četl okno už zrušené.
  await expect.poll(() => page.evaluate(() => window.__bim3d === undefined)).toBe(true);
  await page.keyboard.press('Shift+F4');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  await expect(page.getByTestId('view3d-hidden')).toHaveText(/Skryté: 1/);
});

test('Revit Zobrazit skryté prvky: žárovka ukáže střechu červeně, klik ji odkryje, Esc konec; seznam Odkrýt vše', async ({
  page,
}) => {
  const { roof } = await openScene(page);
  const beams = await page.evaluate(() =>
    Object.values(window.__bim!.model().elements)
      .filter((e) => e.category === 'beam')
      .map((e) => e.id),
  );
  const v = (await view3d(page)).id;
  await page.evaluate(
    ([viewId, ids]) => window.__bim!.run('view.hideElements', { viewId, elementIds: ids }),
    [v, [roof, beams[0]!]] as const,
  );
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(false);
  await page.getByTestId('view3d-reveal').click();
  await expect(page.getByTestId('reveal-frame')).toBeVisible();
  await expect.poll(async () => (await elements3d(page)).includes(roof)).toBe(true);
  // Klik trefí jen skrytý (červený) prvek; odkrytí jde přes příkaz view.unhideElements.
  await click3d(page, roof);
  await expect.poll(async () => (await view3d(page)).hiddenElements).toEqual([beams[0]]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('reveal-frame')).toHaveCount(0);
  await expect.poll(async () => (await elements3d(page)).includes(beams[0]!)).toBe(false);
  await page.getByTestId('view3d-hidden').click();
  await page.getByTestId('view3d-unhide-all').click();
  await expect.poll(async () => (await view3d(page)).hiddenElements).toBeUndefined();
  await expect.poll(async () => (await elements3d(page)).includes(beams[0]!)).toBe(true);
});
