// Soubor otevřeného projektu změnila jiná karta nad stejným souborem (docs/STAV-ukladani.md 38). Dialogy nahrazují
// skutečné soubory ze soukromé složky prohlížeče (OPFS), odkaz na soubor, čtení i zápis jsou jako v Chrome.
import { expect, test, type Page } from './base.ts';
import { model, open, room } from './helpers.ts';

const T = 'STAV-ukladani 38 / soubor změněný jinde';

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const dir = () => navigator.storage.getDirectory();
    const w = window as unknown as { asked: number; noAccess?: boolean };
    w.asked = 0;
    Object.assign(window, {
      showOpenFilePicker: async () => [await (await dir()).getFileHandle('Dům.bim')],
      showSaveFilePicker: async (o: { suggestedName: string }) =>
        (await dir()).getFileHandle(o.suggestedName.includes('Dům – kopie') ? o.suggestedName : 'Dům.bim', {
          create: true,
        }),
    });
    const proto = FileSystemFileHandle.prototype as unknown as {
      requestPermission: () => Promise<string>;
      getFile: () => Promise<File>;
    };
    proto.requestPermission = async () => (w.asked++, 'granted');
    const getFile = proto.getFile;
    proto.getFile = function (this: FileSystemFileHandle) {
      if (w.noAccess) return Promise.reject(new DOMException('bez povolení', 'NotAllowedError'));
      return getFile.call(this);
    };
  });
});

const title = (page: Page) => page.getByTestId('project-title');
const bar = (page: Page) => page.getByTestId('changed-file');
const walls = async (page: Page) => Object.keys((await model(page)).elements).length;
/** Návrat do okna = kontrola hned, bez čekání 30 s. */
const back = (page: Page) => page.evaluate(() => void window.dispatchEvent(new Event('focus')));

async function removeWall(page: Page) {
  await page.evaluate(() => {
    const id = Object.keys(window.__bim!.model().elements)[0];
    window.__bim!.run('selection.delete', { wallIds: [id] });
  });
}

/** Počká, až je neuložená práce opravdu v prohlížeči; propiska názvu hlásí uloženo už od Ctrl+S. */
const storedWork = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve, reject) => {
            const open = indexedDB.open('bim-light-projekty');
            open.onerror = () => reject(open.error ?? new Error('databáze'));
            open.onsuccess = () => {
              const all = open.result.transaction('projekty').objectStore('projekty').getAll();
              all.onsuccess = () => {
                open.result.close();
                resolve((all.result as { dirty: boolean }[]).some((m) => m.dirty));
              };
            };
          }),
      ),
    )
    .toBe(true);

/** Projekt se čtyřmi stěnami uložený do souboru Dům.bim. */
async function savedProject(page: Page) {
  await open(page);
  await room(page);
  await page.keyboard.press('Control+s');
  await expect(title(page)).toHaveText('Dům');
}

/** Druhá karta otevře tentýž soubor (jako kopii), smaže v něm stěnu a uloží ho přes původní. */
async function secondTab(page: Page) {
  const second = await page.context().newPage();
  await open(second);
  await second.evaluate(() => {
    // Uložit jako přes tentýž soubor, který má otevřený první karta.
    const dir = () => navigator.storage.getDirectory();
    Object.assign(window, { showSaveFilePicker: async () => (await dir()).getFileHandle('Dům.bim') });
  });
  await second.getByTestId('project-menu').click();
  await second.getByTestId('project-open').click();
  await expect(second.getByTestId('copy-banner')).toBeVisible();
  const save = async () => {
    await removeWall(second);
    await second.keyboard.press('Control+s');
    await expect(title(second)).toHaveText('Dům');
  };
  await save();
  return { second, save };
}

