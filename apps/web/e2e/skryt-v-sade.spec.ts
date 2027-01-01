// Skrýt v sadě myší (zadání 2027-01-01): uložit ručně skryté do sady, poznat, co skrývá sada, a vrátit to.
import { expect, test, type Page } from './base.ts';
import { model } from './helpers.ts';
import { pickSet } from './rozhrani-helpers.ts';

const R = 'zadání 2027-01-01 / skrýt v sadě';
const open = (page: Page, name: string) =>
  page.locator(`[data-testid="saved-view"][data-name="${name}"]`).click();

test(`${R} 1–3: uložit ručně skryté do sady, platí v jiném pohledu, v Projektu ne; Odkrýt v sadě`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skryt-v-sade');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('ct-views').click();
  await open(page, 'Ručně skrytá zeď');
  await expect(page.getByTestId('temp-section')).toContainText('Ručně skryto v pohledu: 1');
  const before = Object.values((await model(page)).setHidden ?? {}).flat().length;
  await page.getByTestId('set-open').click();
  await page.getByTestId('set-save-hidden').click();
  await expect(page.getByTestId('temp-section')).not.toContainText('Ručně skryto');
  await open(page, 'Druhý pohled ve Studii');
  await expect(page.getByTestId('set-hidden')).toContainText(`Skrývá sada Studie (${before + 1})`);
  await pickSet(page, 'Projekt');
  await expect(page.getByTestId('set-hidden')).toHaveCount(0);
  await pickSet(page, 'Studie');
  await page.getByTestId('set-hidden').locator('summary').click();
  await page.getByTestId('set-hidden').getByRole('button', { name: 'Odkrýt', exact: true }).first().click();
  await expect(page.getByTestId('set-hidden')).toContainText(`(${before})`);
  await page.getByTestId('set-open').click();
  await page.getByTestId('set-unhide-set').click();
  await expect(page.getByTestId('set-hidden')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('set-hidden')).toContainText(`(${before})`);
});

test(`${R} 1: vybraný prvek se skryje rovnou v sadě`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skryt-v-sade');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  const before = Object.values((await model(page)).setHidden ?? {}).flat().length;
  await page.keyboard.press('Control+a');
  await page.getByTestId('set-hide').first().click();
  expect(Object.values((await model(page)).setHidden ?? {}).flat().length).toBeGreaterThan(before);
});
