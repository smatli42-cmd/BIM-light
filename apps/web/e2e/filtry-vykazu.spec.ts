// Prohlížečový test filtru výkazu (docs/STAV-vykazy-filtry.md 1, 3, 4): podmínka myší, přepočet součtu, CSV a prázdný výsledek.
import { readFileSync } from 'node:fs';
import { expect, test } from './base.ts';
import { openSection } from './panel-helpers.ts';
import { model, run } from './helpers.ts';

const T = 'STAV-vykazy-filtry';

test(`${T} 1, 3, 4: nábytek jen v kuchyni – součet, CSV, přejmenovaná místnost`, async ({ page }) => {
  await page.goto('/BIM-light/?ukazka=filtry-vykazu');
  await page.waitForFunction(() => !!window.__bim);
  const project = page.getByTestId('ct-project');
  if (!(await project.isVisible())) await page.getByTestId('tab-contents').click();
  await project.click();
  await openSection(page, 'contents');
  await page.getByTestId('open-schedule-B Nábytek').click();
  const total = page.getByTestId('schedule-row-total');
  await expect(total).toContainText('6');
  await expect(page.getByTestId('schedule-filtered')).toHaveCount(0);
  await page.getByTestId('schedule-settings-toggle').click();
  await page.getByTestId('schedule-condition-add').selectOption({ label: 'Místnost' });
  await page.getByTestId('schedule-condition-0-value').selectOption('1.01 Kuchyň');
  await expect(total).toContainText('4');
  await expect(page.getByTestId('schedule-table')).not.toContainText('Pracovna');
  await page.getByTestId('schedule-condition-add').selectOption({ label: 'Výška' });
  await page.getByTestId('schedule-condition-1-value').fill('1000');
  await page.getByTestId('schedule-condition-1-value').press('Enter');
  await expect(total).toContainText('1');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('schedule-csv').click(),
  ]);
  const csv = readFileSync((await download.path())!, 'utf8');
  expect(csv).toContain('Vysoká skříň');
  expect(csv).not.toContain('Knihovna');
  expect(csv).toContain('Filtr: Místnost je 1.01 Kuchyň a Výška je větší než 1000 mm');
  const room = Object.values((await model(page)).rooms).find((r) => r.number === '1.01')!;
  await run(page, 'room.update', { roomId: room.id, name: 'Jídelna' });
  await expect(page.getByTestId('schedule-no-match')).toContainText('Filtru nic nevyhovuje');
  await expect(page.getByTestId('schedule-condition-0-value')).toContainText('1.01 Kuchyň (v projektu není)');
  await page.getByTestId('schedule-condition-0-off').click();
  await expect(total).toContainText('2');
});
