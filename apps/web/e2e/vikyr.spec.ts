// Prohlížečové testy vikýře (prvky stavby 15, 2026-11-30): nástroj Vikýř – náhled a klik do roviny střechy,
// výběr dílu ukáže info box Vikýř (změna šířky přepočítá díly), úchyt středu čela posune vikýř, Ctrl+Z.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, moveTo, open, px, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

interface DormerRow {
  id: string;
  along: number;
  settings: { width: number; eaveDistance: number };
  parts: Record<string, string>;
  windowIds: string[];
}

const dormers = (page: Page) =>
  page.evaluate(() => window.__bim!.query('dormer.list', {})) as Promise<DormerRow[]>;

test('prvky stavby 15 / vikýř: nástroj Vikýř, info box, úchyt, Ctrl+Z', async ({ page }) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const typeId = await page.evaluate(() => Object.values(window.__bim!.model().roofTypes)[0]!.id);
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  await run(page, 'roof.create', { storeyId, typeId, rect, shape: 'gable', slope: 45, refOffset: 800 });
  await palTool(page, 'dormer');
  await expect(page.getByTestId('dormer-new-width')).toBeVisible();
  // Náhled celého vikýře pod kurzorem, klik vloží vikýř se středem čela v bodě.
  await moveTo(page, 5000, 600);
  expect(await page.evaluate(() => !!window.__bim!.overlay().previewModel)).toBe(true);
  await clickAt(page, 5000, 600);
  let [d] = await dormers(page);
  expect(d?.along).toBe(5000);
  expect(d?.settings.eaveDistance).toBe(600);
  expect(Object.keys(d?.parts ?? {}).sort()).toEqual(['cheekA', 'cheekB', 'front', 'hole', 'roof']);
  expect(d?.windowIds.length).toBe(1);
  // Výběr čela → info box Vikýř, šířka 3000.
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 3900, 700);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().walls)).toEqual([d!.parts['front']]);
  await expect(page.getByTestId('dormer-info')).toBeVisible();
  await page.getByTestId('dormer-width').fill('3000');
  await page.getByTestId('dormer-width').press('Enter');
  await expect.poll(async () => (await dormers(page))[0]?.settings.width).toBe(3000);
  // Úchyt středu čela: posun o 600 podél okapu (jeden příkaz dormer.update).
  await dragPx(page, await px(page, 5000, 600), await px(page, 5600, 600));
  await expect.poll(async () => (await dormers(page))[0]?.along).toBe(5600);
  await page.keyboard.press('Control+z');
  [d] = await dormers(page);
  expect(d?.along).toBe(5000);
  // Tah za otvor (klik dovnitř vikýře) posune celý vikýř, ne jen otvor.
  await page.keyboard.press('Escape');
  await clickAt(page, 5000, 2000);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().slabOpenings))
    .toEqual([d!.parts['hole']]);
  await dragPx(page, await px(page, 5000, 2000), await px(page, 5600, 2000));
  await expect.poll(async () => (await dormers(page))[0]?.along).toBe(5600);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await dormers(page))[0]?.along).toBe(5000);
});

test('prvky stavby 15 / nález 2026-12-28: vikýř 19 310 mm myší na valbové střeše, přes nároží ho program odmítne', async ({
  page,
}) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const typeId = await page.evaluate(() => Object.values(window.__bim!.model().roofTypes)[0]!.id);
  const rect = { a: { x: 0, y: 0 }, b: { x: 28600, y: 19000 } };
  await run(page, 'roof.create', { storeyId, typeId, rect, shape: 'hip', slope: 22, refOffset: 1000 });
  await page.evaluate(() => window.__bim!.setView(0.03, 40, 700));
  await palTool(page, 'dormer');
  await page.getByTestId('dormer-new-front').selectOption('facade');
  await page.getByTestId('dormer-new-roofTo').selectOption('slope');
  for (const [key, value] of [
    ['width', '19310'],
    ['frontHeight', '2600'],
    ['slope', '3'],
    ['overhangSide', '150'],
    ['windows', '9'],
  ]) {
    await page.getByTestId(`dormer-new-${key}`).fill(value!);
    await page.getByTestId(`dormer-new-${key}`).press('Enter');
  }
  await clickAt(page, 14300, 1500);
  await expect.poll(async () => (await dormers(page))[0]?.settings.width).toBe(19310);
  // 1 px = 33 mm: střed čela přijde na pixel myši, přesně ho zadá pole polohy v info boxu.
  expect(Math.abs((await dormers(page))[0]!.along - 14300)).toBeLessThan(34);
  expect((await dormers(page))[0]?.settings.eaveDistance).toBe(0);
  expect((await dormers(page))[0]?.windowIds).toHaveLength(9);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 5000, 130);
  await page.getByTestId('dormer-width').fill('25000');
  await page.getByTestId('dormer-width').press('Enter');
  await expect(page.getByText(/přešel by přes nároží.*nejvýš \d+ mm/)).toBeVisible();
  expect((await dormers(page))[0]?.settings.width).toBe(19310);
});

