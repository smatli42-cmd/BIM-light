// Střešní okna ve 3D bez střechy (uživatel 2026-12-28, jako Revit): vrstvu střech skryje panel Vrstvy myší, okna
// zůstanou, jdou vybrat kliknutím a upravit. docs/STAV-okna-dvere.md 58.
import { expect, test, type Page } from './base.ts';
import { model, run, selection } from './helpers.ts';

const elements3d = (page: Page) => page.evaluate(() => window.__bim3d!.elements());

test('STAV-okna-dvere 58: vypnutá vrstva Střechy ve 3D nechá střešní okna, klik okno vybere a jde upravit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=stresni-okna&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const m = await model(page);
  const roof = Object.values(m.elements).find((e) => (e.category as string) === 'roof')!.id;
  const windows = Object.keys(m.slabOpenings).filter((id) => m.slabOpenings[id]!.roofPlace);
  const shown = async () => {
    const ids = await elements3d(page);
    return [ids.includes(roof), windows.filter((w) => ids.includes(w)).length];
  };
  await expect.poll(shown).toEqual([true, windows.length]);

  const c = (await page.getByTestId('canvas-3d').boundingBox())!;
  await page.mouse.click(c.x + 8, c.y + c.height - 8);
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-panel')).toHaveAttribute('data-target', '3d');
  await page.getByTestId('layer-Střechy').getByTestId('layer-state-hidden').click();
  await expect.poll(shown).toEqual([false, windows.length]);

  const [id, at] = await page.evaluate((list) => {
    for (const w of list) {
      const p = window.__bim3d!.hitOf(w);
      if (p) return [w, p] as const;
    }
    throw new Error('žádné střešní okno není ve 3D vidět');
  }, windows);
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await selection(page)).slabOpenings).toEqual([id]);
  await run(page, 'roofWindow.update', { id, sill: 1200 });
  await expect.poll(shown).toEqual([false, windows.length]);
  expect((await model(page)).slabOpenings[id]).not.toEqual(m.slabOpenings[id]);
});
