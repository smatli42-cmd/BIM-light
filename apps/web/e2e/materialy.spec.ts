// Prohlížečové testy: knihovna šraf, panel Materiály a materiál vrstvy (doplněk šraf a materiálů).
import { expect, test } from './base.ts';
import { clickAt, model, open, wall } from './helpers.ts';
import { openTile } from './panel-helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('katalog-sraf-materialu / UI', () => {
  test('knihovna šraf ukáže všech 40 šraf v pořadí z arditu, modelové povrchy až za nimi (navrh-povrchove-srafy 4.1)', async ({
    page,
  }) => {
    await openTile(page, 'hatches');
    const items = page.getByTestId('hatch-item');
    await expect(items.first()).toContainText('1. bez šrafy');
    await expect(items.nth(39)).toContainText('40. Krytina');
    await expect(items.nth(40)).toBeVisible();
    await expect(items.nth(40)).toContainText('dílec');
  });

  test('panel Materiály: počet, hledání, rozbalení s Použitím a změna šrafy přes příkaz', async ({
    page,
  }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await openTile(page, 'materials');
    await expect(page.getByTestId('library-rows-materials').locator('h3')).toContainText('Materiály · 30'); // 15 základních + 8 úprav povrchů (i Omítka štuková) + 5 střech + dřevo C24 a ocel S235 (krov)
    await page.getByTestId('library-search').fill('zdivo keram');
    await expect(page.getByTestId('material-row')).toHaveCount(1);
    await page.getByTestId('material-row').click();
    await expect(page.getByTestId('material-usage')).toContainText('1 prvek');
    await page.getByTestId('field-hatchId').selectOption('hatch.zdivo-mrizka');
    const m = await model(page);
    const zdivo = Object.values(m.materials).find((x) => x.name === 'Zdivo keramické');
    expect(zdivo?.hatchId).toBe('hatch.zdivo-mrizka');
  });

  test('vybraná stěna: změna materiálu vrstvy se uloží do typu', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await clickAt(page, 2000, 150);
    const m0 = await model(page);
    const beton = Object.values(m0.materials).find((x) => x.name === 'Železobeton')!;
    await page.getByTestId('layer-material-0').selectOption(beton.id);
    const m = await model(page);
    const t = Object.values(m.wallTypes).find((x) => x.name === 'Zdivo 300');
    expect(t?.bands[0]?.layers[0]?.materialId).toBe(beton.id);
  });
});
