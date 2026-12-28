// Prohlížečové testy: Editor typů › Materiály, „…“ u výběru materiálu a + Nový v panelu Materiály
// (rozhodnutí uživatele 2026-12-08).
import { expect, test, type Page } from './base.ts';
import { model, open, typeKind, typeRow, typeSection } from './helpers.ts';
import { openTile, openTypeEditor } from './panel-helpers.ts';

const byName = async (page: Page, name: string) =>
  Object.values((await model(page)).materials).find((m) => m.name === name);

const wallLayer = async (page: Page, type: string, i: number) =>
  Object.values((await model(page)).wallTypes).find((t) => t.name === type)?.bands[0]?.layers[i]?.materialId;

async function openTypes(page: Page) {
  await openTypeEditor(page);
  await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
}

test('STAV-materialy: záložka Materiály – Nový, λ, Duplikovat, Smazat', async ({ page }) => {
  await open(page);
  await openTypes(page);
  await typeKind(page, 'materials');
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('window-type-new').click();
  await page.getByTestId('mat-tab-new').click();
  await expect(dialog.getByTestId('type-name')).toHaveValue('Nový materiál');
  await dialog.getByTestId('type-name').fill('Malba zelená');
  await dialog.getByTestId('type-name').press('Tab');
  await typeSection(page, 'phys');
  await dialog.getByTestId('material-lambda').fill('0,7');
  await dialog.getByTestId('material-lambda').press('Tab');
  await expect.poll(async () => (await byName(page, 'Malba zelená'))?.lambda).toBe(0.7);
  await expect(typeRow(page, 'Malba zelená')).toContainText('λ 0,7');
  await dialog.getByTestId('window-type-duplicate').click();
  await expect(dialog.getByTestId('type-name')).toHaveValue('Malba zelená – kopie');
  await dialog.getByTestId('type-more').click();
  await page.getByTestId('type-delete').click();
  await expect.poll(async () => await byName(page, 'Malba zelená – kopie')).toBeUndefined();
});

test('STAV-materialy: „…“ u vrstvy – načíst z knihovny, Použít vrátí materiál do vrstvy', async ({
  page,
}) => {
  await open(page);
  await openTypes(page);
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('type-search').fill('Zdivo 300');
  await dialog.locator('.fp-type').first().click();
  await dialog.locator('select[data-testid^=layer-material-]').last().selectOption('#materialy');
  await expect(dialog.getByTestId('type-kind-materials')).toHaveAttribute('aria-selected', 'true');
  await expect(dialog.getByTestId('mat-pick-use')).toContainText('Zdivo keramické');
  await dialog.getByTestId('window-type-new').click();
  await page.getByTestId('mat-lib-insulation-xps').check();
  await page.getByTestId('mat-lib-load').click();
  await expect(dialog.getByTestId('mat-pick-use')).toContainText('Tepelná izolace XPS');
  await dialog.getByTestId('mat-pick-use').click();
  await expect(dialog.getByTestId('type-kind-walls')).toHaveAttribute('aria-selected', 'true');
  const xps = await byName(page, 'Tepelná izolace XPS');
  expect(xps?.source?.itemId).toBe('insulation-xps');
  expect(await wallLayer(page, 'Zdivo 300', 0)).toBe(xps?.id);
});

test('STAV-materialy: Esc při výběru přes „…“ vrátí okno bez změny', async ({ page }) => {
  await open(page);
  await openTypes(page);
  const dialog = page.getByTestId('type-editor-dialog');
  const before = await wallLayer(page, 'Zdivo 300', 0);
  await dialog.getByTestId('type-search').fill('Zdivo 300');
  await dialog.locator('.fp-type').first().click();
  await dialog.locator('select[data-testid^=layer-material-]').last().selectOption('#materialy');
  await typeRow(page, 'Železobeton').click();
  await page.keyboard.press('Escape');
  await expect(dialog.getByTestId('type-kind-walls')).toHaveAttribute('aria-selected', 'true');
  expect(await wallLayer(page, 'Zdivo 300', 0)).toBe(before);
});

test('STAV-materialy: panel Materiály – + Nový založí a rozbalí materiál', async ({ page }) => {
  await open(page);
  await openTile(page, 'materials');
  await page.getByTestId('material-new').click();
  await expect(page.getByTestId('library-rows-materials').locator('h3')).toContainText('Materiály · 31');
  await expect(page.getByTestId('material-detail').getByTestId('field-name')).toHaveValue('Nový materiál');
});
