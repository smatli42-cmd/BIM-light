// Osazení předmětu do nábytku (základ 19, uživatel 2026-12-22): volba u typu v info boxu, volba před vložením v nástroji
// Předmět, upozornění na náraz do skříňky a osazení v editoru šablon.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo, run } from './helpers.ts';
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
  await page.getByTestId('item-new-template').selectOption('washbasinTop');
  await expect(page.getByTestId('item-new-seating-above')).toHaveCount(0);
  await page.getByTestId('item-new-seating-under').click();
  await clickAt(page, 450, 490);
  await expect.poll(async () => (await list(page)).items.length).toBe(1);
  expect((await last(page)).type.seating?.kind).toBe('under');

  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  // Skříňka a deska jsou pod kurzorem první, Tab přejde na předmět na nich (pravidla-interakce: Tab jako v Revitu).
  await moveTo(page, 450, 300);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await clickAt(page, 450, 300);
  await expect(page.getByTestId('item-seating')).toBeVisible();
  await page.getByTestId('item-seating-recessed').click();
  await page.getByTestId('item-seating-above').fill('0');
  await page.getByTestId('item-seating-above').press('Enter');
  await expect
    .poll(async () => (await last(page)).type.seating)
    .toMatchObject({ kind: 'recessed', above: 0 });
  expect((await last(page)).it.cutouts?.[0]?.width).toBeCloseTo(500, 0);

  await expect(page.getByTestId('item-seating-clash')).toHaveCount(0);
  await run(page, 'cabinet.setSpace', { cabinetId: cabinet, path: [], front: 'drawers', drawers: 4 });
  await expect(page.getByTestId('item-seating-clash')).toContainText('zásuvka');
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
  await t(page, 'tpl-seating-default').selectOption('recessed');
  await fill(page, 'tpl-seating-above', '12');
  await expect.poll(seating).toMatchObject({ kinds: ['recessed', 'top'] });
  await expect.poll(async () => String((await seating())?.above)).toBe('12');
});
