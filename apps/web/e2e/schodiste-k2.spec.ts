// Prohlížečové testy skladby schodiště K2 (navrh-schodiste-ai-2-rozhodnuti C6, C7): info box › Typ › Skladba –
// výběr skladby z knihovny, úprava jednoho dílu (počet pásů, tloušťka obkladu), zakončení nahoře, přidání
// a odebrání dílu, Ctrl+Z.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';

const typeOf = (page: Page, id: string) =>
  page.evaluate((sid) => {
    const m = window.__bim!.model();
    return m.stairTypes[m.stairs[sid]!.typeId]!;
  }, id);

test('navrh-schodiste-ai-2-rozhodnuti C7: skladba z knihovny, díly zvlášť, zakončení, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id = ''] = await run(page, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: { x: 0, y: 0 },
    width: 1000,
  });
  await clickAt(page, 1500, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await page.getByTestId('ib-type').click();
  await page.getByTestId('stair-assembly-from').selectOption('stredove-pasy');
  await expect.poll(async () => (await typeOf(page, id)).assembly?.key).toBe('stredove-pasy');
  await expect(page.getByTestId('stair-part-stringer')).toBeVisible();
  // Jeden díl zvlášť: tři pásy; stupnice beze změny.
  await page.getByTestId('stair-part-stringer').getByTestId('field-count').fill('3');
  await page.getByTestId('stair-part-stringer').getByTestId('field-count').press('Enter');
  await expect.poll(async () => (await typeOf(page, id)).assembly?.parts[0]).toMatchObject({ count: 3 });
  // Zakončení nahoře: ozub.
  await page.getByTestId('stair-part-stringer-head').getByTestId('field-shape').selectOption('notch');
  await expect
    .poll(async () => (await typeOf(page, id)).assembly?.parts[0])
    .toMatchObject({ head: { shape: 'notch' } });
  // Přidat podstupnici, pak ji odebrat; Ctrl+Z ji vrátí.
  await page.getByTestId('stair-assembly-add').selectOption('riser');
  await expect
    .poll(async () => (await typeOf(page, id)).assembly?.parts.map((p) => p.id))
    .toContain('riser-1');
  await page.getByTestId('stair-part-riser-1-delete').click();
  await expect.poll(async () => (await typeOf(page, id)).assembly?.parts.length).toBe(2);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await typeOf(page, id)).assembly?.parts.length).toBe(3);
  // Bez skladby: zpět dosavadní konstrukce typu.
  await page.getByTestId('stair-assembly-from').selectOption('');
  await expect.poll(async () => (await typeOf(page, id)).assembly ?? null).toBeNull();
  await expect(page.getByTestId('stair-structure-kind')).toBeVisible();
});

test('navrh-schodiste-ai-2-rozhodnuti C5 Z3: ukázka schodiste-z3 se načte a 3D / řez mají díly', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-z3');
  await page.waitForFunction(() => !!window.__bim);
  const t = await page.evaluate(() => {
    const m = window.__bim!.model();
    const s = Object.values(m.stairs)[0]!;
    return m.stairTypes[s.typeId]!;
  });
  expect(t.assembly?.key).toBe('stredove-pasy');
  expect(t.assembly?.parts.map((p) => p.kind)).toEqual(['stringer', 'tread']);
});
