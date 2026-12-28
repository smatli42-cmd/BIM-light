// Podhledy P8 (docs/STAV-podhledy.md, akceptační list): výpis pro rozpočet z panelu do CSV a IFC s podhledem po částech.
import { readFileSync } from 'node:fs';
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

test('navrh-podhledy P8: Otevřít výpis, změna meze otvorů, CSV a export IFC', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=podhledy-zarizeni&flags=podhledy-vypisy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('project-menu').click();
  const [ifc] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-ifc').click()]);
  const text = readFileSync((await ifc.path())!, 'utf8');
  expect(text.match(/=IFCCOVERING\(.*\.MOLDING\./g)?.length).toBeGreaterThan(2);
  expect(text.match(/=IFCLIGHTFIXTURE\(/g)).toHaveLength(9);

  await page.getByTestId('tool-ceiling').click();
  const p = await px(page, 5000, 1500);
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('ceiling-tab-set').click();
  await page.getByTestId('ceiling-open-budget').click();
  await expect(page.getByTestId('schedule-title')).toHaveText('Výpis podhledů pro rozpočet');
  const table = page.getByTestId('schedule-table');
  await expect(table).toContainText('34,56');
  await expect(table).toContainText('16,80');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByTestId('schedule-csv').click()]);
  const rows = readFileSync((await csv.path())!, 'utf8');
  expect(rows).toContain(';Podhled celkem;;34,56;;');
  expect(rows).toContain(';Zařízení celkem;;;;12');
  // Mez 0 odečte i výřezy bodovek, výustky a dvířek.
  await page.getByTestId('schedule-settings-toggle').click();
  await page.getByTestId('schedule-min-opening').fill('0');
  await page.getByTestId('schedule-min-opening').press('Enter');
  await expect(table).not.toContainText('34,56');
});
