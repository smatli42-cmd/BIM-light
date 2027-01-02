// Záznam kroků a hlášení po pádu (docs/STAV-odolnost.md): stránku prohlížeč opravdu násilně ukončí (chrome://crash).
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './base.ts';
import { bridge, connect, json, LAUNCH, PAGE_URL, portTaken } from './most-nazivo-helpers.ts';

const P = 'STAV-odolnost / záznam kroků';
const PAGE = './?ukazka=zaznam-padu';
test.use({ baseURL: PAGE_URL, launchOptions: LAUNCH, timezoneId: 'Europe/Prague' });

const banner = (page: Page) => page.getByTestId('crash-banner');
const moveWall = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.move', { wallIds: [Object.keys(h.model().elements)[0]], vector: { x: 0, y: -50 } });
  });
/** Záznam běžící stránky z úložiště. */
const saved = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('bim-light.zaznam.'))
      .map((k) => JSON.parse(localStorage.getItem(k) ?? '{}')),
  );
const written = (page: Page) => expect.poll(async () => (await saved(page)).length).toBeGreaterThan(0);

/** Zabije proces stránky jako skutečný pád; kartu pak nahradí nová. */
async function crash(page: Page): Promise<Page> {
  const died = page.waitForEvent('crash');
  void page.goto('chrome://crash').catch(() => undefined);
  await died;
  return page.context().newPage();
}
/** Ukončí proces visící stránky. */
async function killHung(page: Page) {
  const died = page.waitForEvent('crash');
  // Visící stránka vytěžuje procesor: její proces se ukončí zvenku jako ve Správci úloh.
  const cdp = await page.context().browser()!.newBrowserCDPSession();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const [hung] = processInfo.filter((x) => x.type === 'renderer').sort((a, b) => b.cpuTime - a.cpuTime);
  process.kill(hung!.id, 'SIGKILL');
  await died;
}
const ready = (page: Page) => page.waitForFunction(() => !!window.__bim?.opened());

test(`${P} 2: po tvrdém pádu lišta s posledním krokem, uložení do souboru bez údajů projektu, zavření natrvalo`, async ({
  page,
}) => {
  await page.goto(PAGE);
  await written(page);
  await expect(banner(page)).toHaveCount(0);
  await moveWall(page);
  const next = await crash(page);
  await next.goto(PAGE);
  await expect(banner(next)).toContainText('Program minule skončil nečekaně');
  await expect(next.getByTestId('crash-step')).toContainText('wall.move');
  const download = next.waitForEvent('download');
  await next.getByTestId('crash-save').click();
  const file = await download;
  // Čas v názvu souboru je tentýž jako v liště (místní).
  const shown = /\((\d+)\. (\d+)\. (\d+):(\d+)\)/.exec(
    (await banner(next).innerText()).replace(/\u00a0/g, ' '),
  );
  const [day, month, hour, minute] = (shown ?? []).slice(1).map((x) => x.padStart(2, '0'));
  expect(file.suggestedFilename()).toMatch(
    new RegExp(`^zaznam-programu_\\d{4}-${month}-${day}_${hour}-${minute}\\.json$`),
  );
  const text = readFileSync(await file.path(), 'utf8');
  const name = await next.evaluate(() => window.__bim!.model().project.name);
  expect(text).not.toContain(name);
  expect(JSON.parse(text).steps.at(-1)).toMatchObject({ name: 'wall.move', from: 'uživatel' });
  await next.getByTestId('crash-close').click();
  await next.reload();
  await ready(next);
  await written(next);
  await expect(banner(next)).toHaveCount(0);
});

test(`${P} 2: pád uprostřed kroku ukáže, že nedoběhl; zápis jde před spuštěním`, async ({ page }) => {
  await page.goto(PAGE);
  await written(page);
  // Příkaz, který se nikdy nevrátí: stránka zůstane viset a prohlížeč ji ukončí.
  void page
    .evaluate(() => {
      const h = window.__bim!;
      const id = Object.keys(h.model().elements)[0];
      const vector = {
        x: 0,
        get y(): number {
          for (;;);
        },
      };
      h.run('wall.move', { wallIds: [id], vector });
    })
    .catch(() => undefined);
  await page.waitForTimeout(1500);
  const next = await page.context().newPage();
  // Visící stránka ještě žije (drží zámek): druhá karta nic nehlásí.
  await next.goto(PAGE);
  await ready(next);
  await next.waitForTimeout(500);
  await expect(banner(next)).toHaveCount(0);
  await killHung(page);
  await next.reload();
  await expect(next.getByTestId('crash-step')).toContainText('nedoběhl');
});

