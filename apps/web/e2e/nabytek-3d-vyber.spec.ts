// Prohlížečové testy: nábytek jde ve 3D vybrat kliknutím jako ostatní prvky (připomínka uživatele
// 2026-12-13: skříň ani předmět ve 3D nešly vybrat). Klik na kterýkoli dílec vybere celý prvek a info box
// ho ukáže.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

/** Ve 3D pohledu skryje stavbu (střecha a stěny ukázky zakrývají nábytek) a klikne na první viditelný prvek. */
async function clickIn3D(page: Page, ids: readonly string[]) {
  await page.evaluate(() => {
    const h = window.__bim!;
    const viewId = Object.keys(h.model().views3d)[0]!;
    h.run('view.hideElements', { viewId, elementIds: Object.keys(h.model().elements) });
  });
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const [id, at] = await page.evaluate((list) => {
    for (const x of list) {
      const p = window.__bim3d!.hitOf(x);
      if (p) return [x, p] as const;
    }
    throw new Error('žádný prvek není ve 3D vidět');
  }, ids);
  await page.mouse.click(at.x, at.y);
  return id;
}

test('připomínka uživatele (nábytek 2026-12-13): klik ve 3D na skříň ji vybere a info box ukáže skříň', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=nabytek&3d');
  const ids = await page.evaluate(() => Object.keys(window.__bim!.model().cabinets));
  expect(ids.length).toBeGreaterThan(0);
  await clickIn3D(page, ids);
  await expect(page.getByTestId('cabinet-sel').or(page.getByTestId('cabinet-sel-linked'))).toBeVisible();
});

test('připomínka uživatele (nábytek 2026-12-13): klik ve 3D na předmět ho vybere a info box ukáže předmět', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=predmety&3d');
  const ids = await page.evaluate(() => Object.keys(window.__bim!.model().items));
  expect(ids.length).toBeGreaterThan(0);
  await clickIn3D(page, ids);
  await expect(page.getByTestId('item-symbol-edit')).toBeVisible();
});
