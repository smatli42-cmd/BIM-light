// Prohlížečové testy základů Z3 (docs/navrh-zaklady.md, maketa N5, E3 a prostup PR1): odskoky v info boxu a v okně
// Rozvinutý pas, nabídka výšky po modulu, nástroj Prostup základem. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, model, moveTo } from './helpers.ts';

const N = 'navrh-zaklady Z3';
/** Snímky pro porovnání s maketou: SNIMKY=<složka> npx playwright test … zaklady-odskoky. */
const SHOTS = process.env['SNIMKY'];
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function start(page: Page) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=zaklady-odskoky');
  await page.waitForFunction(
    () => Object.keys(window.__bim?.model().footings ?? {}).length === 5,
    undefined,
    {
      timeout: 30_000,
    },
  );
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await page.getByTestId('panel-close').click();
  // Půdorys se rozšíří do uvolněného místa až po překreslení.
  await expect(page.getByTestId('panel')).toHaveCount(0);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))));
}

const footings = async (page: Page) => Object.values((await model(page)).footings);
const steps = async (page: Page) =>
  (await footings(page)).flatMap((f) => (f.steps ?? []).map((x) => [x.at, x.drop]));
const openings = async (page: Page) => (await footings(page)).flatMap((f) => f.openings ?? []);

/** Bod okna Rozvinutý pas: `at` mm od začátku pasu (8 830 mm mezi okraji 34 px), výška hrany podle kóty úseku. */
async function unrolledPoint(page: Page, at: number, z: number) {
  const box = (await page.getByTestId('unrolled-canvas').boundingBox())!;
  const k = (box.width - 68) / 8830;
  // Kresba je na střed okna: meze −3600 až 100 mm.
  return { x: box.x + 34 + at * k, y: box.y + box.height / 2 - (z + 1750) * k, k };
}

test(`${N} / 3: odskoky v info boxu a v okně Rozvinutý pas, tah hrany po 250 a do stran, kóta jde přepsat`, async ({
  page,
}) => {
  await start(page);
  await clickAt(page, 10965, 3900);
  const box = page.getByTestId('footing-steps');
  await expect(box.getByTestId('footing-step')).toHaveCount(2);
  await expect(page.getByTestId('footing-step-at-1')).toHaveValue('1600');
  await expect(page.getByTestId('footing-step-overlap')).toHaveValue('600');
  await expect(page.getByTestId('footing-bottom-end')).toHaveText(/^[-−]2,300$/);
  await page.getByTestId('footing-unrolled').click();
  await expect(page.getByTestId('unrolled-label')).toHaveText('Rozvinutý pas · východní');
  await expect(page.getByText('Východní pas – rozvinutý')).toBeVisible();
  await expect(page.getByText('Táhni svislou hranu odskoku. Modul výšky 250 mm.')).toBeVisible();
  await page.getByTestId('footing-step-at-1').hover();
  await shot(page, 'N5-radek');
  await page.mouse.move(600, 700);
  await shot(page, 'N5-program');

  const p = await unrolledPoint(page, 1600, -1550);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 400 * p.k, p.y, { steps: 5 });
  await shot(page, 'N5-tah');
  await page.mouse.up();
  const [moved] = await steps(page);
  expect(moved![0]).toBeGreaterThan(1900);
  expect(moved![0]! % 10).toBe(0);
  await page.keyboard.press('Control+z');
  expect(await steps(page)).toEqual([
    [1600, 500],
    [5200, 500],
  ]);
  // Dolů: výška po celých tvárnicích.
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x, p.y + 260 * p.k, { steps: 5 });
  await page.mouse.up();
  expect((await steps(page))[0]).toEqual([1600, 750]);
  await page.keyboard.press('Control+z');
  // Kóta posledního úseku 3 630 → 3 330 posune druhý odskok.
  const d = await unrolledPoint(page, 7015, -2300);
  await page.mouse.click(d.x, d.y + 35);
  await page.getByTestId('unrolled-dim').fill('3330');
  await page.keyboard.press('Enter');
  expect((await steps(page))[1]).toEqual([5500, 500]);
});

