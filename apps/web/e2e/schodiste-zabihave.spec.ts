// Prohlížečové testy zabíhavých stupňů S4a (katalog-schodiste 7, 13–14, 2026-12-04): nástroj Schodiště ›
// Předvolba › do L se zabíhavými stupni, Kontrola ČSN „nejužší zabíhavý stupeň“, Vyrovnání stupňů v info boxu,
// u více lomů volba podesta / zabíhavé na každém lomu zvlášť, Ctrl+Z.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

interface StairRow {
  id: string;
  winderMethod: string;
  runs: { winders: boolean; narrowest: number | null }[];
  treads: unknown[];
}

const stairs = (page: Page) =>
  page.evaluate(() => window.__bim!.query('stair.list', {})) as Promise<StairRow[]>;
const corners = (page: Page, id: string) =>
  page.evaluate((sid) => window.__bim!.model().stairs[sid]!.corners, id);

async function storeyAbove(page: Page): Promise<string> {
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  return page.evaluate(() => window.__bim!.storeyId());
}

test('katalog-schodiste 14: předvolba do L se zabíhavými stupni, kontrola nejužšího stupně, vyrovnání, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  await palTool(page, 'stair');
  await page.getByTestId('stair-method-preset').click();
  await page.getByTestId('stair-preset').selectOption('L-winders');
  await clickAt(page, 0, 0);
  await clickAt(page, 1000, 0);
  await expect.poll(async () => (await stairs(page))[0]?.runs.map((r) => r.winders)).toEqual([true]);
  const [row] = await stairs(page);
  expect(row!.treads.length).toBe(17);
  expect(row!.runs[0]!.narrowest).toBeGreaterThanOrEqual(130);
  await page.keyboard.press('Escape');
  await clickAt(page, 800, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([row!.id]);
  await expect(page.getByTestId('stair-check-winders')).toContainText('nejužší zabíhavý stupeň');
  await page.getByTestId('stair-sel-winder-method').selectOption('developed');
  await expect.poll(async () => (await stairs(page))[0]?.winderMethod).toBe('developed');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stairs(page))[0]?.winderMethod).toBe('proportional');
});

test('katalog-schodiste 14: trojramenné – na druhém lomu zabíhavé stupně, na prvním podesta', async ({
  page,
}) => {
  await open(page);
  const storeyId = await storeyAbove(page);
  const points = [
    { x: 0, y: 0 },
    { x: 2600, y: 0 },
    { x: 2600, y: 2400 },
    { x: 0, y: 2400 },
  ];
  const [id = ''] = await run(page, 'stair.create', { storeyId, points, corners: ['landing', 'landing'] });
  await clickAt(page, 1000, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await expect(page.getByTestId('stair-corners')).toBeVisible();
  await page.getByTestId('stair-corner-2').selectOption('winders');
  await expect.poll(() => corners(page, id)).toEqual(['landing', 'winders']);
  await expect.poll(async () => (await stairs(page))[0]?.runs.map((r) => r.winders)).toEqual([false, true]);
  await expect(page.getByTestId('stair-check-winders')).toBeVisible();
});
