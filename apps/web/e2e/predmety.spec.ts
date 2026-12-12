// Volný nábytek P1 + P2 (STAV-predmety): nástroj Předmět jen s ?flags=predmety; klik vloží židli, klik do ní ji
// vybere, info box změní rozměr kusu (typ zůstane), zrcadlení zaškrtnutím; editor značky typu (P2 4).
import { expect, test } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

type Listing = {
  types: { id: string; params: Record<string, unknown> }[];
  items: {
    id: string;
    mirrored: boolean;
    rotation: number;
    elevation: number;
    params: Record<string, unknown>;
  }[];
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
  await page.getByTestId('item-new-template').selectOption('chair');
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

test('STAV-predmety P1 8, P2 5: ukázka predmety se načte s 11 předměty', async ({ page }) => {
  await openFlag(page, '&flags=predmety&ukazka=predmety');
  await expect.poll(async () => (await list(page)).items.length).toBe(11);
});

test('STAV-predmety P2 4: editor značky – obdélník klikem přidá tvar, Ctrl+Z vrátí, Obnovit generovanou', async ({
  page,
}) => {
  await openFlag(page, '&flags=predmety');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await page.getByTestId('tool-item').click();
  await page.getByTestId('item-new-template').selectOption('chair');
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 0, -260);
  await page.getByTestId('item-symbol-edit').click();
  const symbol = () =>
    page.evaluate(() => {
      const typeId = (window.__bim!.query('item.list', {}) as Listing).types[0]!.id;
      return window.__bim!.query('item.symbol', { typeId, detail: 'medium' }) as {
        custom: boolean;
        shapes: unknown[];
      };
    });
  const generated = (await symbol()).shapes.length;
  // P3 1: podklad = průmět 3D geometrie typu (židle: sedák, opěradlo, nohy), neukládá se.
  expect(await page.getByTestId('item-symbol-underlay').locator('path').count()).toBeGreaterThan(2);
  await page.getByTestId('item-symbol-tool-rect').click();
  const box = (await page.getByTestId('item-symbol-canvas').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.4);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6);
  await expect.poll(async () => (await symbol()).shapes.length).toBe(generated + 1);
  expect((await symbol()).custom).toBe(true);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await symbol()).custom).toBe(false);
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.4);
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6);
  await expect.poll(async () => (await symbol()).custom).toBe(true);
  await page.getByTestId('item-symbol-reset').click();
  await expect.poll(async () => (await symbol()).custom).toBe(false);
  // Kontrola rozdílu: okno si po otevření vezme fokus – Escape hned zavře okno, ne výběr ve výkresu.
  await page.getByTestId('item-symbol-close').click();
  await page.getByTestId('item-symbol-edit').click();
  await expect(page.getByTestId('item-symbol-editor')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('item-symbol-editor')).toHaveCount(0);
  await expect(page.getByTestId('item-info')).toBeVisible();
});

test('STAV-predmety P3 2, 3: mezerník otočí vkládaný i vybraný předmět o 90°, výška nad podlahou v info boxu', async ({
  page,
}) => {
  await openFlag(page, '&flags=predmety');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await page.getByTestId('tool-item').click();
  await page.getByTestId('item-new-template').selectOption('chair');
  await clickAt(page, 0, 0);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('item-new-rotation')).toHaveValue('90');
  await clickAt(page, 2000, 0);
  await expect.poll(async () => (await list(page)).items.map((i) => i.rotation)).toEqual([0, 90]);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 0, -260);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await list(page)).items[0]?.rotation).toBe(90);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await list(page)).items[0]?.rotation).toBe(0);
  await page.getByTestId('item-elevation').fill('450');
  await page.getByTestId('item-elevation').press('Enter');
  await expect.poll(async () => (await list(page)).items[0]?.elevation).toBe(450);
});
