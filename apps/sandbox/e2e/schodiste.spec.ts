// Prohlížečové testy schodiště S2 (katalog-schodiste 45–47, 2026-12-01): nástroj Schodiště – Kontrola ČSN
// v info boxu, výstupní čárou do L (vytvoří se samo, jakmile se stupně vejdou), předvolba U, otvor ve stropě,
// Editor typů › Schodiště, Ctrl+Z.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, moveTo, open, run } from './helpers.ts';

interface StairRow {
  label: string;
  runs: { risers: number }[];
  ok: boolean;
  holes: unknown[];
}

const stairs = (page: Page) =>
  page.evaluate(() => window.__bim!.query('stair.list', {})) as Promise<StairRow[]>;

async function storeyAbove(page: Page) {
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeys = await page.evaluate(() => Object.values(window.__bim!.model().storeys));
  const upper = storeys.find((s) => s.name === '2.NP')!.id;
  const slabTypeId = await page.evaluate(
    () => Object.values(window.__bim!.model().slabTypes).find((t) => t.name === 'ŽB strop 250')!.id,
  );
  const rect = { a: { x: -1000, y: -3000 }, b: { x: 8000, y: 3000 } };
  await run(page, 'slab.create', { storeyId: upper, typeId: slabTypeId, rect, topOffset: 0 });
}

test('katalog-schodiste 45: nástroj Schodiště výstupní čárou do L, kontrola ČSN, otvor, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  await page.getByTestId('tool-stair').click();
  await expect(page.getByTestId('stair-check-step')).toContainText('2h + b');
  await expect(page.getByTestId('stair-new-label')).toContainText('18 × 166,7/296');
  await clickAt(page, 0, 0);
  await clickAt(page, 3300, 0);
  await moveTo(page, 3300, -2700);
  expect(await page.evaluate(() => !!window.__bim!.overlay().previewModel)).toBe(true);
  await clickAt(page, 3300, -2700);
  await expect.poll(async () => (await stairs(page)).length).toBe(1);
  const [s] = await stairs(page);
  expect(s?.runs.map((r) => r.risers)).toEqual([10, 8]);
  expect(s?.ok).toBe(true);
  expect(s?.holes.length).toBeGreaterThan(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stairs(page)).length).toBe(0);
});

test('katalog-schodiste 7: nástroj Schodiště – předvolba U dvěma kliky, Editor typů › Schodiště', async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  await page.getByTestId('tool-stair').click();
  await page.getByTestId('stair-method-preset').click();
  await page.getByTestId('stair-preset').selectOption('U-landing');
  await clickAt(page, 0, 0);
  await clickAt(page, 1000, 0);
  await expect.poll(async () => (await stairs(page))[0]?.runs.map((r) => r.risers)).toEqual([9, 9]);
  await page.getByTestId('stair-type-manager').click();
  await expect(page.getByTestId('stair-type-editor')).toBeVisible();
  await page.getByTestId('stair-riser-max').last().fill('160');
  await page.getByTestId('stair-riser-max').last().press('Enter');
  await expect.poll(async () => (await stairs(page))[0]?.label).toBe('19 × 157,9/314');
});
