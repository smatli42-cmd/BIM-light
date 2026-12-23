// Prohlížečové testy půdorysné značky schodiště (navrh-schodiste-2 část 5.1, U2, E8, E10; etapa K1b): volby
// značky v info boxu vybraného schodiště patří stylu pohledu (položky stair.*, display.setItems, jeden krok Zpět).
// Data vymyšlená (scéna schodiste-u-znacka).
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'navrh-schodiste-2 / 5.1';

const symbol = (page: Page) =>
  page.evaluate(() => {
    const b = window.__bim!;
    const { items } = b.query('display.items', { viewId: b.viewId() }) as {
      items: { key: string; options: Record<string, { value: unknown }> }[];
    };
    const value = (key: string, option: string) => items.find((i) => i.key === key)?.options[option]?.value;
    return {
      breakLine: value('stair.breakLine', 'shape'),
      label: value('stair.label', 'content'),
      walkOverLanding: value('stair.walkLine', 'overLanding'),
    };
  });

test(`${P} značka v info boxu: zlom a popis se mění ve stylu pohledu, Ctrl+Z vrátí`, async ({ page }) => {
  await page.goto('./?ukazka=schodiste-u-znacka');
  await expect(page.getByTestId('appbar')).toContainText('půdorysná značka');
  await clickAt(page, 2650, 1200);
  await expect(page.getByTestId('stair-symbol')).toBeVisible();
  await expect(page.getByTestId('stair-symbol-break')).toHaveValue('zigzag');
  await page.getByTestId('stair-symbol-break').selectOption('double');
  await expect.poll(() => symbol(page)).toMatchObject({ breakLine: 'double', label: 'flights' });
  await page.getByTestId('stair-symbol-landing').check();
  await expect.poll(() => symbol(page)).toMatchObject({ walkOverLanding: true });
  await page.getByTestId('stair-symbol-landing').blur();
  await page.keyboard.press('Control+z');
  await expect.poll(() => symbol(page)).toMatchObject({ breakLine: 'double', walkOverLanding: false });
});
