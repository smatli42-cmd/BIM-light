// Prohlížečové testy půdorysných značek oken podle vzoru uživatele 2026-12-10 (STAV-okna-dvere, akceptační
// list „Značky oken“ 7 a 8): šipky přehození u vybraného okna, editor – štulp, bezrámové, parapety a náhled.
import { expect, test } from './base.ts';
import { clickAt, clickPx, model, selection } from './helpers.ts';

type Page = Parameters<typeof clickAt>[0];

/** Ukázka okna-znacky, výřez 0,4 px na mm se středem v bodě (x, y) modelu. */
async function openAt(page: Page, x: number, y: number) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=okna-znacky');
  await page.waitForFunction(() => !!window.__bim);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  await page.evaluate(() => window.__bim!.setView(0.4, 0, 0));
  const p = await page.evaluate(([a, b]) => window.__bim!.toPage(a, b), [x, y] as const);
  const [ox, oy] = [Math.round(c.x + c.width / 2 - p.x), Math.round(c.y + c.height / 2 - p.y)];
  await page.evaluate(([a, b]) => window.__bim!.setView(0.4, a, b), [ox, oy] as const);
}

const fillOf = async (page: Page, id: string) => (await model(page)).openings[id]!.fill!;
const flip = async (page: Page, what: 'side' | 'hand') => {
  const g = (await page.evaluate(() => window.__bim!.flips())).find((f) => f.what === what)!;
  await clickPx(page, g.at);
};

test('značky oken 7 (pokyn uživatele 2026-12-10): vybrané okno má dvě šipky – vně / uvnitř a levé / pravé', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const [id] = (await selection(page)).openings;
  expect(id).toBeTruthy();
  expect((await page.evaluate(() => window.__bim!.flips())).map((f) => f.what)).toEqual(['side', 'hand']);
  const before = await fillOf(page, id!);
  await flip(page, 'side');
  await expect.poll(async () => (await fillOf(page, id!)).openSide).not.toBe(before.openSide);
  expect((await fillOf(page, id!)).mirror ?? false).toBe(before.mirror ?? false);
  await flip(page, 'hand');
  await expect.poll(async () => (await fillOf(page, id!)).mirror ?? false).toBe(!(before.mirror ?? false));
  // Ctrl+Z vrátí jen poslední přehození.
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await fillOf(page, id!)).mirror ?? false).toBe(before.mirror ?? false);
});

test('značky oken 8 (pokyn uživatele 2026-12-10): editor – náhled půdorysné značky, bezrámové, štulp, přesah parapetu do stran', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const preview = page.getByTestId('window-plan-preview');
  await expect(preview.locator('svg')).toBeVisible();
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const svg0 = await preview.innerHTML();
  await page.getByTestId('we-frameless').check();
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.frameless).toBe(true);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg0);
  const svg1 = await preview.innerHTML();
  await page.getByTestId('we-tool-stulp').click();
  await page.getByTestId('window-panel-root').click();
  await expect
    .poll(async () => {
      const g = (await model(page)).windowTypes[typeId]!.grid;
      return g.kind === 'split' ? g.bar : 'pole';
    })
    .toBe(0);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg1);
  // Přesah vnějšího parapetu do stran (připomínka uživatele 2026-12-10), výchozí 20 mm.
  const svg2 = await preview.innerHTML();
  const side = page.getByTestId('we-sill-outer-side');
  await expect(side).toHaveValue('20');
  await side.fill('80');
  await side.press('Enter');
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.sills.outer.side).toBe(80);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg2);
});

test('značky oken 9 (připomínka uživatele 2026-12-10): ostění v editoru okna – výchozí ozub a náhled značky', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const preview = page.getByTestId('window-plan-preview');
  await expect(preview.locator('svg')).toBeVisible();
  const svg0 = await preview.innerHTML();
  await page.getByTestId('we-reveal-exterior').selectOption('rebate');
  await expect
    .poll(async () => (await model(page)).windowTypes[typeId]!.reveals.exterior)
    .toMatchObject({ kind: 'rebate', width: 50, depth: 0 });
  await expect.poll(() => preview.innerHTML()).not.toBe(svg0);
  await expect(page.getByTestId('we-reveal-exterior-depth')).toHaveValue('0');
});

