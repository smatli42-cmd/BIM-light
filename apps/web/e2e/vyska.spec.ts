import { readFileSync } from 'node:fs';
import { expect, test } from './base.ts';
import { clickAt, model, open, room, run, wall } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('plan-steny / Z3: výška stěny, podlaží a export IFC v aplikaci', () => {
  test('plan-steny / Z3: změna výšky 1.NP v záložce Podlaží změní výšku vybrané stěny', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await clickAt(page, 2000, 150);
    await expect(page.getByTestId('h-result')).toContainText('Výška 3000 mm');
    await openSection(page, 'contents');
    await page.getByTestId('storeys-settings').click();
    await page.getByTestId('storey-height-0').fill('3100');
    await page.getByTestId('storey-height-0').press('Enter');
    await expect(page.getByTestId('h-result')).toContainText('Výška 3100 mm');
  });

  test('STAV-podlazi (připomínka 2026-12-19): výška 1.NP napsaná bez Enteru se zapíše kliknutím na Hotovo', async ({
    page,
  }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await openSection(page, 'contents');
    await page.getByTestId('storeys-settings').click();
    await page.getByTestId('storey-insert-above').click();
    await page.getByTestId('storey-height-0').fill('3300');
    await page.getByTestId('storey-settings-done').click();
    const m = await model(page);
    const byName = Object.fromEntries(Object.values(m.storeys).map((s) => [s.name, s]));
    expect(byName['1.NP']!.height).toBe(3300);
    expect(byName['2.NP']!.elevation).toBe(3300);
    await clickAt(page, 2000, 150);
    await expect(page.getByTestId('h-result')).toContainText('Výška 3300 mm');
  });

  test('plan-steny / Z3: vršek přes dvě podlaží a odsazení v panelu Vlastnosti', async ({ page }) => {
    await openSection(page, 'contents');
    await page.getByTestId('storeys-settings').click();
    await page.getByTestId('storey-insert-above').click();
    await expect(page.getByTestId('storey-name-1')).toHaveValue('2.NP');
    // Vložení nechá otevřené 1.NP (pracuje se dál v něm).
    await expect(page.getByTestId('storey-open')).toBeEnabled();
    await page.getByTestId('storey-settings-done').click();
    const id = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await clickAt(page, 2000, 150);
    // Seznam s názvy podlaží (připomínka uživatele 2026-11-29), ne „Podlaží + N“.
    const labels = await page.getByTestId('h-top-kind').locator('option').allTextContents();
    expect(labels).toEqual(['Nepřipojeno (pevná výška)', '2.NP', 'Nad 2.NP (horní úroveň)']);
    await page.getByTestId('h-top-kind').selectOption({ label: 'Nad 2.NP (horní úroveň)' });
    await page.getByTestId('h-top-offset').fill('-250');
    await page.getByTestId('h-top-offset').press('Enter');
    await expect(page.getByTestId('h-result')).toContainText('Výška 5750 mm');
    const m = await model(page);
    expect(m.elements[id]!.height.top).toEqual({ kind: 'storey', storeys: 2, offset: -250 });
  });

  test('plan-steny / Z3: smazání podlaží se stěnou se odmítne s počtem prvků', async ({ page }) => {
    await room(page);
    await openSection(page, 'contents');
    await page.getByTestId('storeys-settings').click();
    await page.getByTestId('storey-insert-above').click();
    await page.getByTestId('storey-row-0').click();
    await page.getByTestId('storey-delete').click();
    await expect(page.getByText(/4 prvků/)).toBeVisible();
    expect(Object.keys((await model(page)).storeys)).toHaveLength(2);
  });

  test('plan-steny / Z3: Exportovat IFC stáhne soubor se stěnami a skladbou', async ({ page }) => {
    await room(page);
    await run(page, 'storey.update', {
      storeyId: Object.keys((await model(page)).storeys)[0],
      name: 'Přízemí',
    });
    await page.getByTestId('project-menu').click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-ifc').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.ifc$/);
    const text = readFileSync((await download.path())!, 'utf8');
    expect(text).toMatch(/^ISO-10303-21;/);
    expect(text.match(/=IFCWALL\(/g)).toHaveLength(4);
    expect(text).toContain('IFCMATERIALLAYERSETUSAGE');
    expect(text).toContain("'P\\X2\\0159\\X0\\\\X2\\00ED\\X0\\zem\\X2\\00ED\\X0\\'");
  });
});
