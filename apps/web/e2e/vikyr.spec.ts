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