test('značky oken 10 (připomínka uživatele 2026-12-10): vlastnosti okna → editor typů ↔ grafický editor, náhled značky v obou', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const mark = (await model(page)).windowTypes[typeId]!.mark;
  // Upravit typ ve vlastnostech otevře základní editor typů na tomto typu, s náhledem půdorysné značky.
  await page.getByTestId('window-open-types').click();
  const types = page.getByTestId('type-editor-dialog');
  await expect(types).toBeVisible();
  await expect(types.getByTestId(`window-type-${mark}`)).toHaveClass(/active/);
  await expect(types.getByTestId('window-plan-preview').locator('svg')).toBeVisible();
  await expect(page.getByTestId('window-editor')).toHaveCount(0);
  // Do grafického editoru a zpět na týž typ – tlačítkem Editor typů i Hotovo. Obě tlačítka ⇄ jsou na stejném
  // místě dole uprostřed (připomínka uživatele 2026-12-10), aby při přepínání zůstala pod kurzorem.
  const toGraphic = (await types.getByTestId('window-type-open-editor').boundingBox())!;
  await types.getByTestId('window-type-open-editor').click();
  await expect(page.getByTestId('window-editor').getByTestId('window-plan-preview')).toBeVisible();
  await expect(types).toHaveCount(0);
  const toTypes = (await page.getByTestId('window-editor-types').boundingBox())!;
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(toTypes[k] - toGraphic[k]), k).toBeLessThan(2);
  const vp = page.viewportSize()!;
  expect(Math.abs(toTypes.x + toTypes.width / 2 - vp.width / 2)).toBeLessThan(2);
  expect(toTypes.y).toBeGreaterThan(vp.height * 0.8);
  await page.getByTestId('window-editor-types').click();
  await expect(types.getByTestId(`window-type-${mark}`)).toHaveClass(/active/);
  await expect(page.getByTestId('window-editor')).toHaveCount(0);
  await types.getByTestId('window-type-open-editor').click();
  await page.getByTestId('window-editor-done').click();
  await expect(types.getByTestId(`window-type-${mark}`)).toHaveClass(/active/);
});

test('značky oken 11 (připomínka uživatele 2026-12-10): nesymetrické dvoukřídlé okno – tažení štulpu a šířky křídel', async ({
  page,
}) => {
  await openAt(page, 6900, 0);
  await clickAt(page, 6900, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const sizes = async () => {
    const g = (await model(page)).windowTypes[typeId]!.grid;
    return g.kind === 'split' ? g.sizes : null;
  };
  expect(await sizes()).toEqual([null, null]);
  // Grafický editor: štulp (bez sloupku) jde chytit a táhnout doleva; levé křídlo se zúží, pravé dopočte zbytek.
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const preview = page.getByTestId('window-plan-preview');
  const svg0 = await preview.innerHTML();
  const handle = page.getByTestId('window-divider-root-0');
  const box = (await handle.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 60, cy, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await sizes())?.[1]).toBeNull();
  const left = (await sizes())![0] as number;
  expect(left).toBeGreaterThan(150);
  expect(left).toBeLessThan(700);
  await expect.poll(() => preview.innerHTML()).not.toBe(svg0);
  // Základní editor: šířka levého křídla číslem, pravé zbytek.
  await page.getByTestId('window-editor-types').click();
  const types = page.getByTestId('type-editor-dialog');
  await types.getByTestId('split-size-0').fill('400');
  await types.getByTestId('split-size-0').press('Enter');
  await expect.poll(sizes).toEqual([400, null]);
});

test('značky oken 11 (kontrola rozdílu): klik na štulp bez tažení nic nemění; nástroj Sloupek u štulpu dělí pole', async ({
  page,
}) => {
  await openAt(page, 6900, 0);
  await clickAt(page, 6900, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const grid = async () => JSON.stringify((await model(page)).windowTypes[typeId]!.grid);
  await page.getByTestId('window-tab-type').click();
  await page.getByTestId('window-edit').click();
  const g0 = await grid();
  const box = (await page.getByTestId('window-divider-root-0').boundingBox())!;
  // Pomalý klik kousek vedle osy štulpu (v úchopu, bez pohybu): model se nezmění.
  const [px, py] = [box.x + box.width / 2 + 3, box.y + box.height / 2];
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(150);
  expect(await grid()).toBe(g0);
  // Nástroj Sloupek: klik vedle štulpu rozdělí pravé pole dalším sloupkem (úchop klik nespolkne).
  await page.getByRole('button', { name: 'Sloupek', exact: true }).click();
  await page.mouse.click(px, py);
  await expect
    .poll(async () => {
      const g = (await model(page)).windowTypes[typeId]!.grid;
      return g.kind === 'split' ? g.children.map((c) => c.kind) : [];
    })
    .toContain('split');
});
