// Prohlížečové testy základů Z1c a Z1d (docs/maketa-zaklady.md E1–E3, K1): karta Základy v Editoru typů, výkaz
// a kontrola s opravou. Zapnuto natrvalo. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, model, selection, typeKind } from './helpers.ts';
import { openSection, openTypeEditor, panelClosed } from './panel-helpers.ts';

const M = 'maketa-zaklady';

async function start(page: Page, sample: string) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 5, undefined, {
    timeout: 30_000,
  });
}
const id = (page: Page, testid: string) => page.getByTestId(testid);
async function fill(page: Page, testid: string, v: string) {
  await id(page, testid).fill(v);
  await id(page, testid).press('Enter');
}
const type = async (page: Page, mark: string) =>
  Object.values((await model(page)).footingTypes).find((t) => t.mark === mark);
const concrete = (page: Page) =>
  page.evaluate(
    () => (window.__bim!.query('foundation.list', {}) as { total: { concrete: number } }).total.concrete,
  );
async function openPlan(page: Page) {
  await openSection(page, 'contents');
  await page.getByRole('tab', { name: 'Pohledy' }).click();
  await page.locator('[data-testid="saved-view"][data-name="Základy"]').click();
  await expect(page.getByTestId('window').getByText('Půdorys základů · pod 1.NP')).toBeVisible();
  await panelClosed(page);
}
async function check(page: Page) {
  await openPlan(page);
  await id(page, 'ib-group-kontr-head').click();
  await id(page, 'check-run').click();
}

test(`${M} / E1: z pasu do Editoru typů; výška, přesah v kótě a Zpět platí pro všech 5 pasů`, async ({
  page,
}) => {
  await start(page, 'zaklady-typy');
  await openPlan(page);
  await clickAt(page, -165, 2500);
  await page.getByRole('tab', { name: 'Typ', exact: true }).click();
  await id(page, 'open-footing-type-editor').click();
  await expect(id(page, 'type-mark')).toHaveValue('Z1');
  await expect(page.getByText('5 pasů v projektu')).toBeVisible();
  expect(await concrete(page)).toBe(14.78);
  await fill(page, 'footing-part-2-height', '600');
  expect((await type(page, 'Z1'))?.parts[1]).toMatchObject({ height: 600 });
  expect(await concrete(page)).toBeGreaterThan(17);
  await page.keyboard.press('Control+z');
  expect(await concrete(page)).toBe(14.78);
  await page.locator('.ts-stage .d[data-d~="o2l"] text').first().click({ force: true });
  await id(page, 'type-dim-edit').fill('200');
  await id(page, 'type-dim-edit').press('Enter');
  expect((await type(page, 'Z1'))?.parts[1]?.width).toMatchObject({ left: 200, right: 150 });
});

test(`${M} / E1–E3: části, tvar, osa, výšky a betonáž zapíšou typ`, async ({ page }) => {
  await start(page, 'zaklady-typy');
  await openTypeEditor(page);
  await typeKind(page, 'footings');
  await id(page, 'window-type-Z2').click();
  await expect(page.getByText('Typ zatím není v projektu použitý.')).toBeVisible();
  await id(page, 'footing-part-add').click();
  expect((await type(page, 'Z2'))?.parts.map((p) => p.height)).toEqual(['rest', 100]);
  await id(page, 'footing-part-2-shape-step').click();
  expect((await type(page, 'Z2'))?.parts[1]?.profile).toBe('step');
  await id(page, 'fp-sec-axis-head').click();
  await expect(id(page, 'type-preview')).toHaveAttribute('data-view', 'pu');
  await id(page, 'footing-type-axis-outer').click();
  await fill(page, 'footing-type-end', '200');
  await id(page, 'fp-sec-levels-head').click();
  await id(page, 'footing-type-top-host').click();
  await id(page, 'fp-sec-props-head').click();
  await id(page, 'footing-type-pour').getByText('do výkopu').click();
  expect(await type(page, 'Z2')).toMatchObject({
    axis: 'outer',
    endExtension: 200,
    top: 'host',
    pour: 'pit',
  });
  await id(page, 'window-type-new').click();
  await id(page, 'type-template-strip-800-step').click();
  await expect(id(page, 'type-mark')).toHaveValue('Z4');
});

test(`${M} / K1: tři varování, oprava tlačítkem je hned smaže, meze jdou změnit`, async ({ page }) => {
  await start(page, 'zaklady-kontrola');
  await check(page);
  const issues = id(page, 'check-issue');
  await expect(issues).toHaveCount(3);
  await expect(issues.nth(0)).toContainText('Nosná stěna „střední 330“ nemá základ.');
  await expect(issues.nth(1)).toContainText('spára je 700 mm pod terénem, zadáno je nejméně 800.');
  await expect(issues.nth(2)).toContainText('osa je 180 mm vedle. Červeně je stěna.');
  await issues.nth(1).click();
  expect((await selection(page)).kinds).toMatchObject({ footingIds: [expect.any(String)] });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Založit pas Z1' }).click();
  await expect(issues).toHaveCount(2);
  await page.getByRole('button', { name: 'Vrátit pod stěnu' }).click();
  await expect(issues).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(issues).toHaveCount(2);
  await id(page, 'ib-group-zaklady-meze-head').click();
  await fill(page, 'foundation-rule-depthOuter', '700');
  await expect(issues).toHaveCount(1);
});

test(`${M} / V1: výkaz základů mezi výchozími výkazy – beton a bednění`, async ({ page }) => {
  await start(page, 'zaklady');
  await openSection(page, 'contents');
  await id(page, 'open-schedule-Výkaz základů').click();
  const row = page.getByRole('row', { name: /základový pas vnitřní/ });
  await expect(row).toContainText('3,16');
  await expect(page.getByRole('row', { name: /ztracené bednění/ })).toContainText('24,78');
});
