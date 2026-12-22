// Osazení předmětu do nábytku (základ 19, uživatel 2026-12-22): volba u typu v info boxu, volba před vložením v nástroji
// Předmět, upozornění na náraz do skříňky a osazení v editoru šablon.
import { expect, test, type Page } from './base.ts';
import { clickAt, run, selection } from './helpers.ts';
import { fill, openTable, t } from './editor-sablon-helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

type Listing = {
  types: { id: string; name: string; seating?: { kind: string; above?: number } }[];
  items: { id: string; typeId: string; cutouts?: { width: number }[] }[];
};
const list = (page: Page) => page.evaluate(() => window.__bim!.query('item.list', {}) as Listing);
const last = async (page: Page) => {
  const l = await list(page);
  const it = l.items[l.items.length - 1]!;
  return { it, type: l.types.find((t) => t.id === it.typeId)! };
};

/** Skříňka 900 × 600 s pracovní deskou, roh v počátku; pohled na ni. */
async function stand(page: Page) {
  await openFlag(page);
  const storeyId = await page.evaluate(
    () => (window.__bim!.query('project.info', {}) as { storeys: { id: string }[] }).storeys[0]!.id,
  );
  const [cabinet] = await run(page, 'cabinet.create', {
    ...{ storeyId, point: { x: 0, y: 0 }, top: 'rails' },
    ...{ width: 900, height: 760, depth: 600, plinth: 100 },
  });
  await run(page, 'worktop.create', { cabinetIds: [cabinet] });
  await page.evaluate(() => window.__bim!.setView(0.4, 450, 300));
  return cabinet!;
}

test('základ 19 osazení: nástroj Předmět vloží mísu pod desku, info box ji přepne na zapuštěnou a změní míru', async ({
  page,
}) => {
  const cabinet = await stand(page);
  await palTool(page, 'item');
  await page.getByTestId('item-new-template').selectOption('chair');
  await expect(page.getByTestId('item-new-seating')).toHaveCount(0);
  await expect(page.getByTestId('item-new-preview')).toHaveCount(0);
  await page.getByTestId('item-new-template').selectOption('washbasinTop');
  await expect(page.getByTestId('item-new-seating-above')).toHaveCount(0);
  const slab = page.getByTestId('item-new-preview').getByTestId('seat-slab');
  await expect(slab).toHaveAttribute('data-kind', 'top');
  await page.getByTestId('item-new-seating-under').click();
  await expect(slab).toHaveAttribute('data-kind', 'under');
  await clickAt(page, 450, 490);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  expect((await last(page)).type.seating?.kind).toBe('under');

  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await clickAt(page, 450, 300);
  await expect(page.getByTestId('item-seating')).toBeVisible();
  await page.getByTestId('item-seating-recessed').click();
  const typeSlab = page.getByTestId('item-type-preview').getByTestId('seat-slab');
  await expect(typeSlab).toHaveAttribute('data-kind', 'recessed');
  const at20 = await typeSlab.getAttribute('d');
  await page.getByTestId('item-seating-above').fill('0');
  await page.getByTestId('item-seating-above').press('Enter');
  await expect
    .poll(async () => (await last(page)).type.seating)
    .toMatchObject({ kind: 'recessed', above: 0 });
  expect((await last(page)).it.cutouts?.[0]?.width).toBeCloseTo(500, 0);
  await expect(typeSlab).not.toHaveAttribute('d', at20!);

  await expect(page.getByTestId('item-seating-clash')).toHaveCount(0);
  await run(page, 'cabinet.setSpace', { cabinetId: cabinet, path: [], front: 'drawers', drawers: 4 });
  await expect(page.getByTestId('item-seating-clash')).toContainText('zásuvka');
});

