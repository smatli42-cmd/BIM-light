// Prohlížečové testy: okno Nastavení kót (pokyn uživatele 2026-11-30, scéna ?ukazka=nastaveni-kot).
// Změna v okně je příkaz display.setItems (NZ6); Ctrl+Z ji vrátí; okno jde otevřít i z vybrané kóty.
import { expect, test, type Page } from './base.ts';
import { comboMenu, openSection } from './panel-helpers.ts';

interface Item {
  key: string;
  color: string | null;
  options: Record<string, { value: unknown }>;
}
/** Položka kresby ve stylu aktivního půdorysu. */
const item = (page: Page, key: string) =>
  page.evaluate((k) => {
    const viewId = Object.keys(window.__bim!.model().views)[0];
    return (window.__bim!.query('display.items', { viewId }) as { items: Item[] }).items.find(
      (i) => i.key === k,
    )!;
  }, key);
const settings = async (page: Page) => {
  const { options: o } = await item(page, 'dimension.text');
  const marker = (await item(page, 'dimension.marker')).options['shape']!.value;
  return { marker, textHeight: o['size']!.value, textBold: o['bold']!.value };
};
const font = async (page: Page, key: string) => (await item(page, key)).options['font']!.value;

async function open(page: Page) {
  await page.goto('./?ukazka=nastaveni-kot');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().dimensions ?? {}).length > 0);
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-dimensions').click();
  await expect(page.getByTestId('dim-settings-dialog')).toBeVisible();
}

test.describe('STAV-koty-nastaveni: okno Nastavení kót', () => {
  test('STAV-koty-nastaveni 1, 6, 7: zakončení šipka, číslo 3,5 mm tučně; Výchozí (ČSN) vrátí čárku', async ({
    page,
  }) => {
    await open(page);
    expect((await settings(page)).marker).toBe('tick');
    await page.getByTestId('dim-marker').selectOption('arrow');
    await page.getByTestId('dim-textHeight').fill('3,5');
    await page.getByTestId('dim-textHeight').press('Enter');
    await page.getByTestId('dim-textBold').check();
    expect(await settings(page)).toMatchObject({ marker: 'arrow', textHeight: 3.5, textBold: true });
    await page.getByTestId('dim-settings-reset').click();
    expect(await settings(page)).toMatchObject({ marker: 'tick', textHeight: 2.5, textBold: false });
  });

  test('STAV-koty-nastaveni: okno jde otevřít z panelu Vrstvy', async ({ page }) => {
    await page.goto('./?ukazka=nastaveni-kot');
    await page.waitForFunction(() => Object.keys(window.__bim?.model().dimensions ?? {}).length > 0);
    await openSection(page, 'layers');
    await comboMenu(page, 'layers-dim-settings');
    await expect(page.getByTestId('dim-settings-dialog')).toBeVisible();
    await page.getByTestId('dim-settings-done').click();
    await expect(page.getByTestId('dim-settings-dialog')).toHaveCount(0);
  });

  test('STAV-koty-nastaveni 17, 18: písmo výkresu ze seznamu s náhledem, písmo čísla napsané jménem', async ({
    page,
  }) => {
    await open(page);
    await page.getByTestId('style-drawingFont').click();
    await page
      .getByTestId('style-drawingFont-list')
      .getByRole('button', { name: /Arial Narrow/ })
      .click();
    await page.getByTestId('dim-fontFamily').click();
    await page.getByTestId('dim-fontFamily').fill('Calibri');
    await page.getByTestId('dim-fontFamily').press('Enter');
    expect(await font(page, 'text.drawing')).toBe('Arial Narrow');
    expect(await font(page, 'dimension.text')).toBe('Calibri');
    await page.getByTestId('dim-fontFamily').click();
    await page.getByTestId('dim-fontFamily-default').click();
    expect(await font(page, 'dimension.text')).toBe(''); // prázdné = písmo výkresu
  });

  test('STAV-interier 4 (připomínka uživatele 2026-12-17): volba barvy kót je vidět hned a je dost velká', async ({
    page,
  }) => {
    await open(page);
    const pick = page.getByTestId('dim-color');
    await expect(pick).toBeVisible();
    const box = await pick.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(36);
    const before = (await item(page, 'dimension.line')).color;
    await pick.fill('#0055ff');
    const color = async () => (await item(page, 'dimension.line')).color;
    expect(await color()).toBe('#0055ff');
    await page.getByTestId('dim-color-style').click();
    expect(await color()).toBe(before);
  });
});
