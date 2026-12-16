// Prohlížečové testy typů čar (docs/katalog-typu-car.md): čárkování se kreslí v mm na papíře, takže se
// s měřítkem pohledu mění v modelu (na papíře stejné); výběr typu čáry ze seznamu s náhledem.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';

/** Zachytí pole čárek, která plátno dostane při kreslení (setLineDash). */
async function spyDash(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __dashes: number[][] };
    w.__dashes = [];
    const orig = CanvasRenderingContext2D.prototype.setLineDash;
    CanvasRenderingContext2D.prototype.setLineDash = function (seg: number[]) {
      if (seg.length) w.__dashes.push([...seg]);
      return orig.call(this, seg);
    };
  });
}

/** Nejdelší první čárka čárkované čáry (vzor 4 : 1) při posledním překreslení. */
async function dashPx(page: Page): Promise<number> {
  await page.evaluate(() => ((window as unknown as { __dashes: number[][] }).__dashes = []));
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await page.waitForTimeout(150);
  const all = await page.evaluate(() => (window as unknown as { __dashes: number[][] }).__dashes);
  const dashed = all.filter((d) => d.length === 2 && Math.abs((d[0] ?? 0) / (d[1] ?? 1) - 4) < 0.01);
  return Math.max(...dashed.map((d) => d[0] ?? 0));
}

test('katalog-typu-car / základ 29: čárky jsou na papíře – v 1:50 jsou při stejném zoomu v modelu poloviční než v 1:100', async ({
  page,
}) => {
  await spyDash(page);
  await open(page);
  await run(page, 'draft.create', {
    storeyId: await page.evaluate(() => window.__bim!.storeyId()),
    shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 12000, y: 0 } },
    lineType: 'dashed',
  });
  const viewId = await page.evaluate(() => window.__bim!.viewId());
  await run(page, 'view.setScale', { viewId, scale: 100 });
  const d100 = await dashPx(page);
  await run(page, 'view.setScale', { viewId, scale: 50 });
  const d50 = await dashPx(page);
  // 6 mm na papíře × měřítko × 0,1 px/mm modelu (± přizpůsobení délce čáry).
  expect(d100).toBeGreaterThan(50);
  expect(d100).toBeLessThan(70);
  expect(d50 / d100).toBeGreaterThan(0.45);
  expect(d50 / d100).toBeLessThan(0.55);
});

test('scéna ?ukazka=typy-car: všechny typy čar; výběr čáry – typ ze seznamu s náhledem', async ({ page }) => {
  await open(page);
  await page.goto('./?ukazka=typy-car');
  await page.waitForFunction(() => !!window.__bim);
  const types = await page.evaluate(() => window.__bim!.query('lineType.list', {}) as { id: string }[]);
  const drafts = await page.evaluate(() => Object.values(window.__bim!.model().drafts));
  expect(drafts.length).toBe(types.length + 1);
  await page.evaluate(() => window.__bim!.setView(0.05, 600, 700));
  // Druhá čára odshora (y = 5 500 + 600) je čárkovaná.
  await clickAt(page, 3000, 6100);
  // Výběr s náhledem (ED2b): u každého typu náhled, navíc volba „Dle hladiny“.
  const pick = page.getByTestId('draft-linetype');
  await expect(pick).toHaveAttribute('data-value', 'dashed');
  await pick.click();
  const list = page.getByTestId('draft-linetype-list');
  await expect(list.getByTestId('line-type-swatch')).toHaveCount(types.length);
  await expect(page.getByTestId('draft-linetype-opt-by-layer')).toBeVisible();
  await list.getByTestId('draft-linetype-opt-dash-double-dot').click();
  await expect(pick).toHaveAttribute('data-value', 'dash-double-dot');
});
