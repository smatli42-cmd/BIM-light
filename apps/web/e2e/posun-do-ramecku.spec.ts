// Prohlížečový test: kresba mimo rámeček výkresu (docs/STAV-obsah.md, zkouška novinek 2027-01-02). Opravdové klikání.
import { expect, test, type Page } from './base.ts';
import { openSection, panelBeside } from './panel-helpers.ts';

const T = 'zkouška novinek 2027-01-02 / posun do rámečku';

async function open(page: Page, query: string, width = 1366) {
  await page.setViewportSize({ width, height: 768 });
  await panelBeside(page);
  await page.goto(`./?${query}ukazka=posun-do-ramecku`);
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
}

/** Otevře výkres a vybere na něm kresbu v bodě papíru (mm). */
async function pick(page: Page, number: string, name: string, x: number, y: number) {
  await page.getByTestId(`sheet-row-${number}`).dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText(name);
  const canvas = page.getByTestId('sheet-canvas');
  await expect(canvas).toHaveAttribute('data-view', /"s"/);
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  await page.mouse.click(box.x + v.ox + x * v.s, box.y + v.oy - y * v.s);
}
const row = (page: Page) => page.getByTestId('overflow-row');

test(`${T} 1, 2, 4: R, upozornění, Posunout do rámečku, Zpět; velký řez bez tlačítka`, async ({ page }) => {
  await open(page, 'flags=posun-do-ramecku&');
  await pick(page, '01', 'Řez v rohu', 130, 250);
  await expect(row(page)).toHaveCount(0);
  await page.keyboard.press('r');
  await expect(row(page)).toContainText('Mimo rámeček výkresu zasahuje „Řez A“.');
  await page.getByTestId('overflow-move').click();
  await expect(row(page)).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(row(page)).toHaveCount(1);
  await page.keyboard.press('Control+z');
  await expect(row(page)).toHaveCount(0);

  await pick(page, '03', 'Velký řez', 215, 190);
  await page.keyboard.press('r');
  await expect(row(page)).toContainText('větší než rámeček výkresu');
  await expect(page.getByTestId('overflow-move')).toHaveCount(0);
});

test(`${T}: bez přepínače se okno výkresu nemění`, async ({ page }) => {
  await open(page, '');
  await pick(page, '01', 'Řez v rohu', 130, 250);
  await page.keyboard.press('r');
  await expect(page.getByTestId('sheet-overflow')).toHaveCount(1);
  await expect(row(page)).toHaveCount(0);
});
