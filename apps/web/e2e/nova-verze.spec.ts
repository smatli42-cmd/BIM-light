// Nová verze webu a stará otevřená stránka (nález ZN2812-1): soubory částí programu na webu chybí (404), verze.txt
// říká jiný commit. Jedna lišta pro export PDF, 3D na výkrese i odečítání těles; Načíst znovu neztratí práci.
import { expect, test, type Page } from './base.ts';
import { model, room } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'nález ZN2812-1 / nová verze programu';

type BrowserContext = ReturnType<Page['context']>;

/** Web po vydání: `parts` nenajde. */
async function released(context: BrowserContext, parts: RegExp, verze = 'f'.repeat(40)) {
  await context.route(parts, (r) => r.fulfill({ status: 404, body: 'není' }));
  await context.route(/verze\.txt/, (r) =>
    verze ? r.fulfill({ status: 200, body: `${verze} main\n` }) : r.fulfill({ status: 404 }),
  );
}

async function start(page: Page, query = '') {
  await page.goto(`./${query}`);
  await page.waitForFunction(() => !!window.__bim, undefined, { timeout: 30_000 });
}

const bar = (page: Page) => page.getByTestId('update-banner');
const walls = async (page: Page) => JSON.stringify((await model(page)).elements);

async function exportPdf(page: Page) {
  await page.getByTestId('project-menu').click();
  await page.getByTestId('export-pdf').click();
  await page.getByTestId('pdf-run').first().click();
}

async function openSheet(page: Page) {
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
  await page.getByText('3D pohledy domu').first().click();
}

/** Klikne na Načíst znovu a počká na nový start; dotaz prohlížeče „Opustit stránku?“ přijít nesmí. */
async function reload(page: Page) {
  const asked: string[] = [];
  page.on('dialog', (d) => (asked.push(d.type()), void d.accept()));
  await page.evaluate(() => ((window as unknown as { old: boolean }).old = true));
  await page.getByTestId('update-reload').click();
  await page.waitForFunction(() => !!window.__bim && !(window as unknown as { old?: boolean }).old);
  expect(asked).toEqual([]);
}

test(`${T}: export PDF ukáže lištu, Načíst znovu otevře tentýž projekt i s neuloženou změnou`, async ({
  page,
  context,
}) => {
  await start(page, '?ukazka=vykresy');
  await released(context, /assets\/(pdf|pdf-worker)-/);
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.offset', { wallId: Object.keys(h.model().elements)[0], distance: 700 });
  });
  const [id, before] = [(await model(page)).project.id, await walls(page)];
  await expect(bar(page)).toHaveCount(0);
  await exportPdf(page);
  await expect(page.getByTestId('pdf-outcome')).toContainText('vyšla nová verze programu');
  await expect(bar(page)).toContainText('Vyšla nová verze programu');
  await page.keyboard.press('Escape');
  await page.screenshot({ path: test.info().outputPath('lista.png') });
  // Hned po změně, průběžné uložení ještě nemuselo proběhnout.
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.offset', { wallId: Object.keys(h.model().elements)[0], distance: 900 });
  });
  const last = await walls(page);
  expect(last).not.toBe(before);
  await context.unrouteAll();
  await reload(page);
  await expect.poll(async () => (await model(page)).project.id).toBe(id);
  expect(await walls(page)).toEqual(last);
  await expect(bar(page)).toHaveCount(0);
  await expect(page.getByTestId('recovery-banner')).toHaveCount(0);
  expect(page.url()).not.toContain('pokracovat');
  const file = page.waitForEvent('download');
  await exportPdf(page);
  await file;
});

