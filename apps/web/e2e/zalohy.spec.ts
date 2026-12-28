// Ikona Uložit a zálohy ve složce (docs/STAV-ukladani.md 26–35, ?flags=zalohy). Okna systému nahrazují soubor
// a složka ze soukromého úložiště prohlížeče (OPFS): odkazy, čtení, zápis i mazání jsou stejné jako na disku.
import { expect, test, type Page } from './base.ts';
import { model, room } from './helpers.ts';

const T = 'STAV-ukladani 26 / zálohy';

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const dir = () => navigator.storage.getDirectory();
    const w = window as unknown as { denied?: boolean; asked: number };
    w.asked = 0;
    // Povolení složky: „denied“ = prohlížeč ho nemá a uživatel ho odmítne.
    const of = (p: FileSystemHandle & { queryPermission: unknown; requestPermission: unknown }) => {
      p.queryPermission = async () => (w.denied ? 'prompt' : 'granted');
      p.requestPermission = async () => (w.asked++, w.denied ? 'denied' : 'granted');
    };
    of(FileSystemDirectoryHandle.prototype as never);
    Object.assign(window, {
      showOpenFilePicker: async () => [await (await dir()).getFileHandle('Dům.bim')],
      showSaveFilePicker: async () => (await dir()).getFileHandle('Dům.bim', { create: true }),
      showDirectoryPicker: async () => (await dir()).getDirectoryHandle('Zálohy BIM-light', { create: true }),
    });
  });
});

async function start(page: Page, flags = '?flags=zalohy') {
  await page.goto(`./${flags}`);
  await page.waitForFunction(() => !!window.__bim);
}

const walls = async (page: Page) => Object.keys((await model(page)).elements).length;
const dot = (page: Page) => page.getByTestId('save-dot');

/** Uloží ikonou a počká na dokončení i beze změny, kdy tečka není: posune se čas projektu v prohlížeči. */
async function save(page: Page) {
  const before = await savedAt(page);
  await page.getByTestId('save').click();
  await expect.poll(() => savedAt(page)).not.toBe(before);
  await expect(page.getByTestId('toast').last()).toContainText(/Uloženo|Projekt je|Soubor byl/);
  await expect(dot(page)).toHaveCount(0);
}

const savedAt = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('bim-light-projekty');
        open.onerror = () => reject(open.error ?? new Error('databáze'));
        open.onsuccess = () => {
          const all = open.result.transaction('projekty').objectStore('projekty').getAll();
          all.onsuccess = () => {
            open.result.close();
            const list = all.result as { updatedAt: string; dirty: boolean }[];
            resolve(list.flatMap((m) => (m.dirty ? [] : [m.updatedAt])).join());
          };
        };
      }),
  );

const change = (page: Page) =>
  page.evaluate(() => {
    const id = Object.keys(window.__bim!.model().elements)[0];
    window.__bim!.run('selection.delete', { wallIds: [id] });
  });

/** Počet stěn v souboru projektu a v zálohách ve složce. */
const onDisk = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const count = async (h: FileSystemFileHandle) =>
      Object.keys((JSON.parse(await (await h.getFile()).text()) as { elements: object }).elements).length;
    const backups: Record<string, number> = {};
    const all = await root.getDirectoryHandle('Zálohy BIM-light').catch(() => undefined);
    const own = await all?.getDirectoryHandle('Dům – zálohy').catch(() => undefined);
    const files = own as unknown as { values(): AsyncIterable<FileSystemFileHandle> } | undefined;
    if (files)
      for await (const h of files.values()) if (h.name.endsWith('.bim')) backups[h.name] = await count(h);
    return { file: await count(await root.getFileHandle('Dům.bim')), backups };
  });

async function menu(page: Page, item: string) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId(item).click();
}

