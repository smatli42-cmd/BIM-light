// Prohlížečové testy kola 8 oprav z revize: rozdělení stěny nástrojem Rozdělit (X) drží kóty, značku typu
// a zásuvku (09-3), smazání části se zásuvkou ukáže hlášku (39-1) a zábradlí na hraně desky drží své hrany
// po úpravě obrysu (25-1). Scény ?ukazka=rozdeleni-steny a ?ukazka=zabradli-hrana-desky (data vymyšlená).
import { expect, test, type Page } from './base.ts';
import { clickAt, run, selection } from './helpers.ts';

const state = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const m = h.model();
    const dims = h.query('dimension.list', {}) as { value: number }[];
    return {
      walls: Object.values(m.elements).filter((e) => e.category === 'wall').length,
      dims: dims.map((d) => Math.round(d.value)).sort((a, b) => a - b),
      tagHosts: Object.values(m.wallTags).map((t) => t.wallId),
      electroHosts: Object.values(m.electroElements).map((e) =>
        e.host.kind === 'wall' ? e.host.wallId : '',
      ),
      // Dolní stěna (y = 0), která vede přes x = 6000 – po rozdělení její pravá část.
      right: Object.values(m.elements)
        .flatMap((e) => (e.category === 'wall' ? [e] : []))
        .filter((w) => Math.abs(w.path.start.y) < 1 && Math.abs(w.path.end.y) < 1)
        .filter(
          (w) =>
            Math.min(w.path.start.x, w.path.end.x) < 6000 && Math.max(w.path.start.x, w.path.end.x) > 6000,
        )
        .map((w) => w.id),
    };
  });
const integrity = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('model.integrity', {}) as { issues: unknown[] }).issues);

test('revize 09-3 a 39-1: Rozdělit (X) nechá kóty, značku a zásuvku na místě; smazání části se zásuvkou to ohlásí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rozdeleni-steny');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().dimensions).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.05, 400, 600));
  const before = await state(page);
  expect(before.walls).toBe(6);
  await page.keyboard.press('x');
  await clickAt(page, 4000, -150);
  await page.keyboard.press('Escape');
  const after = await state(page);
  expect(after.walls).toBe(7);
  expect(after.dims).toEqual(before.dims);
  // Značka typu (x = 5600) i zásuvka (x = 6000) leží vpravo od bodu rozdělení – patří pravé části.
  expect(after.tagHosts).toEqual(after.right);
  expect(after.electroHosts).toEqual(after.right);
  expect(await integrity(page)).toEqual([]);

  await clickAt(page, 7000, -150);
  expect((await selection(page)).walls).toEqual(after.right);
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('toast').last()).toContainText('zanikl 1 elektro prvek');
  expect(await state(page)).toMatchObject({ walls: 6, electroHosts: [], tagHosts: [] });
  expect(await integrity(page)).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await state(page)).toEqual(after);
});

test('revize 25-1: bod přidaný do obrysu desky zábradlí na jejích hranách neposune', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=zabradli-hrana-desky');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().railings).length > 0);
  const ends = () =>
    page.evaluate(() => (window.__bim!.query('railing.list', {}) as { ends: unknown }[]).map((r) => r.ends));
  const slab = await page.evaluate(() => {
    const s = Object.values(window.__bim!.model().elements).find((e) => e.category === 'slab');
    return s?.category === 'slab' ? { id: s.id, outline: s.outline } : null;
  });
  const before = await ends();
  // Nový bod na hraně u domu (mezi posledními dvěma body obrysu) posune čísla bodů, ne zábradlí.
  const outline = [...slab!.outline.slice(0, -1), { x: 1500, y: -150 }, ...slab!.outline.slice(-1)];
  await run(page, 'slab.setOutline', { slabId: slab!.id, outline });
  expect(await ends()).toEqual(before);
  expect(await integrity(page)).toEqual([]);
});