test(`${T}: Uložit z lišty a Načíst znovu – otevře se uložený soubor bez hvězdičky`, async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    const file = async () =>
      (await navigator.storage.getDirectory()).getFileHandle('Dům.bim', { create: true });
    Object.assign(window, { showSaveFilePicker: file, showOpenFilePicker: async () => [await file()] });
  });
  await start(page);
  await room(page);
  await released(context, /assets\/pdf-worker-/);
  // Výkres v prázdném projektu není; vlákno exportu se zkusí na jednom založeném.
  await page.evaluate(() => window.__bim!.run('sheet.create', { name: 'Výkres' }));
  await exportPdf(page);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  const title = page.getByTestId('project-title');
  await expect(title).toContainText('*');
  await page.getByTestId('update-save').click();
  await expect(title).toHaveText('Dům');
  const [id, last] = [(await model(page)).project.id, await walls(page)];
  await reload(page);
  await expect(title).toHaveText('Dům');
  expect([(await model(page)).project.id, await walls(page)]).toEqual([id, last]);
});

test(`${T}: projekt ze šablony beze změny se po Načíst znovu otevře taky`, async ({ page, context }) => {
  await start(page, '?ukazka=vykresy');
  await released(context, /assets\/pdf-worker-/);
  await exportPdf(page);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  const sample = (await model(page)).project.id;
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-new').click();
  await page.getByTestId('new-project-create').click();
  await expect.poll(async () => (await model(page)).project.id).not.toBe(sample);
  const id = (await model(page)).project.id;
  await reload(page);
  await expect.poll(async () => (await model(page)).project.id).toBe(id);
});

for (const [what, parts, query] of [
  ['3D na výkrese', /assets\/view3d-worker-/, '?ukazka=3d-na-vykrese'],
  ['odečítání těles', /assets\/manifold-.*\.wasm/, '?ukazka=tvary3d'],
] as const)
  test(`${T}: ${what} ukáže tutéž lištu, bez připojení jen řekne, že chybí`, async ({ page, context }) => {
    // Dvě celá načtení ukázky s 3D; na pomalém stroji CI se do výchozích 30 s nevejdou.
    test.setTimeout(90_000);
    await released(context, parts);
    await start(page, query);
    if (what === '3D na výkrese') await openSheet(page);
    await expect(bar(page)).toHaveAttribute('data-kind', 'version', { timeout: 30_000 });

    // Totéž bez sítě: stránka se načte, část programu ani verze.txt ne.
    const other = await context.newPage();
    await context.unrouteAll();
    await context.route(parts, (r) => r.abort('internetdisconnected'));
    await context.route(/verze\.txt/, (r) => r.abort('internetdisconnected'));
    await start(other, query);
    if (what === '3D na výkrese') await openSheet(other);
    await expect(other.getByTestId('toast').filter({ hasText: 'Chybí připojení k internetu' })).toHaveCount(
      1,
      {
        timeout: 30_000,
      },
    );
    await expect(bar(other)).toHaveCount(0);
  });

test(`${T}: stejná verze na webu = lišta jen řekne, že se část nestáhla`, async ({ page, context }) => {
  await released(context, /assets\/pdf-worker-/, '');
  await start(page, '?ukazka=vykresy');
  await exportPdf(page);
  await expect(bar(page)).toHaveAttribute('data-kind', 'broken');
  await expect(bar(page)).not.toContainText('nová verze');
});

test(`${T}: když práce nejde uložit do prohlížeče, Načíst znovu nic nenačte a řekne to`, async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if ((window as unknown as { failIdb?: boolean }).failIdb)
        throw new DOMException('plno', 'QuotaExceededError');
      return put.apply(this, args);
    };
  });
  await released(context, /assets\/pdf-worker-/);
  await start(page, '?ukazka=vykresy');
  await exportPdf(page);
  await expect(bar(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const h = window.__bim!;
    (window as unknown as { failIdb: boolean }).failIdb = true;
    h.run('wall.offset', { wallId: Object.keys(h.model().elements)[0], distance: 700 });
  });
  const last = await walls(page);
  await page.getByTestId('update-reload').click();
  await expect(
    page.getByTestId('toast').filter({ hasText: 'Práci se nepodařilo uložit do prohlížeče' }),
  ).toBeVisible();
  expect(await walls(page)).toBe(last);
  expect(page.url()).not.toContain('pokracovat');
  await expect(bar(page)).toBeVisible();
});