test(`${N} / 4: výška 300 nabídne 250 nebo 500; odskok jde přidat i odebrat`, async ({ page }) => {
  await start(page);
  await clickAt(page, 10965, 3900);
  await page.getByTestId('footing-step-drop-1').fill('300');
  await page.keyboard.press('Enter');
  const offer = page.getByTestId('footing-step-choices');
  await expect(offer).toContainText('300 nevyjde na tvárnice 250');
  await expect(offer.getByRole('button')).toHaveText(['250', '500']);
  await shot(page, 'N5-nabidka');
  expect((await steps(page))[0]).toEqual([1600, 500]);
  await offer.getByRole('button', { name: '250' }).click();
  expect((await steps(page))[0]).toEqual([1600, 250]);
  await page.getByTestId('footing-step-remove-1').click();
  await page.getByTestId('footing-step-remove-1').click();
  expect(await steps(page)).toEqual([]);
  // Bez odskoků je sekce podle makety N3 a tlačítko první odskok přidá.
  await expect(page.getByText('žádné')).toBeVisible();
  await page.getByTestId('footing-step-add').click();
  expect(await steps(page)).toEqual([[4420, 500]]);
  await expect(page.getByTestId('unrolled-label')).toBeVisible();
});

test(`${N} / 1: nástroj Prostup základem – náhled, klik, pole v info boxu, číslo od začátku pasu`, async ({
  page,
}) => {
  await start(page);
  await page.getByTestId('pal-foundation').click();
  await expect(page.getByTestId('tool-footingOpening')).toBeVisible();
  await shot(page, 'N1-paleta');
  await page.getByTestId('tool-footingOpening').click();
  await page.getByTestId('footing-opening-new-name').fill('vodovod');
  await page.keyboard.press('Enter');
  await moveTo(page, 4000, 4465);
  await expect(page.getByTestId('tracker-Od začátku')).toBeVisible();
  await shot(page, 'PR-nastroj');
  await clickAt(page, 4000, 4465);
  const made = async () => (await openings(page)).find((o) => o.mark === 'PR3');
  expect(await made()).toMatchObject({ width: 250, height: 250, bottom: -1150, name: 'vodovod' });
  // Jeden pixel je při tomhle přiblížení asi 23 mm.
  expect(Math.abs((await made())!.at - 3865)).toBeLessThanOrEqual(35);
  await moveTo(page, 6500, 4465);
  await page.keyboard.type('6000');
  await page.keyboard.press('Enter');
  expect((await openings(page)).find((o) => o.mark === 'PR4')!.at).toBe(6000);
  await page.keyboard.press('Escape');
  await clickAt(page, 7600, 4465);
  await expect(page.getByTestId('footing-opening-row')).toHaveCount(3);
  await page.getByTestId('footing-opening-row').first().click();
  await page.getByTestId('footing-opening-bottom').fill('-1300');
  await page.keyboard.press('Enter');
  await shot(page, 'PR-infobox');
  expect((await made())!.bottom).toBe(-1300);
  await page.getByTestId('footing-opening-remove').click();
  expect(await made()).toBeUndefined();
});

test(`${N} / 3: typ má překrytí v odskoku (maketa E3)`, async ({ page }) => {
  await start(page);
  await clickAt(page, 10965, 3900);
  await page.getByTestId('ib-type').click();
  await page.getByTestId('open-footing-type-editor').click();
  await page.getByRole('button', { name: /Výšky a odskoky/ }).click();
  await expect(page.getByTestId('footing-type-overlap')).toHaveValue('600');
  await shot(page, 'E3-program');
  await page.getByTestId('footing-type-overlap').hover();
  await shot(page, 'E3-prekryti');
  await page.getByTestId('footing-type-overlap').fill('800');
  await page.keyboard.press('Enter');
  expect(Object.values((await model(page)).footingTypes)[0]!.stepOverlap).toBe(800);
});
