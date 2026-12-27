// Klávesy 3D okna se přihlásí jednou (nález 55-2, fronta V3-3): dřív se posluchač měnil při každém překreslení.
import { expect, test } from './base.ts';

test('fronta V3-3: 3D okno poslouchá klávesy jednou, překreslení posluchače nepřidává ani nepřepíná', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __keys: { on: number; off: number } };
    w.__keys = { on: 0, off: 0 };
    const { addEventListener: add, removeEventListener: remove } = window;
    window.addEventListener = function (this: Window, ...a: Parameters<typeof add>) {
      if (a[0] === 'keydown') w.__keys.on++;
      return add.apply(this ?? window, a);
    } as typeof add;
    window.removeEventListener = function (this: Window, ...a: Parameters<typeof remove>) {
      if (a[0] === 'keydown') w.__keys.off++;
      return remove.apply(this ?? window, a);
    } as typeof remove;
  });
  await page.goto('./?ukazka=kuchyn&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const keys = () =>
    page.evaluate(() => ({ ...(window as unknown as { __keys: { on: number; off: number } }).__keys }));
  await page.waitForTimeout(500);
  const before = await keys();
  // Každá změna modelu okno překreslí.
  for (const name of ['A', 'B', 'C'])
    await page.evaluate((n) => void window.__bim!.run('annotationLayer.create', { name: n }), name);
  await page.waitForTimeout(300);
  expect(await keys()).toEqual(before);
});