test(`${T}: druhá karta soubor uloží, první to řekne a Načíst nechá pohled i přiblížení`, async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await savedProject(page);
  await back(page);
  await expect(bar(page)).toHaveCount(0);
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, -400);
  const id = (await model(page)).project.id;
  const spot = () =>
    page.evaluate(() => {
      const h = window.__bim!;
      const at = h.toPage(1000, 1000);
      return [Math.round(h.scale() * 1e6), Math.round(at.x), Math.round(at.y)];
    });
  const before = await spot();
  const { save } = await secondTab(page);
  await back(page);
  await expect(bar(page)).toContainText(/Soubor Dům\.bim změnil někdo jiný v \d+:\d\d/);
  await expect(page.getByTestId('changed-copy')).toHaveCount(0);
  expect(await walls(page)).toBe(4);
  // Zavřená lišta se vrátí až s další změnou.
  await page.getByTestId('changed-close').click();
  await back(page);
  await page.waitForTimeout(300);
  await expect(bar(page)).toHaveCount(0);
  await save();
  await back(page);
  await page.screenshot({ path: test.info().outputPath('lista.png') });
  await page.getByTestId('changed-load').click();
  await expect.poll(() => walls(page)).toBe(2);
  await expect(bar(page)).toHaveCount(0);
  await expect(title(page)).toHaveText('Dům');
  await page.waitForTimeout(300);
  expect((await model(page)).project.id).toBe(id);
  expect(await spot()).toEqual(before);
  // Uložit po načtení se na nic neptá a samo se za cizí změnu nepovažuje.
  await removeWall(page);
  await page.keyboard.press('Control+s');
  await expect(title(page)).toHaveText('Dům');
  await expect(page.getByTestId('choice-dialog')).toHaveCount(0);
  await back(page);
  await page.waitForTimeout(300);
  await expect(bar(page)).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test(`${T}: s neuloženou prací nabídne kopii i načtení a práce zůstane v Zálohách`, async ({ page }) => {
  await savedProject(page);
  await secondTab(page);
  await page.evaluate(() => {
    const ids = Object.keys(window.__bim!.model().elements).slice(0, 3);
    window.__bim!.run('selection.delete', { wallIds: ids });
  });
  await back(page);
  await expect(bar(page)).toContainText('Máš tu neuloženou práci');
  await page.screenshot({ path: test.info().outputPath('lista-prace.png') });
  await page.getByTestId('changed-load').click();
  await expect.poll(() => walls(page)).toBe(3);
  await expect(
    page.getByTestId('toast').filter({ hasText: 'Tvoje práce zůstala v Soubor › Zálohy' }),
  ).toBeVisible();
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-backups').click();
  await expect(page.getByTestId('backups-dialog')).toContainText('neuložená práce před otevřením');
});

test(`${T}: Uložit moji práci jako kopii nechá cizí soubor být a lišta zmizí`, async ({ page }) => {
  await savedProject(page);
  await secondTab(page);
  await removeWall(page);
  await removeWall(page);
  await back(page);
  await page.getByTestId('changed-copy').click();
  await expect(title(page)).toHaveText('Dům – kopie');
  await expect(bar(page)).toHaveCount(0);
  const inFile = await page.evaluate(async () => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle('Dům.bim');
    return Object.keys((JSON.parse(await (await h.getFile()).text()) as { elements: object }).elements)
      .length;
  });
  expect(inFile).toBe(3);
});

test(`${T}: Obnovit neuloženou práci po startu hned řekne, že soubor je novější`, async ({ page }) => {
  await savedProject(page);
  await removeWall(page);
  await removeWall(page);
  await storedWork(page);
  await secondTab(page);
  page.on('dialog', (d) => void d.accept());
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('recovery-open').click();
  await expect(bar(page)).toContainText('Máš tu neuloženou práci');
  expect(await walls(page)).toBe(2);
});

test(`${T}: neuložená práce se nabídne, i když starou stránku prohlížeč zavírá déle`, async ({ page }) => {
  await savedProject(page);
  await removeWall(page);
  await storedWork(page);
  const key = (await model(page)).project.id;
  // Zámek projektu po staré stránce podrží 3 s jiná karta, jako by se stará stránka ještě nezavřela.
  const other = await page.context().newPage();
  await open(other);
  await other.evaluate((name) => {
    void navigator.locks.request(name, () => new Promise((free) => setTimeout(free, 3000)));
  }, `bim-light-projekt:${key}`);
  page.on('dialog', (d) => void d.accept());
  await page.reload();
  await page.getByTestId('recovery-open').click();
  await expect.poll(() => walls(page)).toBe(3);
});

test(`${T}: odebrané povolení, smazaný a nedostažený soubor nehlásí nic`, async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await savedProject(page);
  await back(page);
  const quiet = async () => {
    await back(page);
    await page.waitForTimeout(300);
    await expect(bar(page)).toHaveCount(0);
  };
  const { second } = await secondTab(page);
  await page.evaluate(() => void ((window as unknown as { noAccess: boolean }).noAccess = true));
  await quiet();
  await page.evaluate(() => void ((window as unknown as { noAccess: boolean }).noAccess = false));
  await second.evaluate(async () => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle('Dům.bim');
    const text = await (await h.getFile()).text();
    const w = await h.createWritable();
    await w.write(text.slice(0, 500));
    await w.close();
  });
  await quiet();
  await second.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('Dům.bim'));
  await quiet();
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test(`${T}: soubor z novější verze programu jde jen otevřít v ní, Načíst se nenabízí`, async ({ page }) => {
  await savedProject(page);
  await page.evaluate(async () => {
    const h = await (await navigator.storage.getDirectory()).getFileHandle('Dům.bim');
    const p = JSON.parse(await (await h.getFile()).text()) as { schemaVersion: number };
    p.schemaVersion = 99_999;
    const w = await h.createWritable();
    await w.write(JSON.stringify(p));
    await w.close();
  });
  await back(page);
  await expect(bar(page)).toContainText('tahle ho neotevře');
  await expect(page.getByTestId('changed-load')).toHaveCount(0);
});