test('návrh podkroví 3 / vikýř: dutý bedněný okap v info boxu, spodek podhledu a odmítnutá výška', async ({
  page,
}) => {
  await page.goto('?ukazka=okap-vikyre');
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.__bim?.model().dormers ?? {}).length))
    .toBe(2);
  const eave = async () => {
    const row = (await dormers(page)).find((d) => d.along === 3500) as DormerRow & {
      eave: { bottom: number } | null;
    };
    return row.eave?.bottom ?? null;
  };
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2600, 2000);
  await expect(page.getByTestId('dormer-info')).toBeVisible();
  expect(await eave()).toBeNull();
  await page.getByTestId('dormer-eave').selectOption('hollow');
  await expect.poll(eave).toBe(2633);
  await expect(page.getByTestId('dormer-eave-levels')).toContainText('2,633');
  await page.getByTestId('dormer-eaveHeight').fill('350');
  await page.getByTestId('dormer-eaveHeight').press('Enter');
  await expect.poll(eave).toBe(2583);
  await page.getByTestId('dormer-eaveHeight').fill('200');
  await page.getByTestId('dormer-eaveHeight').press('Enter');
  await expect(page.getByText(/Čelo okapu je moc nízké/).first()).toBeVisible();
  expect(await eave()).toBe(2583);
});

test('návrh podkroví 4 / vikýř: rovný podhled v info boxu, hloubka, čelo a odmítnutá výška', async ({
  page,
}) => {
  await page.goto('?ukazka=podhled-vikyre');
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.__bim?.model().dormers ?? {}).length))
    .toBe(2);
  const ceilings = () => page.evaluate(() => Object.keys(window.__bim?.model().ceilings ?? {}).length);
  await page.getByTestId('tool-select').click();
  // Klik doprostřed vikýře trefí jeho podhled, odkaz v panelu vede na vikýř.
  await clickAt(page, 2600, 2000);
  await page.getByTestId('ceiling-dormer-open').click();
  await expect(page.getByTestId('dormer-info')).toBeVisible();
  const sizes = page.getByTestId('dormer-ceiling-sizes');
  await expect(sizes).toContainText('hluboký 1851 mm, čelo vzadu 161 mm');
  await page.getByTestId('dormer-clearHeight').fill('2690');
  await page.getByTestId('dormer-clearHeight').press('Enter');
  await expect(sizes).toContainText('dojde k šikmině');
  await page.getByTestId('dormer-clearHeight').fill('2750');
  await page.getByTestId('dormer-clearHeight').press('Enter');
  await expect(page.getByText(/nejvyšší možná světlá výška je 2 700/).first()).toBeVisible();
  await page.getByTestId('dormer-flatCeiling').uncheck();
  await expect.poll(ceilings).toBe(1);
  await expect(sizes).toHaveCount(0);
});

test('návrh podkroví 4 / vikýř: odpojený vikýř jde z vybraného čela složit zpět', async ({ page }) => {
  await page.goto('?ukazka=slozit-vikyr');
  const count = () => page.evaluate(() => Object.keys(window.__bim?.model().dormers ?? {}).length);
  await expect(page.getByTestId('tool-select')).toBeVisible();
  await page.getByTestId('tool-select').click();
  await clickAt(page, 2600, 1200);
  await expect(page.getByTestId('dormer-compose')).toBeVisible();
  expect(await count()).toBe(0);
  await page.getByTestId('dormer-compose').click();
  await expect.poll(count).toBe(1);
  await expect(page.getByTestId('dormer-width')).toHaveValue(/3\s?400/);
  await page.keyboard.press('Control+z');
  await expect.poll(count).toBe(0);
});

test('složit s odchylkami 1, 2 / vikýř: seznam odchylek, potvrzení a jeden krok Zpět', async ({ page }) => {
  await page.goto('?ukazka=slozit-odchylky&flags=slozit-odchylky');
  const count = () => page.evaluate(() => Object.keys(window.__bim?.model().dormers ?? {}).length);
  await expect(page.getByTestId('tool-select')).toBeVisible();
  await page.getByTestId('tool-select').click();
  // Klik dovnitř vikýře šířky 3 600 na severní straně.
  await clickAt(page, 19600, 17500);
  await page.getByTestId('dormer-compose').click();
  await expect(page.getByTestId('dormer-deviations-aligned')).toContainText('Levá bočnice');
  await expect(page.getByTestId('dormer-deviations-aligned')).toContainText(/61,9\s?mm/);
  await expect(page.getByTestId('dormer-deviations-lost')).toContainText('Žádný prvek se neztratí');
  await expect(page.getByTestId('dormer-deviations-changes')).toContainText('Po složení');
  expect(await count()).toBe(0);
  await page.getByTestId('dormer-deviations-cancel').click();
  await expect(page.getByTestId('dormer-deviations')).toBeHidden();
  expect(await count()).toBe(0);
  await page.getByTestId('dormer-compose').click();
  await page.getByTestId('dormer-deviations-ok').click();
  await expect.poll(count).toBe(1);
  await expect(page.getByTestId('dormer-width')).toHaveValue(/3\s?600/);
  await page.keyboard.press('Control+z');
  await expect.poll(count).toBe(0);
});
