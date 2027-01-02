// Prohlížečový test filtru výkazu (docs/STAV-vykazy-filtry.md 1, 3, 4): podmínka myší, přepočet součtu, CSV a prázdný výsledek.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './base.ts';
import { openSection } from './panel-helpers.ts';
import { model, run } from './helpers.ts';

const T = 'STAV-vykazy-filtry';

/** Plovoucí Obsah se po otevření pohledu zavírá až za 400 ms (CLOSE_DELAY_MS); teprve potom ho jde znovu otevřít. */
async function openProject(page: Page) {
  await page.waitForTimeout(500);
  const project = page.getByTestId('ct-project');
  if (!(await project.isVisible())) await page.getByTestId('tab-contents').click();
  await project.click();
}

async function start(page: Page) {
  await page.goto('/BIM-light/?ukazka=filtry-vykazu');
  await page.waitForFunction(() => !!window.__bim);
  await openProject(page);
}

test(`${T} 1, 3, 4: nábytek jen v kuchyni – součet, CSV, přejmenovaná místnost`, async ({ page }) => {
  await start(page);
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

test(`${T} Duplikovat 1, 2: pravé tlačítko i ⋯, název hned přepsat; změna filtru kopie originál nezmění`, async ({
  page,
}) => {
  await start(page);
  await openSection(page, 'contents');
  const row = (name: string) => page.getByTestId(`open-schedule-${name}`);
  await row('A Nábytek v kuchyni').click({ button: 'right' });
  await page.getByTestId('cl-duplicate').click();
  // Název je označený celý: psaní ho rovnou nahradí.
  await expect(page.getByTestId('cl-rename-input')).toBeFocused();
  await page.keyboard.type('A Nábytek v pracovně');
  await page.getByTestId('cl-rename-input').press('Enter');
  await expect(page.getByTestId('schedule-title')).toHaveText('A Nábytek v pracovně');
  const total = page.getByTestId('schedule-row-total');
  await expect(total).toContainText('4');
  await page.getByTestId('schedule-filtered').click();
  await page.getByTestId('schedule-condition-0-value').selectOption('1.02 Pracovna');
  await expect(total).toContainText('2');
  await openProject(page);
  await row('A Nábytek v kuchyni').click();
  await expect(total).toContainText('4');
  await openProject(page);
  await row('A Nábytek v kuchyni').hover();
  await page
    .locator('.cl-row', { has: row('A Nábytek v kuchyni') })
    .getByTestId('row-more')
    .click();
  await page.getByTestId('cl-duplicate').click();
  await page.getByTestId('cl-rename-input').press('Escape');
  await expect(page.getByTestId('schedule-title')).toHaveText('A Nábytek v kuchyni (2)');
});
