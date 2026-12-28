// Moje atypy nese projekt i šablona (pokyn uživatele 2026-12-28): na druhém počítači (čistý prohlížeč) jsou položky
// po nahrání šablony v Knihovně a jdou vložit; co bylo jen v prohlížeči, doplní do šablony zaškrtávátko.
import { expect, test, type Page } from './base.ts';
import { model, run } from './helpers.ts';

const P = 'pokyn uživatele 2026-12-28 / knihovna v šabloně';

async function prepare(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  page.on('dialog', (d) => void d.accept());
  await page.setViewportSize({ width: 1700, height: 1000 });
}

async function open(page: Page, query: string) {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim);
}

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

async function saveCabinet(page: Page, name: string) {
  const at = await page.evaluate(() => window.__bim!.toPage(300, 2400));
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('atyp-save').click();
  await page.getByTestId('save-lib-name').fill(name);
  await page.getByTestId('save-lib-ok').click();
  await expect(page.getByTestId('toast').last()).toContainText('Uloženo do Moje atypy');
  await page.keyboard.press('Escape');
}

const tile = (page: Page, name: string) =>
  page.locator('[data-testid^="lib-furn-tile-"]').filter({ hasText: name });

async function openLibrary(page: Page) {
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-tab-furniture').click();
}

async function templateFile(page: Page): Promise<string> {
  await menu(page, 'template-save-as');
  const dlg = page.getByTestId('save-template-dialog');
  await dlg.getByTestId('template-name').fill('Kancelář 2027');
  const box = dlg.getByTestId('template-library');
  await expect(box).toBeChecked();
  // Zaškrtávátko stojí vlevo vedle svého textu, ne nad ním.
  const label = dlg.locator('label.template-check').filter({ has: page.getByTestId('template-library') });
  const [mark, text] = [await box.boundingBox(), await label.locator('span').boundingBox()];
  expect(mark!.x + mark!.width).toBeLessThanOrEqual(text!.x);
  expect(mark!.y).toBeLessThan(text!.y + text!.height);
  await dlg.getByTestId('template-save').click();
  await expect(dlg).toBeHidden();
  await menu(page, 'templates');
  const download = page.waitForEvent('download');
  const row = page.getByTestId('template-item').filter({ hasText: 'Kancelář 2027' });
  await row.getByTestId('template-download').click();
  const file = test.info().outputPath('kancelar.bimtpl');
  await (await download).saveAs(file);
  return file;
}

test(`${P}: druhý počítač dostane položku se šablonou a vloží ji`, async ({ page, browser, baseURL }) => {
  await prepare(page);
  await open(page, '?ukazka=moje-atypy');
  await saveCabinet(page, 'Linka Vzor');
  // Projekt založený dřív položku nemá, prohlížeč ano.
  await open(page, '?ukazka=moje-atypy');
  await openLibrary(page);
  await expect(tile(page, 'Linka Vzor')).toContainText('jen v prohlížeči');
  await expect(page.getByTestId('lib-furn-only-here')).toBeVisible();
  await page.keyboard.press('Escape');
  const file = await templateFile(page);
  expect(Object.values((await model(page)).atypLibrary).map((e) => e.name)).toEqual(['Linka Vzor']);

  const context = await browser.newContext(baseURL ? { baseURL } : {});
  const other = await context.newPage();
  await prepare(other);
  await open(other, '');
  await menu(other, 'templates');
  const chooser = other.waitForEvent('filechooser');
  await other.getByTestId('template-upload').click();
  await (await chooser).setFiles(file);
  await expect(other.getByTestId('template-item').filter({ hasText: 'Kancelář 2027' })).toHaveCount(1);
  await other.keyboard.press('Escape');
  await menu(other, 'project-new');
  const dlg = other.getByTestId('new-project-dialog');
  await dlg.getByTestId('new-project-template').filter({ hasText: 'Kancelář 2027' }).click();
  await dlg.getByTestId('new-project-name').fill('Vila Na Stráni');
  await dlg.getByTestId('new-project-create').click();
  await expect(other.getByTestId('project-title')).toHaveText('Vila Na Stráni');
  await openLibrary(other);
  await expect(tile(other, 'Linka Vzor')).toContainText('z projektu');
  const itemId = Object.keys((await model(other)).atypLibrary)[0];
  const storeyId = Object.keys((await model(other)).storeys)[0];
  await run(other, 'atypLibrary.place', { itemId, storeyId, point: { x: 0, y: 0 } });
  expect(Object.keys((await model(other)).cabinets).length).toBeGreaterThan(0);
  await context.close();
});

test(`${P}: tlačítko Přidat do projektu doplní položku a hláška zmizí`, async ({ page }) => {
  await prepare(page);
  await open(page, '?ukazka=moje-atypy');
  await saveCabinet(page, 'Linka Vzor');
  await open(page, '?ukazka=moje-atypy');
  await openLibrary(page);
  await page.getByTestId('lib-furn-to-project').click();
  await expect(page.getByTestId('lib-furn-only-here')).toBeHidden();
  await expect(tile(page, 'Linka Vzor')).toHaveCount(1);
  expect(Object.keys((await model(page)).atypLibrary)).toHaveLength(1);
});
