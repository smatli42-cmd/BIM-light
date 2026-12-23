// Prohlížečové testy schodiště S2 (katalog-schodiste 45–47, 2026-12-01): nástroj Schodiště – Kontrola ČSN
// v info boxu, výstupní čárou do L (vytvoří se samo, jakmile se stupně vejdou), předvolba U, otvor ve stropě,
// Editor typů › Schodiště, Ctrl+Z.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, moveTo, open, px, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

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
  await palTool(page, 'stair');
  await expect(page.getByTestId('stair-check-step')).toContainText('2h + b');
  await expect(page.getByTestId('stair-new-label')).toContainText('18 × 166,7/296');
  // Čára v ose: klik nástup, klik konec 1. ramene (9 × 296), klik doprava = podesta v rohu a 2. rameno.
  await clickAt(page, 0, 0);
  await clickAt(page, 2700, 0);
  await moveTo(page, 3164, -2700);
  expect(await page.evaluate(() => !!window.__bim!.overlay().previewModel)).toBe(true);
  await clickAt(page, 3164, -2700);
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
  await palTool(page, 'stair');
  await page.getByTestId('stair-method-preset').click();
  await page.getByTestId('stair-preset').selectOption('U-landing');
  await clickAt(page, 0, 0);
  await clickAt(page, 1000, 0);
  await expect.poll(async () => (await stairs(page))[0]?.runs.map((r) => r.risers)).toEqual([9, 9]);
  await page.getByTestId('stair-type-manager').click();
  await expect(page.getByTestId('type-preview')).toBeVisible();
  await page.getByTestId('fp-sec-rules-head').click();
  await page.getByTestId('stair-type-riser-max').fill('160');
  await page.getByTestId('stair-type-riser-max').press('Enter');
  // Nové pojetí (navrh-schodiste-2 část 2.4, K1a): stopa je pevná – změna typu přidá výšku, ramena se sama
  // neprodlouží (dřív 19 × 157,9/314); první rameno má 9 stupnic na původní délce a kontrola nabídne opravu.
  await expect.poll(async () => (await stairs(page))[0]?.label).toBe('19 × 157,9/263');
});

test('katalog-schodiste 46: výběr schodiště klikem, info box Instance / Typ, úchop bodu čáry, Delete, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = await run(page, 'stair.createPreset', { storeyId, shape: 'straight', origin: { x: 0, y: 0 } });
  await clickAt(page, 1500, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await expect(page.getByTestId('infobox-title')).toHaveText('Schodiště');
  await expect(page.getByTestId('stair-check-headroom')).toContainText('podchodná výška');
  // Úchop koncového bodu čáry: tažení prodlouží čáru (stair.update), stupně zůstanou.
  await dragPx(page, await px(page, 17 * 296, 0), await px(page, 17 * 296 + 600, 0));
  await expect
    .poll(() => page.evaluate((sid) => window.__bim!.model().stairs[sid]!.points[1]!.x, id!))
    .toBeGreaterThan(17 * 296 + 300);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await stairs(page)).length).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stairs(page)).length).toBe(1);
});

test('katalog-schodiste 17: přepnutí typu v info boxu změní konstrukci; Kontrola ČSN je dole (připomínka 2026-12-02)', async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id = ''] = await run(page, 'stair.createPreset', {
    storeyId,
    shape: 'straight',
    origin: { x: 0, y: 0 },
  });
  await clickAt(page, 1500, 0);
  await expect(page.getByTestId('stair-quick-structure')).toContainText('Monolitické');
  const types = await page.evaluate(() => Object.values(window.__bim!.model().stairTypes));
  const side = types.find((t) => t.structure === 'stringers')!;
  await page.getByTestId('stair-quick-type').selectOption(side.id);
  await expect
    .poll(() => page.evaluate((sid) => window.__bim!.model().stairs[sid]?.typeId, id))
    .toBe(side.id);
  await expect(page.getByTestId('stair-quick-structure')).toContainText('S bočními schodnicemi');
  // Kontrola ČSN je poslední sekce info boxu schodiště.
  const last = await page.getByTestId('stair-selected').evaluate((el) => {
    const secs = [...el.querySelectorAll('section.ib-section')];
    return secs[secs.length - 1]?.getAttribute('data-testid');
  });
  expect(last).toBe('stair-checks');
});