test(`${P} 1: pád při otevírání projektu zůstane v záznamu jako nedoběhlé spuštění`, async ({ page }) => {
  // Otevírání se zasekne: stránka visí dřív, než se cokoli nakreslí.
  await page.addInitScript(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      real.call(this, k, v);
      if (k.startsWith('bim-light.zaznam.') && v.includes('"app.start"')) for (;;);
    };
  });
  void page.goto(PAGE).catch(() => undefined);
  // Prázdná stránka téže adresy vidí do úložiště: počká se, až visící stránka krok opravdu zapíše.
  const next = await page.context().newPage();
  await next.route('**/prazdna.html', (r) => r.fulfill({ contentType: 'text/html', body: '<p>nic</p>' }));
  await next.goto('./prazdna.html');
  await expect
    .poll(async () => JSON.stringify(await saved(next)), { timeout: 15_000 })
    .toContain('"app.start"');
  await killHung(page);
  await next.goto(PAGE);
  await expect(next.getByTestId('crash-step')).toContainText('Spuštění programu (app.start), nedoběhl');
});

test(`${P} 2: obnovení, zavření karty a druhá karta hlášení nevyvolají`, async ({ page }) => {
  await page.goto(PAGE);
  await written(page);
  await moveWall(page);
  await page.reload();
  await written(page);
  await expect(banner(page)).toHaveCount(0);
  const second = await page.context().newPage();
  await second.goto(PAGE);
  await expect.poll(async () => (await saved(second)).length).toBe(2);
  await expect(banner(second)).toHaveCount(0);
  await moveWall(second);
  await second.close({ runBeforeUnload: false });
  await page.reload();
  await expect.poll(async () => (await saved(page)).length).toBe(1);
  await expect(banner(page)).toHaveCount(0);
});

test(`${P} 4, 6: zablokování nad 5 s a chyba jsou v záznamu; plné úložiště práci nezastaví`, async ({
  page,
  pageErrors,
}) => {
  pageErrors.allow(/Zkušební/, 'test chybu vyvolá schválně');
  await page.goto(PAGE);
  await written(page);
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error('Zkušební Novákovi');
    });
    setTimeout(() => {
      const t = performance.now();
      while (performance.now() - t < 5300);
    }, 50);
  });
  await expect
    .poll(async () => (await saved(page))[0].events.map((e: { kind: string }) => e.kind), { timeout: 15_000 })
    .toEqual(['chyba', 'zablokování']);
  expect(JSON.stringify(await saved(page))).not.toContain('Novák');
  const moved = await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('plno', 'QuotaExceededError');
    };
    const h = window.__bim!;
    const before = h.model();
    h.run('wall.move', { wallIds: [Object.keys(before.elements)[0]], vector: { x: 0, y: -50 } });
    return h.model() !== before;
  });
  expect(moved).toBe(true);
});

test(`${P} 3: most ví, při čem se stránka odpojila, a AI přečte záznam z příštího běhu`, async ({ page }) => {
  test.setTimeout(90_000);
  const client = await bridge();
  const call = async (name: string, args = {}) => json(await client.callTool({ name, arguments: args }));
  try {
    test.skip(await portTaken(client), 'testovací port drží jiný most; v CI je volný');
    await page.goto(PAGE);
    await ready(page);
    await connect(page, client);
    await call('app_use');
    await call('command_run', {
      name: 'storey.create',
      args: { name: 'Patro', elevation: 3000, height: 2800 },
    });
    const next = await crash(page);
    await expect.poll(async () => (await call('app_list')).disconnects?.length).toBe(1);
    await next.goto(PAGE);
    await expect(banner(next)).toBeVisible();
    await connect(next, client);
    await call('app_use');
    expect((await call('app_state')).lastCrash.step).toContain('storey.create');
    const log = await call('app_log', { steps: 5 });
    expect(log.crash.steps.at(-1)).toMatchObject({ name: 'storey.create', from: 'AI' });
    expect(log.disconnects).toHaveLength(1);
  } finally {
    await client.close();
  }
});
