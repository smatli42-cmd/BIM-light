// Volný nábytek P1 (STAV-predmety): nástroj Předmět jen s ?flags=predmety; klik vloží židli, klik do ní ji
// vybere, info box změní rozměr kusu (typ zůstane), zrcadlení zaškrtnutím.
import { expect, test } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

type Listing = {
  types: { id: string; params: Record<string, unknown> }[];
  items: { id: string; mirrored: boolean; params: Record<string, unknown> }[];
};
const list = (page: import('./base.ts').Page) =>
  page.evaluate(() => window.__bim!.query('item.list', {}) as Listing);

test('STAV-predmety P1: bez přepínače nástroj Předmět v paletě není', async ({ page }) => {
  await openFlag(page);
  await expect(page.getByTestId('tool-cabinet')).toBeVisible();
  await expect(page.getByTestId('tool-item')).toHaveCount(0);
});

test('STAV-predmety P1 1, 2, 7: nástroj Předmět vloží židli, info box mění jen kus, zrcadlení', async ({
  page,
}) => {
  await openFlag(page, '&flags=predmety');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await page.getByTestId('tool-item').click();
  await page.getByTestId('item-new-template').getByText('Židle').click();
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  // Židle sahá od bodu (zadní hrana) k −y: klik do jejího středu ji vybere.
  await clickAt(page, 0, -260);
  await expect(page.getByTestId('item-info')).toBeVisible();
  await page.getByTestId('item-param-width').fill('500');
  await page.getByTestId('item-param-width').press('Enter');
  await expect.poll(async () => (await list(page)).items[0]?.params['width']).toBe(500);
  expect((await list(page)).types[0]?.params['width']).toBe(450);
  await page.getByTestId('item-mirrored').check();
  await expect.poll(async () => (await list(page)).items[0]?.mirrored).toBe(true);
});

test('STAV-predmety P1 8: ukázka predmety se načte s 5 předměty', async ({ page }) => {
  await openFlag(page, '&flags=predmety&ukazka=predmety');
  await expect.poll(async () => (await list(page)).items.length).toBe(5);
});
