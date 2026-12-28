// Prohlížečový test zkosených základů (docs/navrh-zaklady.md, tvar části, 3.8): přepnutí pasu i patky na zkosený tvar
// v Editoru typů, číselná pole a náhled. Data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { model, typeKind } from './helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const N = 'navrh-zaklady zkosený tvar';

async function editor(page: Page, sample: string, mark: string) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 5, undefined, {
    timeout: 30_000,
  });
  await openTypeEditor(page);
  await typeKind(page, 'footings');
  await page.getByTestId(`window-type-${mark}`).click();
}
async function fill(page: Page, testid: string, v: string) {
  await page.getByTestId(testid).fill(v);
  await page.getByTestId(testid).press('Enter');
}
const part = async (page: Page, mark: string, i = 0) =>
  Object.values((await model(page)).footingTypes).find((t) => t.mark === mark)?.parts[i];
const concrete = (page: Page) =>
  page.evaluate(
    () => (window.__bim!.query('foundation.list', {}) as { total: { concrete: number } }).total.concrete,
  );

test(`${N}: pas jde v Editoru typů přepnout na zkosený a výšky změnit; beton to hned ukáže`, async ({
  page,
}) => {
  await editor(page, 'zaklady', 'Z1');
  const before = await concrete(page);
  await page.getByTestId('footing-part-2-shape-taper').click();
  expect(await part(page, 'Z1', 1)).toMatchObject({ profile: 'taper', height: 500, taperHeight: 250 });
  expect(await concrete(page)).toBeLessThan(before);
  await fill(page, 'footing-part-2-taper', '300');
  await fill(page, 'footing-part-2-upright', '200');
  await fill(page, 'footing-part-2-top-left', '20');
  expect(await part(page, 'Z1', 1)).toMatchObject({ height: 500, taperHeight: 300, topWidth: { left: 20 } });
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  expect(await part(page, 'Z1', 1)).toMatchObject({ profile: 'rect' });
  expect(await concrete(page)).toBe(before);
});

test(`${N}: patka má rozměr dole i nahoře a kótu zkosení jde přepsat v náhledu`, async ({ page }) => {
  await editor(page, 'zaklady-patky', 'P1');
  await page.getByTestId('footing-pad-shape-taper').click();
  expect(await part(page, 'P1')).toMatchObject({ profile: 'taper', height: 800, taperHeight: 400 });
  await fill(page, 'footing-pad-width', '800');
  await fill(page, 'footing-pad-top-width', '350');
  await fill(page, 'footing-pad-top-length', '400');
  await page.locator('.ts-stage .d[data-d~="hz"] text').first().click({ force: true });
  await page.getByTestId('type-dim-edit').fill('500');
  await page.getByTestId('type-dim-edit').press('Enter');
  expect(await part(page, 'P1')).toMatchObject({
    ...{ width: { fixed: 800 }, topWidth: { fixed: 350 }, topLength: 400 },
    ...{ height: 900, taperHeight: 500 },
  });
});
