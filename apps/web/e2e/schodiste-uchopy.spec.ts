// Prohlížečové testy úchopů hranic hotového schodiště (navrh-schodiste-2 část 2.3, U6 bod 4, doplněk E3;
// základ 25; etapa K1b): konec ramene, bok ramene a bod obrysu podesty; hýbe se uchopené, ostatní stojí;
// každé tažení je jeden krok Zpět (stair.setFootprint). Data vymyšlená (zkušební schodiště Z1).
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, open, px, run } from './helpers.ts';

const P = 'navrh-schodiste-2';
const pt = (x: number, y: number) => ({ x, y });

const Z1 = [
  { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
  { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, 2100), pt(2200, 2100)] },
  { kind: 'flight', left: [pt(2200, 1100), pt(0, 1100)], right: [pt(2200, 2100), pt(0, 2100)] },
];

type Zone = { kind: string; left?: { x: number; y: number }[]; outline?: { x: number; y: number }[] };
const zones = (page: Page, id: string) =>
  page.evaluate((sid) => window.__bim!.model().stairs[sid]!.footprint as unknown as Zone[], id);

async function setup(page: Page) {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'storey.update', { storeyId, height: 3100 });
  await run(page, 'storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  const [id = ''] = await run(page, 'stair.create', { storeyId, footprint: Z1, division: { risers: 18 } });
  await clickAt(page, 1000, 500);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  return id;
}

test(`${P} / E3 úchop konce ramene: rameno se prodlouží, druhé rameno stojí, jeden krok Zpět`, async ({
  page,
}) => {
  const id = await setup(page);
  await dragPx(page, await px(page, 2200, 500), await px(page, 2500, 500));
  await expect.poll(async () => (await zones(page, id))[0]?.left?.[1]?.x).toBeGreaterThan(2400);
  const z = await zones(page, id);
  expect(z[2]).toEqual({ ...Z1[2], risers: null });
  // Podesta vyplní místo přesně: zub u prvního ramene, u druhého zůstane hrana 2200.
  expect(z[1]?.outline?.some((p) => p.x === 2200 && p.y === 2100)).toBe(true);
  const rows = await page.evaluate(() => window.__bim!.query('stair.list', {}) as { runs: unknown[] }[]);
  expect(rows[0]?.runs).toHaveLength(2);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await zones(page, id))[0]?.left?.[1]?.x).toBe(2200);
});

test(`${P} / 2.3 úchop bodu obrysu podesty a vnějšího boku ramene`, async ({ page }) => {
  const id = await setup(page);
  await dragPx(page, await px(page, 3300, 2100), await px(page, 3700, 2100));
  await expect.poll(async () => (await zones(page, id))[1]?.outline?.some((p) => p.x > 3600)).toBe(true);
  // Vnější (pravý) bok prvního ramene ven: šířka ramene roste, podesta se rozšíří s ním.
  await dragPx(page, await px(page, 1100, 0), await px(page, 1100, -300));
  await expect.poll(async () => (await zones(page, id))[0]?.left?.[0]?.y).toBe(1000);
  await expect
    .poll(async () => Math.min(...((await zones(page, id))[1]?.outline ?? []).map((p) => p.y)))
    .toBeLessThan(-200);
});
