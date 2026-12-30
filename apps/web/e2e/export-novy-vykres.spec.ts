// Prohlížečový test: projekt bez výkresu v okně exportu (akceptace po kontrolách 2026-12-30, A1) a kopie výkresu
// s přesunem kresby v Obsahu (A2). Údaje jsou vymyšlené.
import { expect, test, type Page } from './base.ts';
import { open, room } from './helpers.ts';

const sheets = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().sheets).map((s) => s.drawings.length));

test('návrhy 12-30 / A1, A2: Založit výkres v okně exportu a PDF; Duplikovat výkres v Obsahu', async ({
  page,
}) => {
  await open(page);
  await room(page);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('export-pdf').click();
  await expect(page.getByTestId('pdf-new-sheet')).toHaveText('Založit výkres s tímto půdorysem');
  await page.getByTestId('pdf-new-sheet').click();
  await expect(page.getByTestId('pdf-new-sheet')).toHaveCount(0);
  await expect(page.getByTestId('pdf-all')).toBeChecked();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pdf-run').click()]);
  expect(file.suggestedFilename()).toContain('.pdf');
  await page.getByTestId('pdf-close').click();

  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('content-sheets').getByTestId('row-more').last().click();
  await page.getByTestId('sheet-duplicate').click();
  await expect.poll(() => sheets(page)).toEqual([1, 1]);
  await expect(page.getByTestId('sheet-label')).toContainText('(kopie)');
});
