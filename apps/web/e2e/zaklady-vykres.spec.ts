// Prohlížečové testy základů Z4 (docs/navrh-zaklady.md, maketa V1, R1 a E1): Popsat základy, posun poznámky a sklopeného
// řezu, základ v řezu, zemnicí pásek a izolace v typu. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, model, moveTo } from './helpers.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

const N = 'navrh-zaklady Z4';
/** Snímky pro porovnání s maketou: SNIMKY=<složka> npx playwright test … zaklady-vykres. */
const SHOTS = process.env['SNIMKY'];
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function start(page: Page, view: 'plan' | 'section') {
  await page.setViewportSize({ width: 1366, height: 1000 });
  await page.goto('./?ukazka=zaklady-vykres');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().footings ?? {}).length > 5, undefined, {
    timeout: 30_000,
  });
  if (view === 'plan') {
    await openSection(page, 'contents');
    await page.getByRole('tab', { name: 'Pohledy' }).click();
    await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
    await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  } else {
    await openSection(page, 'contents');
    await page.getByRole('tab', { name: 'Projekt' }).click();
    await page.getByText('Detail A').first().click();
    await expect(page.getByTestId('footing-layer-wall')).toBeVisible();
  }
  await panelClosed(page);
  // Patky leží mimo dům, na širším výkrese je ukáže až oddálení.
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Oddálit' }).click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
}

const footings = async (page: Page) => Object.values((await model(page)).footings);
const labels = async (page: Page) =>
  Object.values((await model(page)).drafts).filter(
    (d) => d.shape.kind === 'label' && d.shape.link?.spot?.startsWith('footing'),
  );

/** Tah myší mezi body modelu (mm) bez přichytávání. */
async function drag(page: Page, from: [number, number], to: [number, number]) {
  await moveTo(page, ...from);
  await page.mouse.down();
  await moveTo(page, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
  await moveTo(page, ...to);
  await page.mouse.up();
}

test(`${N} / 1 a 2: Popsat základy nic nezdvojí, smazaný popis patek doplní jedním popiskem`, async ({
  page,
}) => {
  await start(page, 'plan');
  const before = (await labels(page)).length;
  expect(before).toBeGreaterThan(5);
  await page.getByTestId('foundation-annotate').click();
  await expect(page.getByText('Základy už jsou popsané')).toBeVisible();
  expect((await labels(page)).length).toBe(before);
  await shot(page, 'V1-pudorys');
  const m = await model(page);
  const pads = new Set(
    Object.values(m.footings)
      .filter((f) => m.footingTypes[f.typeId]?.shape === 'pad')
      .map((f) => f.id),
  );
  expect(pads.size).toBe(2);
  const own = async () =>
    (await labels(page)).filter(
      (d) => d.shape.kind === 'label' && d.shape.link?.spot === 'footing' && pads.has(d.shape.link.elementId),
    );
  expect(await own()).toHaveLength(1);
  await clickAt(page, 5400, -2290);
  await page.keyboard.press('Delete');
  expect(await own()).toHaveLength(0);
  await page.getByTestId('foundation-annotate').click();
  expect(await own()).toHaveLength(1);
  expect((await labels(page)).length).toBe(before);
});

test(`${N} / 3: klik na popis ho vybere, sklopený řez jde táhnout podél pasu, poznámka prostupu posunout`, async ({
  page,
}) => {
  await start(page, 'plan');
  await clickAt(page, 1600, 0);
  const at = page.getByTestId('footing-fold-at-1');
  await expect(at).toHaveValue('7050');
  await shot(page, 'V1-infobox');
  const id = (await footings(page)).find((f) => f.foldedSections?.length)!.id;
  const folded = async () => (await model(page)).footings[id]!.foldedSections![0]!.at;
  const was = await folded();
  await drag(page, [4900, 100], [5900, 100]);
  expect(Math.abs((await folded()) - was)).toBeGreaterThan(900);
  expect(Math.abs((await folded()) - was)).toBeLessThan(1100);
  await page.keyboard.press('Control+z');
  expect(await folded()).toBe(was);
  await page.keyboard.press('Escape');
  // Poznámka prostupu PR2 u západního pasu.
  const note = async () =>
    (await footings(page)).flatMap((f) => f.openings ?? []).find((o) => o.name?.includes('elektro'))!;
  expect((await note()).noteOffset).toBeUndefined();
  await drag(page, [1360, 6730], [2360, 7030]);
  const moved = (await note()).noteOffset!;
  expect(moved.x).toBeGreaterThan(900);
  expect(moved.y).toBeGreaterThan(200);
  await page.getByTestId('footing-notes-back').click();
  expect((await note()).noteOffset).toBeUndefined();
});

test(`${N} / 4, maketa R1: řádek panelu zvýrazní vrstvu a vrstva pod myší řádek`, async ({ page }) => {
  await start(page, 'section');
  await expect(page.getByTestId('footing-layer-membrane')).toContainText('u desky, sokl +0,150');
  await expect(page.getByTestId('footing-layer-footing')).toContainText('600 × 500, C16/20');
  await page.getByTestId('footing-layer-cover').hover();
  await expect(page.getByTestId('footing-layer-cover')).toHaveClass(/lit/);
  await shot(page, 'R1-program');
});

test(`${N} / 5: zemnicí pásek jde v typu vypnout a zapnout, izolace přidat a smazat`, async ({ page }) => {
  await start(page, 'plan');
  await clickAt(page, 1600, 0);
  await page.getByTestId('ib-type').click();
  await page.getByTestId('open-footing-type-editor').click();
  const strip = async () => Object.values((await model(page)).footingTypes).find((t) => t.mark === 'Z1')!;
  await page.getByRole('button', { name: /Zemnicí pásek/ }).click();
  await expect(page.getByTestId('footing-type-earth')).toBeChecked();
  await shot(page, 'E1-program');
  await page.getByTestId('footing-type-earth').uncheck();
  expect((await strip()).earthStrip).toBeUndefined();
  await page.getByTestId('footing-type-earth').check();
  await page.getByTestId('footing-type-earth-size').selectOption('40 × 5');
  expect((await strip()).earthStrip).toEqual({ name: 'FeZn', width: 40, thickness: 5, cover: 50 });
  await page.getByRole('button', { name: /Izolace základu/ }).click();
  await page.getByTestId('footing-cover-2').fill('140');
  await page.keyboard.press('Enter');
  expect((await strip()).cover!.map((l) => l.thickness)).toEqual([4, 140]);
  await page.getByTestId('footing-cover-add').click();
  await expect(page.getByTestId('footing-cover')).toHaveCount(3);
  await page.getByTestId('footing-cover-3-remove').click();
  await expect(page.getByTestId('footing-cover')).toHaveCount(2);
});