test('základ 19 osazení 14: jeden klik na umyvadlo ukáže volbu bez rolování, Zapuštěné změní otvor, jen tento kus, od skříně zpět', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=osazeni');
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect.poll(async () => (await list(page)).items.length).toBe(5);
  await page.evaluate(() => window.__bim!.setView(0.1, 40, 400));
  const width = async (i: number) => (await list(page)).items[i]!.cutouts![0]!.width;
  // Druhé umyvadlo dostane typ prvního: oba stojí na desce.
  const [a, b] = (await list(page)).items;
  await run(page, 'item.update', { itemId: b!.id, typeId: a!.typeId });

  await clickAt(page, 600, 2300);
  const tiles = page.getByTestId('item-seating');
  await expect(tiles).toBeInViewport({ ratio: 1 });
  await expect(page.getByTestId('item-seating-scope')).toContainText('2 ks');
  await expect(page.getByTestId('item-seating-only')).toBeInViewport({ ratio: 1 });
  // Název volby je na jednom řádku a nepřetéká z dlaždice.
  for (const k of ['top', 'recessed', 'under']) {
    const fits = await page
      .getByTestId(`item-seating-${k}`)
      .evaluate(
        (el) => el.scrollWidth <= el.clientWidth && el.querySelector('span')!.getClientRects().length === 1,
      );
    expect(fits, k).toBe(true);
  }
  expect(await width(0)).toBe(45);
  await page.getByTestId('item-seating-recessed').click();
  await expect.poll(() => width(0)).toBeGreaterThan(400);
  expect(await width(1)).toBeGreaterThan(400);
  await expect(page.getByTestId('item-seating-above')).toBeInViewport({ ratio: 1 });

  await page.getByTestId('item-seating-only').click();
  await expect(page.getByTestId('item-seating-only')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('item-seating-top').click();
  await expect.poll(() => width(0)).toBe(45);
  expect(await width(1)).toBeGreaterThan(400);
  await expect(page.getByTestId('item-seating-only')).toHaveCount(0);

  // Klik vedle umyvadla = skříň; řádek V desce vybere druhé umyvadlo.
  await clickAt(page, 1200, 2060);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  const row = page.getByTestId('hosted-item');
  await expect(row).toHaveText('V desce: Umyvadlová mísa – zapuštěné');
  await row.click();
  await expect(tiles).toBeVisible();
  expect((await selection(page)) as unknown).toMatchObject({ kinds: { itemIds: [b!.id] } });
});

test('základ 19 osazení: varná deska ukáže jen míru, ukázka osazeni se načte s pěti předměty', async ({
  page,
}) => {
  await stand(page);
  await palTool(page, 'item');
  await page.getByTestId('item-new-template').selectOption('hob');
  await expect(page.getByTestId('item-new-seating')).toHaveCount(0);
  await expect(page.getByTestId('item-new-seating-above')).toHaveValue('6');
  await openFlag(page, '&ukazka=osazeni');
  await expect.poll(async () => (await list(page)).items.length).toBe(5);
});

test('základ 19 osazení: editor šablon – povolená osazení, výchozí a vzorec výšky nad deskou', async ({
  page,
}) => {
  await openTable(page);
  const seating = () =>
    page.evaluate(() => Object.values(window.__bim!.model().itemTemplates!).at(-1)!.seating);
  await t(page, 'tpl-sec-item-row').click();
  await expect(t(page, 'tpl-seating-top')).toHaveCount(0);
  await t(page, 'tpl-mount-faceTop').check();
  await t(page, 'tpl-seating-top').check();
  await t(page, 'tpl-seating-recessed').check();
  await expect(t(page, 'tpl-counter')).toBeVisible();
  await t(page, 'tpl-seating-default').selectOption('recessed');
  await fill(page, 'tpl-seating-above', '12');
  await expect.poll(seating).toMatchObject({ kinds: ['recessed', 'top'] });
  await expect.poll(async () => String((await seating())?.above)).toBe('12');
  // Bez uložení na plochu se osazení nepoužije, náhled desku neukáže.
  await t(page, 'tpl-mount-faceTop').uncheck();
  await expect(t(page, 'tpl-counter')).toHaveCount(0);
  await expect(page.getByTestId('seat-slab')).toHaveCount(0);
});

test('základ 19 osazení 11: dlaždice v Knihovně ukážou desku podle osazení, v editoru šablon jde přepnout a vypnout', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=osazeni');
  await t(page, 'tab-library').click();
  await t(page, 'lib-tab-furniture').click();
  await t(page, 'lib-furn-own').getByRole('button').first().click();
  const tile = (name: string) => t(page, 'lib-furn-own-grid').locator('.lib-tile').filter({ hasText: name });
  await expect(tile('Mísa na desku').getByTestId('seat-slab')).toHaveAttribute('data-kind', 'top');
  await expect(tile('Mísa zapuštěná').getByTestId('seat-slab')).toHaveAttribute('data-kind', 'recessed');
  await expect(tile('Mísa pod desku').getByTestId('seat-slab')).toHaveAttribute('data-kind', 'under');

  await tile('Mísa na desku').locator('.lib-dots').click();
  await t(page, 'lib-own-edit').click();
  const before = await page.evaluate(() => JSON.stringify(window.__bim!.model()));
  const slab = t(page, 'tpl-stage-front').getByTestId('seat-slab');
  await expect(slab).toHaveAttribute('data-kind', 'top');
  await t(page, 'tpl-counter').selectOption('under');
  await expect(slab).toHaveAttribute('data-kind', 'under');
  await t(page, 'tpl-counter').selectOption('none');
  await expect(page.getByTestId('seat-slab')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(window.__bim!.model()))).toBe(before);
});
