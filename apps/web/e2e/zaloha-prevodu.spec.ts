// Soubor z jiného vydání programu ve skutečném prohlížeči (docs/postup-ci-prepinace.md 8). Dialogy nahrazuje soubor ze
// soukromé složky prohlížeče jako v ochrana-prace.spec.ts.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './base.ts';
import { model, open, room } from './helpers.ts';

const T = 'postup-ci-prepinace 8 / záloha před převodem';

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const file = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('Dům.bim', { create: true });
    // Jako Chrome: soubor vybraný v Uložit jako se vyprázdní už při výběru.
    const emptied = async () => {
      const h = await file();
      await (await h.createWritable()).close();
      return h;
    };
    Object.assign(window, { showOpenFilePicker: async () => [await file()], showSaveFilePicker: emptied });
  });
});

const read = (page: Page) =>
  page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    return (await (await dir.getFileHandle('Dům.bim')).getFile()).text();
  });

/** Dům.bim se čtyřmi stěnami přepsaný do formátu o `step` jiného; vrací jeho text. */
async function fileOf(page: Page, step: number) {
  await open(page);
  await room(page);
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('project-title')).toHaveText('Dům');
  await page.evaluate(async (d) => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle('Dům.bim');
    const text = await (await h.getFile()).text();
    const w = await h.createWritable();
    await w.write(text.replace(/"schemaVersion":(\d+)/, (_m, v) => `"schemaVersion":${Number(v) + d}`));
    await w.close();
  }, step);
  return read(page);
}

async function openFile(page: Page) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-open').click();
}

const change = (page: Page) =>
  page.evaluate(() => {
    const id = Object.keys(window.__bim!.model().elements)[0];
    window.__bim!.run('selection.delete', { wallIds: [id] });
  });

test(`${T}: první Uložit stáhne původní soubor a bez dalšího dotazu uloží, druhé už jen uloží`, async ({
  page,
}) => {
  const old = await fileOf(page, -1);
  await openFile(page);
  await expect(page.getByTestId('toast').last()).toContainText('ze starší verze programu');
  await change(page);
  const download = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  const copy = await download;
  expect(copy.suggestedFilename()).toMatch(/^Dům – před převodem \(formát \d+\)\.bim$/);
  expect(readFileSync(await copy.path(), 'utf8')).toBe(old);
  await expect(page.getByTestId('toast').filter({ hasText: 'Stažených souborech' })).toBeVisible();
  await expect(page.getByTestId('project-title')).not.toContainText('*');
  expect(Object.keys((JSON.parse(await read(page)) as { elements: object }).elements)).toHaveLength(3);

  let more = 0;
  page.on('download', () => more++);
  await change(page);
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('project-title')).not.toContainText('*');
  expect(Object.keys((JSON.parse(await read(page)) as { elements: object }).elements)).toHaveLength(2);
  expect(more).toBe(0);
});

test('postup-ci-prepinace 8 / návrat k minulému vydání: novější soubor se neotevře a Uložit ho nepřepíše', async ({
  page,
}) => {
  const newer = await fileOf(page, 5);
  await openFile(page);
  await expect(page.getByTestId('toast').last()).toContainText('z novější verze programu');
  expect(Object.keys((await model(page)).elements)).toHaveLength(4);
  await change(page);
  await page.keyboard.press('Control+s');
  await expect(page.getByTestId('choice-dialog')).toContainText('novější verze programu');
  await expect(page.getByTestId('choice-overwrite')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(await read(page)).toBe(newer);
});

test(`${T}: Uložit jako přes otevřený starší soubor ho zálohuje, i když ho Chrome při výběru vyprázdní`, async ({
  page,
}) => {
  const old = await fileOf(page, -1);
  await openFile(page);
  await expect(page.getByTestId('toast').last()).toContainText('ze starší verze programu');
  await change(page);
  const download = page.waitForEvent('download');
  await page.keyboard.press('Control+Shift+s');
  expect(readFileSync(await (await download).path(), 'utf8')).toBe(old);
  await expect(page.getByTestId('project-title')).not.toContainText('*');
  expect(Object.keys((JSON.parse(await read(page)) as { elements: object }).elements)).toHaveLength(3);
});
