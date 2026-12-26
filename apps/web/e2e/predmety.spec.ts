// Volný nábytek P1 + P2 (STAV-predmety): nástroj Předmět (přepínač zapnut natrvalo 2026-12-12); klik vloží židli, klik do ní ji
// vybere, info box změní rozměr kusu (typ zůstane), zrcadlení zaškrtnutím; editor značky typu (P2 4).
import { expect, test } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag, openItemType, openNewItem } from './nabytek-helpers.ts';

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

test('STAV-predmety P1 1, 2, 7: nástroj Předmět vloží židli, info box mění jen kus, zrcadlení', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await openNewItem(page);
  await page.getByTestId('item-new-template').selectOption('chair');
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  // Židle sahá od bodu (zadní hrana) k −y: klik do jejího středu ji vybere.
  await clickAt(page, 0, -260);
  await expect(page.getByTestId('cabinet-item-menu')).toBeVisible();
  await page.getByTestId('cm-item-param-width').fill('500');
  await page.getByTestId('cm-item-param-width').press('Enter');
  await expect.poll(async () => (await list(page)).items[0]?.params['width']).toBe(500);
  expect((await list(page)).types[0]?.params['width']).toBe(450);
  await page.getByTestId('cm-item-poloha').click();
  await page.getByTestId('cm-item-mirrored').click();
  await expect.poll(async () => (await list(page)).items[0]?.mirrored).toBe(true);
});

test('STAV-predmety P1 8, P2 5: ukázka predmety se načte s 11 předměty', async ({ page }) => {
  await openFlag(page, '&ukazka=predmety');
  await expect.poll(async () => (await list(page)).items.length).toBe(11);
});

test('navrh-znacky-2d 13 Z3: značka typu v Editoru 2D – čára přidá tvar, Hotovo uloží, Obnovit generovanou', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await openNewItem(page);
  await page.getByTestId('item-new-template').selectOption('chair');
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 0, -260);
  const symbol = () =>
    page.evaluate(() => {
      const typeId = (window.__bim!.query('item.list', {}) as Listing).types[0]!.id;
      return window.__bim!.query('item.symbol', { typeId, detail: 'medium' }) as {
        custom: boolean;
        shapes: unknown[];
      };
    });
  const generated = (await symbol()).shapes.length;
  await openItemType(page);
  await page.getByTestId('item-symbol-edit').click();
  await expect(page.getByTestId('editor2d')).toBeVisible();
  await page.evaluate(() => {
    const bim = window.__bim!;
    const blocks = bim.query('block.list', {}) as { blocks: { id: string; purpose: string }[] };
    const blockId = blocks.blocks.find((b) => b.purpose === 'itemSymbol')!.id;
    bim.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 450, y: 520 } } });
  });
  await page.getByTestId('editor2d-done').click();
  await expect(page.getByTestId('editor2d')).toHaveCount(0);
  await expect.poll(async () => (await symbol()).shapes.length).toBe(generated + 1);
  expect((await symbol()).custom).toBe(true);
  // Hotovo zruší výběr (jako ostatní kresby v Editoru 2D) – předmět vybrat znovu.
  await clickAt(page, 0, -260);
  await openItemType(page);
  await page.getByTestId('item-symbol-reset').click();
  await expect.poll(async () => (await symbol()).custom).toBe(false);
});

test('STAV-predmety P3 2, 3: mezerník otočí vkládaný i vybraný předmět o 90°, výška nad podlahou v info boxu', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await openNewItem(page);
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
  await page.getByTestId('cm-item-poloha').click();
  await page.getByTestId('cm-item-elevation').fill('450');
  await page.getByTestId('cm-item-elevation').press('Enter');
  await expect.poll(async () => (await list(page)).items[0]?.elevation).toBe(450);
});
