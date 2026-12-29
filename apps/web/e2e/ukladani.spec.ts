// Prohlížečové testy: ukládání projektu (rozhodnutí 17, sekce 17a). Souborové API prohlížeče se v testu
// vypne (náhradní cesta: stažení a výběr souboru), protože systémový dialog Uložit jako nejde ovládat.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test, type Page } from './base.ts';
import { model, open, room } from './helpers.ts';

const T = 'rozhodnutí 17 / ukládání projektu';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  page.on('dialog', (d) => void d.accept());
});

const title = (page: Page) => page.getByTestId('project-title');
const elementCount = async (page: Page) => Object.keys((await model(page)).elements).length;

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

/** Počká na průběžné uložení do prohlížeče (propiska názvu projektu). */
const stored = (page: Page) => expect(title(page)).toHaveAttribute('title', /v prohlížeči uloženo/);

/** Uložit jako (stažení); soubor dostane navržené jméno jako skutečné stažení, ne dočasné jméno Playwrightu. */
async function saveAs(page: Page, name?: string): Promise<string> {
  const download = page.waitForEvent('download');
  await menu(page, 'project-save-as');
  const d = await download;
  const target = test.info().outputPath(name ?? d.suggestedFilename());
  await d.saveAs(target);
  return target;
}

test(`${T}: uložit → nový → otevřít dá stejný model, Zpět začíná čistě`, async ({ page }) => {
  await open(page);
  await room(page);
  await expect(title(page)).toContainText('*');
  const before = await model(page);
  const file = await saveAs(page);
  await expect(title(page)).not.toContainText('*');
  await expect(page.getByTestId('toast').last()).toContainText(/Staženo: .*\.bim$/);
  await menu(page, 'project-new');
  await page.getByTestId('new-project-create').click();
  await expect(title(page)).toHaveText('Nový projekt');
  expect(await elementCount(page)).toBe(0);
  const chooser = page.waitForEvent('filechooser');
  await menu(page, 'project-open');
  await (await chooser).setFiles(file);
  await expect.poll(() => elementCount(page)).toBe(4);
  expect(await model(page)).toEqual(before);
  await expect(page.getByTestId('undo')).toBeDisabled();
  await expect(title(page)).not.toContainText('*');
});

test(`${T}: soubor ze starší verze formátu (vydání 1) se otevře a převede (nález 70-2)`, async ({ page }) => {
  const old = gunzipSync(
    readFileSync(new URL('../../../tools/vzory/vydani-1/projekt-calouneni.bim.gz', import.meta.url)),
  );
  const saved = JSON.parse(old.toString('utf8')) as { schemaVersion: number; elements: object };
  await open(page);
  const chooser = page.waitForEvent('filechooser');
  await menu(page, 'project-open');
  await (await chooser).setFiles({ name: 'starsi.bim', mimeType: 'application/json', buffer: old });
  await expect.poll(() => elementCount(page)).toBe(Object.keys(saved.elements).length);
  expect((await model(page)).schemaVersion).toBeGreaterThan(saved.schemaVersion);
  await expect(page.getByTestId('guard-error')).toHaveCount(0);
});

test('revize 02-3: kopie souboru s jiným názvem se otevře jako samostatný projekt s hláškou', async ({
  page,
}) => {
  await open(page);
  await room(page);
  const id = (await model(page)).project.id;
  const copy = await saveAs(page, 'Kopie domu.bim');
  const chooser = page.waitForEvent('filechooser');
  await menu(page, 'project-open');
  await (await chooser).setFiles(copy);
  await expect(page.getByTestId('toast').last()).toContainText(
    /Kopie domu\.bim je kopie projektu ze souboru/,
  );
  expect((await model(page)).project.id).not.toBe(id);
  expect(await elementCount(page)).toBe(4);
});

