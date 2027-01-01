// Směr u dlouhých hran (standard-rucni-kresleni 2.2, přepínač smer-u-kurzoru): skutečná myš na ukázce dlouha-hrana.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, px, selection, walls } from './helpers.ts';

const T = 'standard-rucni-kresleni 2.2 / směr u dlouhých hran';
const scene = async (page: Page, flags = '&flags=smer-u-kurzoru') => {
  await page.setViewportSize({ width: 1740, height: 1000 });
  await page.goto(`./?ukazka=dlouha-hrana${flags}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.065, 50, 600));
};
const corner = (page: Page, i: number) =>
  page.evaluate((k) => {
    const s = Object.values(window.__bim!.model().elements).find((e) => e.category === 'slab');
    return s?.category === 'slab' ? s.outline[k]! : null;
  }, i);
/** Táhne roh `i` desky svisle o `dy` mm a vrátí, o kolik se posunul. */
async function drag(page: Page, i: number, dy: number, mod?: 'Shift') {
  await clickAt(page, 6000, 0);
  expect((await selection(page)).slabs).toHaveLength(1);
  const at = (await corner(page, i))!;
  await dragPx(page, await px(page, at.x, at.y), await px(page, at.x, at.y + dy), mod);
  const to = (await corner(page, i))!;
  expect(Math.abs(to.x - at.x)).toBeLessThan(15);
  return to.y - at.y;
}
/** Pravý dolní roh (předchozí hrana 13,4 m) a pravý horní (13,4 m má hrana za ním). */
const LOWER = 1;
const UPPER = 2;

for (const [name, i] of [
  ['dolní', LOWER],
  ['horní', UPPER],
] as const)
  for (const dy of [500, 100])
    test(`${T}: pravý ${name} roh desky 13,4 m jde posunout o ${dy} mm bez Altu`, async ({ page }) => {
      await scene(page);
      expect(Math.abs((await drag(page, i, dy)) - dy)).toBeLessThan(15);
    });

for (const [name, i] of [
  ['dolní', LOWER],
  ['horní', UPPER],
] as const)
  test(`${T}: pravý ${name} roh tažený o 100 mm a napsaných 200 = posun o 200`, async ({ page }) => {
    await scene(page);
    await clickAt(page, 6000, 0);
    const at = (await corner(page, i))!;
    const [a, b] = [await px(page, at.x, at.y), await px(page, at.x, at.y + 100)];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.keyboard.type('200');
    await page.keyboard.press('Enter');
    await page.mouse.up();
    const to = (await corner(page, i))!;
    expect(to.y - at.y).toBeCloseTo(200, 0);
    expect(Math.abs(to.x - at.x)).toBeLessThan(15);
  });

test(`${T}: Shift a vypnutý přepínač drží hranu vodorovně jako dosud`, async ({ page }) => {
  await scene(page);
  expect(await drag(page, LOWER, 500, 'Shift')).toBeCloseTo(0, 1);
  await scene(page, '');
  expect(await drag(page, LOWER, 500)).toBeCloseTo(0, 1);
  expect(await drag(page, UPPER, 100)).toBeCloseTo(0, 1);
});

test(`${T}: dlouhá stěna drží vodorovně i s kurzorem 3 body vedle`, async ({ page }) => {
  await scene(page);
  await page.keyboard.press('w');
  await clickAt(page, 0, -1500);
  const b = await px(page, 13000, -1500);
  await page.mouse.move(b.x, b.y + 3, { steps: 5 });
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await walls(page)).filter((w) => w.category === 'wall').length).toBe(1);
  const w = (await walls(page)).find((e) => e.category === 'wall')!;
  expect(w.path.end.y).toBeCloseTo(w.path.start.y, 6);
});
