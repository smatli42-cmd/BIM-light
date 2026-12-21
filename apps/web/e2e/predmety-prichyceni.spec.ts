// Z3 opravy (připomínka uživatele 2026-12-21, STAV-znacky akceptační list Z3 opravy 1): WC v ukázce
// zarizovaci-predmety odtažené od stěny a přetažené zpět k ní dosedne zády na líc stěny.
import { expect, test } from './base.ts';
import { dragPx, px } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'STAV-znacky / Z3 opravy 1';
type Items = Record<string, { point: { x: number; y: number }; typeId: string }>;

test(`${T}: WC přetažené ke stěně dosedne zády na líc`, async ({ page }) => {
  await openFlag(page, '&ukazka=zarizovaci-predmety');
  await page.evaluate(() => window.__bim!.setView(0.2, 300, 700));
  const items = () => page.evaluate(() => (window.__bim!.model() as unknown as { items: Items }).items);
  const wcId = Object.entries(await items()).find(([, it]) => it.point.x === 1700)![0];
  // Odtažení 400 mm od stěny (Alt = bez přichycení), pak tažení zpět, puštěné 30 mm před lícem.
  await dragPx(page, await px(page, 1700, 1900), await px(page, 1700, 1500), 'Alt');
  await expect.poll(async () => (await items())[wcId]!.point.y).toBe(1700);
  await dragPx(page, await px(page, 1700, 1500), await px(page, 1650, 1870));
  await expect.poll(async () => (await items())[wcId]!.point.y).toBe(2100);
  expect((await items())[wcId]!.point.x).toBeCloseTo(1650, -1);
});
