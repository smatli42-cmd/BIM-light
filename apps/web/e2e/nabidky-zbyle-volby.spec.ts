// Zbylé volby z docs/kontrola-menu.md, kapitola 4, v prohlížeči: karty se vejdou na notebook 1366 × 768 a jdou
// ovládat levým klikem.
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, room, run } from './helpers.ts';

const T = 'kontrola-menu 4';

/** Prvek leží celý v okně. */
async function fits(page: Page, id: string) {
  const b = (await page.getByTestId(id).boundingBox())!;
  const view = page.viewportSize()!;
  expect(Math.min(b.x, b.y)).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(view.width);
  expect(b.y + b.height).toBeLessThanOrEqual(view.height);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
});

test(`${T}: vlastní vzhled stěny – barva z nabídky, poznámka a návrat podle stylu`, async ({
  page,
}, info) => {
  const [id] = await room(page);
  await run(page, 'element.setGraphicOverride', { elementIds: [id], effect: { fillColor: '#ffeeaa' } });
  const at = (await model(page)).elements[id]!.path;
  await clickAt(page, (at.start.x + at.end.x) / 2, (at.start.y + at.end.y) / 2);
  await page.getByTestId('own-look').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('own-look-note')).toContainText('výplň');
  await page.getByTestId('own-look-color').click();
  await page.locator('[data-testid^="own-look-color-opt-#"]').first().click();
  await expect(page.getByTestId('own-look-note')).toContainText('barva čar');
  await page.screenshot({ path: info.outputPath('vzhled.png') });
  await page.getByTestId('own-look-reset').click();
  expect((await model(page)).elements[id]!.graphicOverride ?? null).toBeNull();
});

test(`${T}: velikosti na papíře a balíček jsou dole v Nastavení zobrazení a vejdou se`, async ({
  page,
}, info) => {
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await fits(page, 'ds-package-load');
  await fits(page, 'ds-package-save');
  await page.getByTestId('paper-sizes').click();
  const field = page.getByTestId('paper-size-tileOriginMark');
  await field.scrollIntoViewIfNeeded();
  await fits(page, 'paper-size-tileOriginMark');
  await page.screenshot({ path: info.outputPath('papir.png') });
  await field.fill('6');
  await field.press('Enter');
  expect((await model(page)).display.paperSizes.tileOriginMark).toBe(6);
});

test(`${T}: funkce místností se upraví v kartě u pole Kategorie`, async ({ page }, info) => {
  await room(page);
  const at = await page.evaluate(() => {
    const walls = Object.values(window.__bim!.model().elements).flatMap((w) => ('path' in w ? [w.path] : []));
    const mid = (k: 'x' | 'y') => walls.reduce((n, p) => n + p.start[k] + p.end[k], 0) / (2 * walls.length);
    return { x: mid('x'), y: mid('y') };
  });
  const storeyId = await page.evaluate(() => Object.keys(window.__bim!.model().storeys)[0]!);
  await run(page, 'room.create', { storeyId, point: at });
  await clickAt(page, at.x, at.y);
  await page.getByTestId('room-categories').click();
  const n = Object.keys((await model(page)).roomCategories).length;
  await page.getByTestId('room-cat-new').scrollIntoViewIfNeeded();
  await fits(page, 'room-cat-new');
  await page.getByTestId('room-cat-new').click();
  await page.screenshot({ path: info.outputPath('funkce.png') });
  expect(Object.keys((await model(page)).roomCategories)).toHaveLength(n + 1);
});

test(`${T}: vlastní typ elektro značky – kopie z karty u nástroje, popisek vedle pole`, async ({
  page,
}, info) => {
  await page.getByTestId('tool-electro').click();
  await page.getByTestId('electro-type-card').click();
  await page.getByTestId('electro-type-copy').click();
  if (!(await page.getByTestId('electro-type-name').isVisible()))
    await page.getByTestId('electro-type-card').click();
  await fits(page, 'electro-type-copy');
  const field = page.getByTestId('electro-type-name');
  const label = (await field.locator('xpath=../span').boundingBox())!;
  expect(label.x + label.width).toBeLessThanOrEqual((await field.boundingBox())!.x);
  await page.screenshot({ path: info.outputPath('elektro.png') });
  await page.getByTestId('electro-type-delete').click();
  expect(Object.values((await model(page)).electroTypes).every((t) => t.source)).toBe(true);
});