test(`${T}: Ctrl+S uloží (stažení) a hvězdička zmizí`, async ({ page }) => {
  await open(page);
  await room(page);
  const download = page.waitForEvent('download');
  await page.keyboard.press('Control+s');
  expect((await download).suggestedFilename()).toMatch(/\.bim$/);
  await expect(title(page)).not.toContainText('*');
});

test(`${T}: obnova po znovunačtení stránky nabídne neuloženou práci`, async ({ page }) => {
  await open(page);
  await room(page);
  await stored(page);
  const before = await model(page);
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  expect(await elementCount(page)).toBe(0);
  await page.getByTestId('recovery-open').click();
  await expect.poll(() => elementCount(page)).toBe(4);
  expect(await model(page)).toEqual(before);
  await expect(title(page)).toContainText('*');
  await expect(page.getByTestId('recovery-banner')).toHaveCount(0);
});

test('STAV-ukladani 40: když prohlížeči dojde místo, lišta zůstane, dokud se práce neuloží', async ({
  page,
}) => {
  const full = (on: boolean) =>
    page.evaluate((yes) => {
      navigator.storage.estimate = async () => ({ usage: yes ? 99 : 0, quota: yes ? 100 : 1e10 });
    }, on);
  const bar = page.getByTestId('storage-banner');
  await open(page);
  await full(true);
  await room(page);
  await expect(bar).toContainText('Práce se teď průběžně neukládá (v prohlížeči dochází místo)');
  // Hláška po čtyřech vteřinách zmizí, lišta ne.
  await expect(page.getByTestId('toast')).toHaveCount(0, { timeout: 10_000 });
  await expect(bar).toBeVisible();
  await page.getByTestId('storage-backups').click();
  await expect(page.getByTestId('backups-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: test.info().outputPath('lista-mista.png') });
  const download = page.waitForEvent('download');
  await page.getByTestId('storage-save').click();
  await download;
  await expect(bar).toHaveCount(0);
  // Místo se uvolnilo: další změna se zase ukládá.
  await full(false);
  await page.evaluate(() =>
    window.__bim!.run('storey.create', { name: 'Půda', elevation: 9000, height: 3000 }),
  );
  await stored(page);
  await expect(bar).toHaveCount(0);
});

test(`${T}: ukázka nepřepíše rozdělaný projekt (samostatný projekt)`, async ({ page }) => {
  await open(page);
  await room(page);
  await stored(page);
  const before = await model(page);
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => !!window.__bim);
  await expect(title(page)).toContainText('Ukázka');
  await page.getByTestId('recovery-open').click();
  await expect.poll(async () => (await model(page)).project.id).toBe(before.project.id);
  expect(await model(page)).toEqual(before);
  await expect(page).not.toHaveURL(/ukazka/);
});

test(`${T}: neplatný soubor = srozumitelná hláška, rozdělaný model zůstane`, async ({ page }) => {
  await open(page);
  await room(page);
  const chooser = page.waitForEvent('filechooser');
  await menu(page, 'project-open');
  await (
    await chooser
  ).setFiles({ name: 'rozbity.bim', mimeType: 'application/json', buffer: Buffer.from('nesmysl') });
  await expect(page.getByTestId('toast').last()).toContainText('rozbity.bim: Soubor není projekt BIM-light');
  expect(await elementCount(page)).toBe(4);
});

test(`${T}: verze v prohlížeči – návrat k předchozí verzi`, async ({ page }) => {
  await open(page);
  await room(page);
  await stored(page);
  const first = await model(page);
  await page.evaluate(() =>
    window.__bim!.run('wall.offset', {
      wallId: Object.keys(window.__bim!.model().elements)[0],
      distance: 500,
    }),
  );
  await menu(page, 'project-backups');
  await page.getByTestId('backups-auto').click();
  await expect(page.getByTestId('backup-item')).toHaveCount(2);
  await page.getByTestId('backup-restore').click();
  await expect
    .poll(async () => JSON.stringify((await model(page)).elements))
    .toBe(JSON.stringify(first.elements));
  await expect(page.getByTestId('undo')).toBeDisabled();
});
