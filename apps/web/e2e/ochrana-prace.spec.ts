// Prohlížečové testy ochrany práce (revize 2026-12-24, body 1–3): soubor změněný jinde, projekt ve dvou kartách
// a otevření souboru po pádu. Systémové dialogy nahrazují skutečné soubory ze soukromé složky prohlížeče
// (OPFS), takže odkaz na soubor, čtení i zápis jsou stejné jako v Chrome.
import { expect, test, type Page } from './base.ts';
import { model, open, room } from './helpers.ts';

const FILE = 'Dům.bim';

/** Dialog Otevřít vrátí Dům.bim, Uložit jako soubor s navrženým názvem. */
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const dir = () => navigator.storage.getDirectory();
    Object.assign(window, {
      showOpenFilePicker: async () => [await (await dir()).getFileHandle('Dům.bim')],
      showSaveFilePicker: async (o: { suggestedName: string }) =>
        (await dir()).getFileHandle(o.suggestedName.includes('kopie') ? o.suggestedName : 'Dům.bim', {
          create: true,
        }),
    });
  });
});

const title = (page: Page) => page.getByTestId('project-title');
const walls = async (page: Page) => Object.keys((await model(page)).elements).length;
const stored = (page: Page) => expect(title(page)).toHaveAttribute('title', /v prohlížeči uloženo/);

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

const read = (page: Page, name: string) =>
  page.evaluate(async (n) => {
    const dir = await navigator.storage.getDirectory();
    return (await (await dir.getFileHandle(n)).getFile()).text();
  }, name);

const wallsIn = async (page: Page, name: string) =>
  Object.keys((JSON.parse(await read(page, name)) as { elements: object }).elements).length;

/** „Jiný počítač“: do souboru zapíše týž projekt s jiným názvem. */
const foreignWrite = (page: Page) =>
  page.evaluate(async (n) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle(n);
    const p = JSON.parse(await (await h.getFile()).text()) as { project: { name: string } };
    p.project.name = 'Změna kolegy';
    const w = await h.createWritable();
    await w.write(JSON.stringify(p));
    await w.close();
  }, FILE);

/** Projekt se čtyřmi stěnami uložený do souboru Dům.bim. */
async function savedProject(page: Page) {
  await open(page);
  await room(page);
  await page.keyboard.press('Control+s');
  await expect(title(page)).toHaveText('Dům');
}

/** Smaže jednu stěnu (neuložená změna: zůstanou tři). */
async function change(page: Page) {
  await page.evaluate(() => {
    const id = Object.keys(window.__bim!.model().elements)[0];
    window.__bim!.run('selection.delete', { wallIds: [id] });
  });
  expect(await walls(page)).toBe(3);
}

test('RD-25: Ctrl+S cizí změnu souboru nepřepíše – Enter uloží kopii, Přepsat až na výslovnou volbu', async ({
  page,
}) => {
  await savedProject(page);
  await change(page);
  await foreignWrite(page);
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('choice-dialog')).toContainText('Soubor mezitím změnil někdo jiný');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('choice-dialog')).toHaveCount(0);
  await expect(title(page)).toContainText('*');
  expect(await read(page, FILE)).toContain('Změna kolegy');
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('choice-copy')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Dům – kopie');
  expect(await read(page, FILE)).toContain('Změna kolegy');
  expect(await wallsIn(page, 'Dům – kopie.bim')).toBe(3);
});

test('RD-25: volba Přepsat soubor zapíše svůj stav a další Ctrl+S se už neptá', async ({ page }) => {
  await savedProject(page);
  await change(page);
  await foreignWrite(page);
  await page.keyboard.press('Control+s');
  await page.getByTestId('choice-overwrite').click();
  await expect(title(page)).toHaveText('Dům');
  expect(await wallsIn(page, FILE)).toBe(3);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+s');
  await expect(title(page)).toHaveText('Dům');
  expect(await wallsIn(page, FILE)).toBe(4);
});

test('RD-26: druhá karta pracuje v kopii a práci první karty nepřepíše', async ({ page, context }) => {
  await savedProject(page);
  await change(page);
  await stored(page);
  const id = (await model(page)).project.id;
  const second = await context.newPage();
  await open(second);
  await expect(second.getByTestId('recovery-banner')).toHaveCount(0);
  await second.getByTestId('project-menu').click();
  await second.getByTestId('recent-item').first().click();
  await expect(second.getByTestId('copy-banner')).toContainText('Dům je otevřený v jiné kartě');
  await expect(title(second)).toHaveText('Dům – kopie');
  expect((await model(second)).project.id).not.toBe(id);
  await second.evaluate(() => {
    const ids = Object.keys(window.__bim!.model().elements);
    window.__bim!.run('selection.delete', { wallIds: ids });
  });
  await stored(second);
  await second.keyboard.press('Control+s');
  await expect(second.getByTestId('copy-banner')).toHaveCount(0);
  expect(await wallsIn(second, 'Dům – kopie.bim')).toBe(0);
  expect(await wallsIn(second, FILE)).toBe(4);
  // Otevřít soubor, který má první karta: zase jen kopie.
  await menu(second, 'project-open');
  await expect(second.getByTestId('copy-banner')).toHaveCount(1);
  await second.close({ runBeforeUnload: false });
  // První karta po pádu dostane svou práci zpět.
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('recovery-open').click();
  await expect.poll(() => walls(page)).toBe(3);
  expect((await model(page)).project.id).toBe(id);
  await expect(page.getByTestId('copy-banner')).toHaveCount(0);
});

for (const pick of ['work', 'file'] as const)
  test(`RD-27: po pádu se Otevřít zeptá na neuloženou práci (${pick === 'work' ? 'práce' : 'soubor'})`, async ({
    page,
  }) => {
    await savedProject(page);
    await change(page);
    await expect
      .poll(() => page.evaluate(async () => (await indexedDB.databases()).length))
      .toBeGreaterThan(0);
    // Průběžné uložení proběhne nejpozději při skrytí karty; pád = nové načtení stránky.
    await page.waitForTimeout(1500);
    page.on('dialog', (d) => void d.accept());
    await page.reload();
    await page.waitForFunction(() => !!window.__bim);
    await expect(page.getByTestId('recovery-banner')).toBeVisible();
    await menu(page, 'project-open');
    await expect(page.getByTestId('choice-dialog')).toContainText('neuložená práce');
    await expect(page.getByTestId('choice-work')).toBeFocused();
    await page.keyboard.press('Escape');
    expect(await walls(page)).toBe(0);
    await menu(page, 'project-open');
    await page.getByTestId(`choice-${pick}`).click();
    await expect.poll(() => walls(page)).toBe(pick === 'work' ? 3 : 4);
    await expect(title(page)).toHaveText(pick === 'work' ? 'Dům *' : 'Dům');
    if (pick === 'work') return;
    await menu(page, 'project-versions');
    await expect(page.getByTestId('versions-dialog')).toContainText('neuložená práce před otevřením');
  });
