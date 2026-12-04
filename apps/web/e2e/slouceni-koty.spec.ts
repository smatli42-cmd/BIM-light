// Prohlížečový test kola 7 oprav z revize (09-2 zbytek): Smazat uzel v paletě u uzlu sloučí dvě stěny
// a půdorysné kóty zůstanou – přejdou na sloučenou stěnu, dvě kóty k uzlu se spojí v jednu.
// Scéna ?ukazka=slouceni-koty (místnost 8 × 4 m, dolní stěna rozdělená v x = 3000; data vymyšlená).
import { expect, test, type Page } from './base.ts';
import { clickAt, px, selection } from './helpers.ts';

/** Počet stěn a hodnoty kót (mm, seřazené). */
const state = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const dims = h.query('dimension.list', {}) as { value: number }[];
    const walls = Object.values(h.model().elements).filter((e) => e.category === 'wall').length;
    return { walls, dims: dims.map((d) => Math.round(d.value)).sort((a, b) => a - b) };
  });

test('revize 09-2: Smazat uzel v paletě – stěna je jedna, kóty zůstaly a dvě kóty k uzlu se spojily; Ctrl+Z vše vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=slouceni-koty');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().dimensions).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.05, 400, 600));
  const before = await state(page);
  expect(before).toEqual({ walls: 5, dims: [1000, 1000, 1000, 1300, 1800, 2500, 3500, 4000, 8600] });
  // Levá část dolní stěny (0–3000) a její uzel v x = 3000.
  await clickAt(page, 2500, -150);
  expect((await selection(page)).walls).toHaveLength(1);
  const node = await px(page, 3000, 0);
  const grips = await page.evaluate(() => window.__bim!.grips());
  const grip = grips
    .map((g) => ({ g, d: Math.hypot(g.at.x - node.x, g.at.y - node.y) }))
    .sort((a, b) => a.d - b.d)[0]!.g;
  await page.mouse.click(grip.at.x, grip.at.y);
  await page.getByTestId('pet-node-delete').click();
  const after = await state(page);
  expect(after).toEqual({ walls: 4, dims: [1000, 1000, 1300, 1800, 3500, 3500, 4000, 8600] });
  const integrity = await page.evaluate(
    () => (window.__bim!.query('model.integrity', {}) as { issues: unknown[] }).issues,
  );
  expect(integrity).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await state(page)).toEqual(before);
});
