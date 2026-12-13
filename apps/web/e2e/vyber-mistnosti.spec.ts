// Místnost se vybírá jen za popisku (pokyn uživatele 2026-12-13): klik a tah na skříň uvnitř místnosti
// posune skříň, popisek stojí.
import { expect, test } from './base.ts';
import { dragPx, model, px, run, selection } from './helpers.ts';

test('pokyn 2026-12-13: skříň v místnosti jde vybrat a posunout tahem, místnost ne', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=interier');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.2, 500, 600));
  const m0 = await model(page);
  const storeyId = Object.keys(m0.storeys)[0]!;
  await run(page, 'room.create', { storeyId, point: { x: 1200, y: 1400 } });
  const cabinet = async () => Object.values((await model(page)).cabinets)[0]!;
  const before = (await cabinet()).position;
  // Bod na skříni mimo kóty půdorysu.
  await dragPx(page, await px(page, 800, 750), await px(page, 800, 1050));
  await expect.poll(async () => (await cabinet()).position.y - before.y).toBeCloseTo(300, 0);
  const sel = await selection(page);
  expect(sel.rooms).toEqual([]);
  expect(Object.values((await model(page)).rooms)[0]!.stampAt).toBeUndefined();
});
