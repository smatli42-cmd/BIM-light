// Prohlížečové testy kola 5c oprav z revize (04-3, 59-3, 63-1): rozhraní čte druhy prvků z registru – Skrýt /
// Izolovat, vrstvy označených, info box a úpravy skupiny fungují i pro schodiště, zábradlí a desku. Scéna
// ?ukazka=registr-druhu (místnost se schodištěm a zábradlím, stříška a terasa vedle domu; data vymyšlená).
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, px, run, selection } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=registr-druhu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.045, 150, 560));
}

/** Rámeček mezi dvěma body modelu (mm); zleva doprava = jen celé prvky, zprava doleva = stačí dotyk. */
async function box(page: Page, a: [number, number], b: [number, number], mod?: 'Shift') {
  await dragPx(page, await px(page, ...a), await px(page, ...b), mod);
}

const view = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    return h.model().views[h.viewId()]!;
  });

/** Schodiště: rameno od (1200, 1200) podél osy x, šířka 1000. */
const STAIR = [2500, 1300] as const;
/** Terasa (deska) vedle domu: 10500–13500 × 4800–6800. */
const SLAB: [[number, number], [number, number]] = [
  [10300, 4600],
  [13700, 7000],
];

test('revize 04-3: Alt+H skryje vybrané schodiště, Alt+I ho izoluje, Skrýt v pohledu ho skryje trvale', async ({
  page,
}) => {
  await open(page);
  await clickAt(page, ...STAIR);
  const [stair] = (await selection(page)).stairs;
  expect(stair).toBeTruthy();
  await page.keyboard.press('Alt+h');
  expect((await view(page)).temporary).toEqual({ mode: 'hide', elementIds: [stair] });
  // Skryté schodiště nejde vybrat klikem.
  await clickAt(page, ...STAIR);
  expect((await selection(page)).stairs).toEqual([]);
  await page.keyboard.press('Alt+r');
  expect((await view(page)).temporary ?? null).toBeNull();
  // Izolovat tlačítkem v info boxu: zůstane schodiště, stěnu vybrat nejde.
  await clickAt(page, ...STAIR);
  await page.getByTestId('temp-isolate').click();
  expect((await view(page)).temporary).toEqual({ mode: 'isolate', elementIds: [stair] });
  await box(page, [200, 5500], [-500, 5000]);
  expect((await selection(page)).walls).toEqual([]);
  await page.getByTestId('temp-show-all').click();
  // Skrýt v pohledu (trvale) – stejný výsledek jako příkaz view.hideElements.
  await clickAt(page, ...STAIR);
  await page.getByTestId('view-hide').click();
  expect((await view(page)).hiddenElements).toEqual([stair]);
  await page.keyboard.press('Control+z');
  await run(page, 'view.hideElements', { viewId: (await view(page)).id, elementIds: [stair] });
  expect((await view(page)).hiddenElements).toEqual([stair]);
});

test('revize 63-1: Skrýt vrstvy označených s vybranou deskou skryje vrstvu desek', async ({ page }) => {
  await open(page);
  await box(page, ...SLAB);
  expect((await selection(page)).slabs).toHaveLength(1);
  const slabLayer = await page.evaluate(
    () =>
      // Strom vrstev (navrh-hladiny-kategorie 4.1): nejužší vrstva desky = podkategorie pod Deskami.
      Object.values(window.__bim!.model().display.layers).find(
        (l) => l.kind === 'category' && l.categories.includes('slab') && !!l.parentId,
      )!.id,
  );
  await page.getByTestId('layers-quick').click();
  await page.getByTestId('layers-hide-selected').click();
  await expect(page.locator('.toast')).toHaveCount(0);
  expect((await view(page)).local.layerStates?.[slabLayer]?.visible).toBe(false);
  // Deska na skryté vrstvě už rámečkem vybrat nejde.
  await page.keyboard.press('Escape');
  await box(page, ...SLAB);
  expect((await selection(page)).slabs).toEqual([]);
});

test('revize 59-3: info box nad schodištěm a nad výběrem více druhů – pořadí panelů podle tabulky', async ({
  page,
}) => {
  await open(page);
  await clickAt(page, ...STAIR);
  await expect(page.getByTestId('infobox-title')).toHaveText('Schodiště');
  await expect(page.getByTestId('stair-selected')).toBeVisible();
  await expect(page.getByTestId('temp-section')).toBeVisible();
  // Přidat západní stěnu (rámeček zprava doleva – stačí dotyk) a terasu.
  await box(page, [200, 5500], [-500, 5000], 'Shift');
  await box(page, ...SLAB, 'Shift');
  const sel = await selection(page);
  expect([sel.stairs.length, sel.walls.length, sel.slabs.length]).toEqual([1, 1, 1]);
  await expect(page.getByTestId('infobox-title')).toHaveText('Výběr');
  const order = await page.evaluate(() => {
    const want = ['sel-type', 'stair-selected', 'sel-slabs', 'temp-section'];
    const all = [...document.querySelectorAll<HTMLElement>('[data-testid="infobox"] [data-testid]')];
    return all.map((e) => e.dataset['testid'] ?? '').filter((t) => want.includes(t));
  });
  expect(order).toEqual(['sel-type', 'stair-selected', 'sel-slabs', 'temp-section']);
});

test('revize 04-3: schodiště nakreslené v úpravách skupiny se stane členem skupiny', async ({ page }) => {
  await open(page);
  const walls = await page.evaluate(() => {
    const h = window.__bim!;
    return Object.values(h.model().elements)
      .filter((e) => e.category === 'wall' && e.storeyId === h.storeyId())
      .map((e) => e.id);
  });
  const [groupId] = await run(page, 'group.create', { memberIds: walls, name: 'Obvod' });
  await box(page, [200, 5500], [-500, 5000]);
  await page.getByTestId('group-edit').click();
  await expect(page.getByTestId('group-edit-card')).toBeVisible();
  const before = await page.evaluate(() => Object.keys(window.__bim!.model().stairs));
  await palTool(page, 'stair');
  await page.getByTestId('stair-method-preset').click();
  await clickAt(page, 1000, 8500);
  await clickAt(page, 2000, 8500);
  const stairs = () => page.evaluate(() => Object.keys(window.__bim!.model().stairs));
  await expect.poll(async () => (await stairs()).length).toBe(before.length + 1);
  const fresh = (await stairs()).find((id) => !before.includes(id))!;
  await page.getByTestId('group-edit-done').click();
  await expect(page.getByTestId('group-edit-card')).toBeHidden();
  const members = await page.evaluate((id) => window.__bim!.model().groups[id!]!.memberIds, groupId);
  expect(members).toContain(fresh);
  // Celé úpravy jsou jeden krok Zpět: schodiště zmizí a skupina má zase jen stěny.
  await page.keyboard.press('Control+z');
  expect(await stairs()).toEqual(before);
});
