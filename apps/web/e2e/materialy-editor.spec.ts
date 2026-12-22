// Prohlížečové testy: Editor typů › Materiály, „…“ u výběru materiálu a + Nový v panelu Materiály
// (rozhodnutí uživatele 2026-12-08).
import { expect, test, type Page } from './base.ts';
import { model, open } from './helpers.ts';

const byName = async (page: Page, name: string) =>
  Object.values((await model(page)).materials).find((m) => m.name === name);

const wallLayer = async (page: Page, type: string, i: number) =>
  Object.values((await model(page)).wallTypes).find((t) => t.name === type)?.bands[0]?.layers[i]?.materialId;

async function openTypes(page: Page) {
  await page.getByTestId('tab-types').click();
  await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
}

test('STAV-materialy: záložka Materiály – Nový, λ, Duplikovat, Smazat', async ({ page }) => {
  await open(page);
  await openTypes(page);
  await page.getByTestId('type-kind-materials').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('mat-tab-new').click();
  await expect(dialog.getByTestId('field-name')).toHaveValue('Nový materiál');
  await dialog.getByTestId('field-name').fill('Malba zelená');
  await dialog.getByTestId('field-name').press('Tab');
  await dialog.getByTestId('field-lambda').fill('0.7');
  await dialog.getByTestId('field-lambda').press('Tab');
  await expect.poll(async () => (await byName(page, 'Malba zelená'))?.lambda).toBe(0.7);
  await expect(dialog.getByTestId('mat-tab-row').filter({ hasText: 'Malba zelená' })).toContainText('λ 0,7');
  await dialog.getByTestId('material-duplicate').click();
  await expect(dialog.getByTestId('field-name')).toHaveValue('Malba zelená (kopie)');
  await dialog.getByTestId('material-delete').click();
  await expect.poll(async () => await byName(page, 'Malba zelená (kopie)')).toBeUndefined();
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
  await dialog.getByTestId('mat-tab-library').click();
  await dialog.getByTestId('mat-lib-insulation-xps').check();
  await dialog.getByTestId('mat-lib-load').click();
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
  await dialog.getByTestId('mat-tab-row').filter({ hasText: 'Železobeton' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog.getByTestId('type-kind-walls')).toHaveAttribute('aria-selected', 'true');
  expect(await wallLayer(page, 'Zdivo 300', 0)).toBe(before);
});

test('STAV-materialy: panel Materiály – + Nový založí a rozbalí materiál', async ({ page }) => {
  await open(page);
  await page.getByTestId('tab-materials').click();
  await page.getByTestId('material-new').click();
  await expect(page.locator('[data-testid=materials] h2')).toContainText('Materiály · 31');
  await expect(page.getByTestId('material-detail').getByTestId('field-name')).toHaveValue('Nový materiál');
});
