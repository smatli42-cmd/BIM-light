// Sdílení šablon předmětů PS8 (navrh-p2b-sablony 9, za přepínačem sablony-sdileni): Předmět › Exportovat
// šablonu… stáhne .json, Importovat šablonu… ho v jiném projektu načte a šablonu vybere.
import { expect, test, type Page } from './base.ts';
import { palTool } from './rozhrani-helpers.ts';
import { clickAt } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'navrh-p2b-sablony / PS8';

async function open(page: Page, query: string) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  await openFlag(page, query);
  await palTool(page, 'item');
}

const templates = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().itemTemplates).map((t) => t.name));

test(`${P}: export šablony do .json a import v jiném projektu`, async ({ page, context }) => {
  await open(page, '&flags=sablony-sdileni&ukazka=sablony-sdileni');
  const pick = page.getByTestId('item-new-template');
  await pick.selectOption({ label: 'Konferenční stolek s policí (vlastní)' });
  const download = page.waitForEvent('download');
  await page.getByTestId('item-template-export').click();
  const d = await download;
  expect(d.suggestedFilename()).toBe('Konferenční stolek s policí.json');
  const file = test.info().outputPath('stolek.json');
  await d.saveAs(file);

  const b = await context.newPage();
  await open(b, '&flags=sablony-sdileni');
  const before = await templates(b);
  const chooser = b.waitForEvent('filechooser');
  await b.getByTestId('item-template-import').click();
  await (await chooser).setFiles(file);
  await expect(b.getByTestId('toast').last()).toContainText('Konferenční stolek s policí');
  expect(await templates(b)).toEqual([...before, 'Konferenční stolek s policí']);
  await expect(b.getByTestId('item-new-template')).toHaveValue(/.+/);
  await expect(b.getByTestId('item-template-export')).toBeEnabled();
});

test(`${P}: připomínka 2026-12-19 – vybraný stolek má export a import šablony přímo v panelu Předmět`, async ({
  page,
}) => {
  await open(page, '&flags=sablony-sdileni&ukazka=sablony-sdileni');
  await palTool(page, 'select');
  // Stolek sahá od bodu (zadní hrana, y 1100) k −y: klik do jeho středu ho vybere.
  await clickAt(page, 1300, 800);
  await expect(page.getByTestId('item-info')).toBeVisible();
  await expect(page.getByTestId('item-template-name')).toContainText('Konferenční stolek s policí');
  const download = page.waitForEvent('download');
  await page.getByTestId('item-template-export').click();
  expect((await download).suggestedFilename()).toBe('Konferenční stolek s policí.json');
  await expect(page.getByTestId('item-template-import')).toBeVisible();
});

test(`${P}: bez přepínače tlačítka nejsou`, async ({ page }) => {
  await open(page, '&ukazka=sablony-sdileni');
  await expect(page.getByTestId('item-new')).toBeVisible();
  await expect(page.getByTestId('item-template-import')).toHaveCount(0);
});