for (const width of [1117, 1366])
  test(`${T}: ikona uloží, složka se nabídne jednou, obnovení jde vrátit (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await start(page);
    await expect(dot(page)).toHaveCount(0);
    await room(page);
    await expect(dot(page)).toBeVisible();
    // Celá horní lišta se vejde i s ikonou.
    const right = await page.getByTestId('settings-open').evaluate((e) => e.getBoundingClientRect().right);
    expect(right).toBeLessThanOrEqual(width);
    await save(page);
    await expect(page.getByTestId('project-title')).toHaveText('Dům');
    await expect(page.getByTestId('backup-offer')).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: test.info().outputPath(`nabidka-${width}.png`) });
    // Otevřená nabídka Soubor je nad nabídkou složky.
    await page.getByTestId('project-menu').click();
    await page.getByTestId('project-save-as').click({ trial: true, timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.getByTestId('backup-offer-pick').click();
    await expect(page.getByTestId('backup-offer')).toHaveCount(0);

    await change(page);
    await save(page);
    await save(page);
    expect(await onDisk(page)).toEqual({ file: 3, backups: { 'Dům.0001.bim': 4 } });
    await expect(page.getByTestId('backup-offer')).toHaveCount(0);

    // Odkaz na složku přežije obnovení stránky.
    const id = (await model(page)).project.id;
    await page.reload();
    await page.waitForFunction(() => !!window.__bim);
    await page.getByTestId('project-menu').click();
    await page.getByTestId('recent-item').first().click();
    await expect.poll(() => walls(page)).toBe(3);

    await menu(page, 'project-backups');
    const disk = page.locator('[data-testid="backup-item"][data-from="disk"]');
    await expect(disk).toHaveCount(1);
    // Totéž není dvakrát: současný stav a jedna záloha z disku, průběžné verze jsou v nich obsažené.
    await expect(page.getByTestId('backup-item')).toHaveCount(2);
    await expect(page.getByTestId('backup-item').first()).toContainText('aktuální');
    await page.screenshot({ path: test.info().outputPath(`zalohy-${width}.png`) });
    await disk.getByTestId('backup-restore').click();
    await expect.poll(() => walls(page)).toBe(4);
    expect((await model(page)).project.id).toBe(id);
    await expect(page.getByTestId('project-title')).toHaveText('Dům *');
    expect((await onDisk(page)).file).toBe(3);
    await save(page);
    expect(await onDisk(page)).toEqual({ file: 4, backups: { 'Dům.0001.bim': 4, 'Dům.0002.bim': 3 } });
  });

test(`${T}: odmítnuté povolení složky uložení nezastaví, ohlásí se jednou a podruhé se neptá`, async ({
  page,
}) => {
  await start(page);
  await room(page);
  await save(page);
  await page.getByTestId('backup-offer-pick').click();
  await expect(page.getByTestId('backup-offer')).toHaveCount(0);
  await page.evaluate(() => ((window as unknown as { denied: boolean }).denied = true));
  const note = page.getByTestId('toast').filter({ hasText: 'záloha se do složky nezapsala' });
  await change(page);
  await save(page);
  await expect(note).toHaveCount(1);
  await expect(note).toHaveCount(0, { timeout: 12_000 });
  await change(page);
  await save(page);
  await expect(note).toHaveCount(0);
  expect(await onDisk(page)).toEqual({ file: 2, backups: {} });
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(1);

  // Nastavení řekne proč a povolení jde vrátit; další Uložit už zálohuje.
  await page.evaluate(() => ((window as unknown as { denied: boolean }).denied = false));
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-backups').click();
  await expect(page.getByTestId('backup-folder')).toHaveText('Zálohy BIM-light');
  const field = await page.getByTestId('backup-count').boundingBox();
  expect(field?.width).toBeLessThan(150);
  await page.getByTestId('backup-count').fill('1');
  await page.getByTestId('backup-count').press('Enter');
  await page.screenshot({ path: test.info().outputPath('nastaveni.png') });
  await page.keyboard.press('Escape');
  for (let i = 0; i < 2; i++) {
    await change(page);
    await save(page);
  }
  expect(await onDisk(page)).toEqual({ file: 0, backups: { 'Dům.0002.bim': 1 } });
});

test(`${T}: Teď ne nabídku odloží i pro další uložení; bez přepínače je vše jako dřív`, async ({ page }) => {
  await start(page);
  await room(page);
  await save(page);
  await page.getByTestId('backup-offer-later').click();
  await change(page);
  await save(page);
  await page.waitForTimeout(300);
  await expect(page.getByTestId('backup-offer')).toHaveCount(0);
  page.on('dialog', (d) => void d.accept());
  await start(page, '');
  await expect(page.getByTestId('save')).toHaveCount(0);
  await page.getByTestId('project-menu').click();
  await expect(page.getByTestId('project-versions')).toBeVisible();
});

test(`${T}: starší formát jde před převodem do složky, nic se nestahuje`, async ({ page }) => {
  let downloads = 0;
  page.on('download', () => downloads++);
  await start(page);
  await room(page);
  await save(page);
  await page.getByTestId('backup-offer-pick').click();
  await page.evaluate(async () => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle('Dům.bim');
    const text = await (await h.getFile()).text();
    const w = await h.createWritable();
    await w.write(text.replace(/"schemaVersion":(\d+)/, (_m, v) => `"schemaVersion":${Number(v) - 1}`));
    await w.close();
  });
  await menu(page, 'project-open');
  await expect(page.getByTestId('toast').last()).toContainText('ze starší verze programu');
  await change(page);
  await save(page);
  const { file, backups } = await onDisk(page);
  expect(file).toBe(3);
  expect(Object.keys(backups)).toEqual([expect.stringMatching(/^Dům – před převodem \(formát \d+\)\.bim$/)]);
  expect(downloads).toBe(0);
});

test(`${T}: prohlížeč bez přístupu k souborům má verze v prohlížeči a nic nenabízí`, async ({ page }) => {
  await page.addInitScript(() => {
    const none = { value: undefined, configurable: true };
    Object.defineProperties(window, {
      showOpenFilePicker: none,
      showSaveFilePicker: none,
      showDirectoryPicker: none,
    });
  });
  await start(page);
  await room(page);
  const download = page.waitForEvent('download');
  await page.getByTestId('save').click();
  await download;
  await expect(dot(page)).toHaveCount(0);
  await expect(page.getByTestId('backup-offer')).toHaveCount(0);
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-backups')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await menu(page, 'project-backups');
  await expect(page.getByTestId('backup-item').first()).toContainText('prohlížeč');
  await expect(page.getByTestId('versions-cleanup')).toBeVisible();
});

test('STAV-ukladani 36 / zálohy: průběžné verze jsou sbalené pod jedním řádkem a jdou obnovit', async ({
  page,
}) => {
  await start(page);
  await room(page);
  await save(page);
  const items = page.getByTestId('backup-item');
  // Otevření okna rozdělanou změnu nejdřív uloží jako průběžnou verzi.
  for (let i = 0; i < 2; i++) {
    await change(page);
    await menu(page, 'project-backups');
    await expect(items.first()).toContainText('aktuální');
    if (i === 0) await page.keyboard.press('Escape');
  }
  const shown = await items.count();
  const auto = page.getByTestId('backups-auto');
  await expect(auto).toContainText('Průběžné verze z prohlížeče (');
  const hidden = Number(/\((\d+)\)/.exec((await auto.textContent()) ?? '')?.[1]);
  expect(hidden).toBeGreaterThan(0);
  await auto.click();
  await expect(items).toHaveCount(shown + hidden);
  await page.screenshot({ path: test.info().outputPath('prubezne.png') });
  // Nejnovější průběžná verze = stav po první změně.
  await items.nth(shown).getByTestId('backup-restore').click();
  await expect.poll(() => walls(page)).toBe(3);
});
