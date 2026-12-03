// Prohlížečové testy kola 5b oprav z revize (52-1, 50-5, 04-3): výběr rámečkem, Shift + rámeček a Ctrl+A
// pro všechny druhy prvků z registru. Scéna ?ukazka=registr-druhu (místnost se schodištěm a zábradlím,
// volné zábradlí, stříška vedle domu; data vymyšlená).
import { expect, test, type Page } from '@playwright/test';
import { clickAt, dragPx, moveTo, px, selection } from './helpers.ts';

/** Otevře scénu tak, aby se celá vešla do plátna (0,045 px na mm; plátno je vedle panelů široké asi 900 px). */
async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=registr-druhu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.045, 150, 560));
}

/** Rámeček mezi dvěma body modelu (mm); pořadí bodů určuje směr tažení. */
async function box(page: Page, a: [number, number], b: [number, number], mod?: 'Shift') {
  await dragPx(page, await px(page, ...a), await px(page, ...b), mod);
}

/** Počty prvků na aktivním podlaží: schodiště, zábradlí, střechy. */
const counts = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const m = h.model();
    const here = (x: { storeyId?: string }) => x.storeyId === h.storeyId();
    return [
      Object.values(m.stairs).filter(here).length,
      Object.values(m.railings).filter(here).length,
      Object.values(m.elements).filter((e) => e.category === 'roof' && here(e)).length,
    ];
  });

test('revize 52-1: Shift + rámeček nezruší vybrané schodiště a přidá zábradlí', async ({ page }) => {
  await open(page);
  // Schodiště: rameno od (1200, 1200) podél osy x, šířka 1000.
  await clickAt(page, 2500, 1300);
  expect((await selection(page)).stairs).toHaveLength(1);
  // Volné zábradlí (5000, 4500) – (8000, 4500), rámeček zleva doprava kolem něj.
  await box(page, [4700, 4000], [8300, 4900], 'Shift');
  const sel = await selection(page);
  expect(sel.stairs).toHaveLength(1);
  expect(sel.railings).toHaveLength(1);
});

test('revize 52-1: rámeček vybere schodiště, zábradlí i střechu', async ({ page }) => {
  await open(page);
  await box(page, [-1500, -1500], [14500, 7500]);
  const kinds = (await selection(page)).kinds;
  expect(kinds.stairIds).toHaveLength(1);
  expect(kinds.railingIds).toHaveLength(2);
  expect(kinds.roofIds).toHaveLength(1);
  expect(kinds.wallIds).toHaveLength(4);
  expect(kinds.draftIds).toHaveLength(1);
  // Rámeček zprava doleva (stačí dotyk) přes stříšku vedle domu: jen střecha.
  await box(page, [14000, 3000], [12500, 2000]);
  expect(Object.keys((await selection(page)).kinds)).toEqual(['roofIds']);
});

test('revize 50-5: Ctrl+A vybere i schodiště a Delete je smaže jedním krokem Zpět', async ({ page }) => {
  await open(page);
  const before = await counts(page);
  expect(before).toEqual([1, 2, 1]);
  await moveTo(page, -1000, -1000);
  await page.keyboard.press('Control+a');
  const kinds = (await selection(page)).kinds;
  expect(kinds.stairIds).toHaveLength(1);
  expect(kinds.railingIds).toHaveLength(2);
  expect(kinds.roofIds).toHaveLength(1);
  await page.keyboard.press('Delete');
  expect(await counts(page)).toEqual([0, 0, 0]);
  expect(Object.keys((await selection(page)).kinds)).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await counts(page)).toEqual(before);
});
