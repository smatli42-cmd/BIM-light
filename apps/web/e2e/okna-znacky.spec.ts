// Prohlížečové testy půdorysných značek oken podle vzoru uživatele 2026-12-10 (STAV-okna-dvere, akceptační
// list „Značky oken“ 7 a 8): šipky přehození u vybraného okna, editor – štulp, bezrámové, parapety a náhled.
import { expect, test } from './base.ts';
import { clickAt, clickPx, model, selection } from './helpers.ts';

type Page = Parameters<typeof clickAt>[0];

/** Ukázka okna-znacky, výřez 0,4 px na mm se středem v bodě (x, y) modelu. */
async function openAt(page: Page, x: number, y: number) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=okna-znacky');
  await page.waitForFunction(() => !!window.__bim);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  await page.evaluate(() => window.__bim!.setView(0.4, 0, 0));
  const p = await page.evaluate(([a, b]) => window.__bim!.toPage(a, b), [x, y] as const);
  const [ox, oy] = [Math.round(c.x + c.width / 2 - p.x), Math.round(c.y + c.height / 2 - p.y)];
  await page.evaluate(([a, b]) => window.__bim!.setView(0.4, a, b), [ox, oy] as const);
}

const fillOf = async (page: Page, id: string) => (await model(page)).openings[id]!.fill!;
const flip = async (page: Page, what: 'side' | 'hand') => {
  const g = (await page.evaluate(() => window.__bim!.flips())).find((f) => f.what === what)!;
  await clickPx(page, g.at);
};

test('značky oken 7 (pokyn uživatele 2026-12-10): vybrané okno má dvě šipky – vně / uvnitř a levé / pravé', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const [id] = (await selection(page)).openings;
  expect(id).toBeTruthy();
  expect((await page.evaluate(() => window.__bim!.flips())).map((f) => f.what)).toEqual(['side', 'hand']);
  const before = await fillOf(page, id!);
  await flip(page, 'side');
  await expect.poll(async () => (await fillOf(page, id!)).openSide).not.toBe(before.openSide);
  expect((await fillOf(page, id!)).mirror ?? false).toBe(before.mirror ?? false);
  await flip(page, 'hand');
  await expect.poll(async () => (await fillOf(page, id!)).mirror ?? false).toBe(!(before.mirror ?? false));
  // Ctrl+Z vrátí jen poslední přehození.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await fillOf(page, id!)).mirror ?? false).toBe(before.mirror ?? false);
});

test('značky oken 8 (pokyn uživatele 2026-12-10): editor – náhled půdorysné značky, bezrámové, štulp, přesah parapetu do stran', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const preview = page.getByTestId('window-plan-preview');
  await expect(preview.locator('svg')).toBeVisible();
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const svg0 = await preview.innerHTML();
  await page.getByTestId('we-frameless').check();
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.frameless).toBe(true);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg0);
  const svg1 = await preview.innerHTML();
  await page.getByTestId('we-tool-stulp').click();
  await page.getByTestId('window-panel-root').click();
  await expect
    .poll(async () => {
      const g = (await model(page)).windowTypes[typeId]!.grid;
      return g.kind === 'split' ? g.bar : 'pole';
    })
    .toBe(0);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg1);
  // Přesah vnějšího parapetu do stran (připomínka uživatele 2026-12-10), výchozí 20 mm.
  const svg2 = await preview.innerHTML();
  const side = page.getByTestId('we-sill-outer-side');
  await expect(side).toHaveValue('20');
  await side.fill('80');
  await side.press('Enter');
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.sills.outer.side).toBe(80);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg2);
});

test('značky oken 9 (připomínka uživatele 2026-12-10): ostění v editoru okna – výchozí ozub a náhled značky', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const preview = page.getByTestId('window-plan-preview');
  await expect(preview.locator('svg')).toBeVisible();
  const svg0 = await preview.innerHTML();
  await page.getByTestId('we-reveal-exterior').selectOption('rebate');
  await expect
    .poll(async () => (await model(page)).windowTypes[typeId]!.reveals.exterior)
    .toMatchObject({ kind: 'rebate', width: 50, depth: 65 });
  await expect.poll(() => preview.innerHTML()).not.toBe(svg0);
  await expect(page.getByTestId('we-reveal-exterior-depth')).toHaveValue('65');
});
