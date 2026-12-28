// Čalounění z vlastního tvaru (docs/STAV-calouneni.md 11): od prázdného předmětu v editoru šablon přes „čalounění
// desky“, opěrák s oblým horním okrajem a dvě křídla až po nasazení na desku skříně. Jen myš, čísla a vzorce.
import { expect, test, type Page } from './base.ts';
import { fill, t, template } from './editor-sablon-helpers.ts';
import { addFn, frontPoint, openFlag } from './nabytek-helpers.ts';
import { openLibraryWindow } from './panel-helpers.ts';

const P = 'STAV-calouneni 11';
const snap = async (page: Page, name: string) => {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

/** Bod výkresu Editoru 2D na obrazovce. */
async function drawPoint(page: Page, x: number, y: number) {
  const canvas = t(page, 'editor2d-canvas');
  const place = async () =>
    JSON.stringify([await canvas.boundingBox(), JSON.parse((await canvas.getAttribute('data-view')) ?? '0')]);
  let last = '';
  await expect.poll(async () => last === (last = await place()), { intervals: [150] }).toBe(true);
  const [box, v] = JSON.parse(last) as [{ x: number; y: number }, { s: number; ox: number; oy: number }];
  return [box.x + v.ox + x * v.s, box.y + v.oy - y * v.s] as const;
}

async function blankUpholstery(page: Page) {
  await openLibraryWindow(page, 'furniture');
  await t(page, 'lib-furn-own').getByRole('button').first().click();
  await t(page, 'lib-furn-own-new').click();
  await expect(t(page, 'tpl-title')).toContainText('Nová šablona');
  await t(page, 'tpl-sec-item-row').click();
  await fill(page, 'tpl-name', 'Opěrák od ruky');
  await t(page, 'tpl-purpose').selectOption('upholstery');
  // Míry prázdné šablony se rovnou přizpůsobí desce: šířka, výška a hloubka jako tloušťka pěny.
  await expect(t(page, 'tpl-take-width')).toHaveValue('šířka');
  await expect(t(page, 'tpl-take-height')).toHaveValue('výška');
  await expect(t(page, 'tpl-take-depth')).toHaveValue('hloubka');
  await t(page, 'tpl-sec-measures-row').click();
  await t(page, 'tpl-measure-open-hloubka').click();
  await fill(page, 'tpl-m-default', '80');
}

/** Záda: první díl vyplní desku, v Editoru 2D se zaoblí oba horní rohy. */
async function back(page: Page) {
  await t(page, 'tpl-add-extrusion').click();
  await expect
    .poll(async () => (await template(page)).parts[0])
    .toMatchObject({ dx: 'šířka', dy: 'hloubka', dz: 'výška', shape: { axis: 'y' } });
  await t(page, 'tpl-shape-draw').click();
  await expect(t(page, 'part-outline-check')).toContainText('Uzavřený obrys 600 × 400 mm');
  await page.keyboard.type('F');
  await page.keyboard.press('Enter');
  for (const x of [0, 600]) {
    await page.mouse.click(...(await drawPoint(page, x, 150)));
    await page.mouse.click(...(await drawPoint(page, 300 + (x - 300) / 3, 400)));
    await page.keyboard.type('200');
    await page.keyboard.press('Enter');
  }
  await page.keyboard.press('Escape');
  await expect(t(page, 'part-outline-check')).toContainText('Uzavřený obrys 600 × 400 mm');
  await page.mouse.move(...(await drawPoint(page, 300, 200)));
  await snap(page, 'vlastni-tvar-obrys');
  await t(page, 'editor2d-done').click();
  await expect(t(page, 'tpl-part-panel')).toBeVisible();
  const shape = (await template(page)).parts[0]!['shape'] as {
    contour: { points: number[][]; bulges: number[] };
  };
  expect(shape.contour.bulges.filter((b) => b !== 0)).toHaveLength(2);
  expect(shape.contour.points).toEqual(
    expect.arrayContaining([
      [0, 0],
      [200, 400],
    ]),
  );
}

/** Křídlo dopředu od pěny, zrcadlené na druhou stranu. */
async function wings(page: Page) {
  await t(page, 'tpl-add-roundedBox').click();
  for (const [id, v] of [
    ['x', '0'],
    ['dx', 'hloubka'],
    ['y', 'hloubka'],
    ['dy', '140'],
    ['z', '0'],
    ['dz', '0.55 * výška'],
  ] as const)
    await fill(page, `tpl-f-${id}`, v);
  await t(page, 'tpl-ps-rep-row').click();
  await t(page, 'tpl-mirror-x').click();
  await expect.poll(async () => (await template(page)).parts[1]!['mirror']).toBe('x');
  await snap(page, 'vlastni-tvar-editor');
}

const lounge = (page: Page) =>
  page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets).find((x) => x.mark === 'L1')!;
    return c as never as { id: string; fittings: { id: string; typeId: string; side?: string }[] };
  });

test(`${P}: opěrák s křídly od prázdného předmětu až na desku, jen myší`, async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1700, height: 1000 });
  await openFlag(page, '&ukazka=calouneni');
  await blankUpholstery(page);
  await back(page);
  await wings(page);
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().itemTemplates!).at(-1)!);

  await page.getByRole('tab', { name: /1\.NP/ }).first().click();
  const c = await lounge(page);
  await page.evaluate((x) => window.__bim!.pickCabinets([x]), c.id);
  await t(page, 'cabinet-open-editor').click();
  // Dosavadní vzor pryč, na holou desku opěráku nové čalounění a v něm vlastní tvar.
  const at = await frontPoint(page, 800, 700);
  await page.mouse.click(at.x, at.y);
  await t(page, 'cm-delete').click();
  await expect.poll(async () => (await lounge(page)).fittings.length).toBe(c.fittings.length - 1);
  await page.mouse.click(at.x, at.y);
  await addFn(page, 'calouneni', 'ca_hladke');
  await expect.poll(async () => (await lounge(page)).fittings.length).toBe(c.fittings.length);
  const added = (await lounge(page)).fittings.at(-1)!;
  await t(page, `fitting-${added.id}-pattern-${id}`).click();
  await expect.poll(async () => (await lounge(page)).fittings.at(-1)!.typeId).not.toBe(added.typeId);
  await fill(page, `fitting-${added.id}-thickness`, '80');
  await expect(t(page, `fitting-${added.id}-thickness`)).toHaveValue('80');
  // Materiál se jmenuje podle skupiny šablony.
  await expect(t(page, `fitting-${added.id}-mat-body`)).toBeVisible();
  await snap(page, 'vlastni-tvar-nasazeny');
  await t(page, 'undo').click();
  await t(page, 'undo').click();
  await expect.poll(async () => (await lounge(page)).fittings.at(-1)!.typeId).toBe(added.typeId);
});
