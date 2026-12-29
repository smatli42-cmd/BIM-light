// Prohlížečové testy (hlášení uživatele 2026-12-10): okno Editor typů si pamatuje, kde se zavřelo –
// po přepnutí do výkresu a zpět je rovnou na stejné záložce, typu a posunu seznamu (Revit / Archicad).
import { expect, test, type Page } from './base.ts';
import { openTypeEditor } from './panel-helpers.ts';

const roofCount = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().roofTypes).length);

/** Záložka Střechy a kopie výchozího typu (vybraná); vrací jméno výchozího typu. */
async function duplicateRoof(page: Page) {
  await openTypeEditor(page);
  await page.getByTestId('type-kind-roofs').click();
  const name = await page.getByTestId('type-name').inputValue();
  await page.getByTestId('window-type-duplicate').click();
  await expect(page.getByTestId('type-name')).toHaveValue(`${name} – kopie`);
  return name;
}
/** Přepnutí do výkresu: klik mimo okno editoru. */
async function toDrawing(page: Page) {
  await page.mouse.click(8, 500);
  await expect(page.getByTestId('type-editor-dialog')).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strechy-typy-rez');
  await page.waitForFunction(() => !!window.__bim);
});

test('hlášení 2026-12-10: po návratu z výkresu je editor typů na stejné záložce a typu', async ({ page }) => {
  const name = await duplicateRoof(page);
  await toDrawing(page);
  await openTypeEditor(page);
  await expect(page.getByTestId('type-kind-roofs')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('type-name')).toHaveValue(`${name} – kopie`);
});

test('hlášení 2026-12-10: zmizí-li typ (Zpět), otevře se jeho záložka', async ({ page }) => {
  const before = await roofCount(page);
  const name = await duplicateRoof(page);
  await toDrawing(page);
  await page.keyboard.press('Control+z');
  await expect.poll(() => roofCount(page)).toBe(before);
  await openTypeEditor(page);
  await expect(page.getByTestId('type-kind-roofs')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('type-name')).toHaveValue(name);
});

test('hlášení 2026-12-10: editor typů si pamatuje posun vlastností', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 520 });
  await openTypeEditor(page);
  await page.getByTestId('type-kind-roofs').click();
  const list = page.getByTestId('type-editor-dialog').locator('.ts-sections');
  await list.evaluate((el) => (el.scrollTop = 200));
  const top = await list.evaluate((el) => el.scrollTop);
  expect(top).toBeGreaterThan(0);
  await toDrawing(page);
  await openTypeEditor(page);
  await expect(page.getByTestId('type-kind-roofs')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(top);
});

test('hlášení 2026-12-10: posun se zapamatuje, i když se okno zavře hned po posunutí', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 520 });
  await openTypeEditor(page);
  await page.getByTestId('type-kind-roofs').click();
  const list = page.getByTestId('type-editor-dialog').locator('.ts-sections');
  // Zavření ve stejném kroku: událost posunu přijde až s dalším snímkem, to už okno není.
  const top = await list.evaluate((el) => {
    el.scrollTop = 200;
    const was = el.scrollTop;
    el.closest('.dialog-back')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    return was;
  });
  expect(top).toBeGreaterThan(0);
  await expect(page.getByTestId('type-editor-dialog')).toBeHidden();
  await openTypeEditor(page);
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(top);
});
