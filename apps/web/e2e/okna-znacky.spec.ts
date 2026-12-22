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

/** Vybrané okno → Ctrl+T: Editor typů na sekci Členění. */
async function editGrid(page: Page) {
  await page.keyboard.press('Control+t');
  await expect(page.getByTestId('grid-tool-cols')).toBeVisible();
}
const view = (page: Page, id: 'el' | 'pl') => page.getByTestId(`type-view-${id}`).click();
const drawing = (page: Page) => page.locator('.ts-stage .fp-figure').innerHTML();
async function open(page: Page, id: string) {
  const head = page.getByTestId(`fp-sec-${id}-head`);
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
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
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  await editGrid(page);
  await open(page, 'place');
  await view(page, 'pl');
  const svg0 = await drawing(page);
  await page.getByTestId('tf-frameless').check();
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.frameless).toBe(true);
  await expect.poll(() => drawing(page)).not.toBe(svg0);
  await open(page, 'grid');
  await view(page, 'el');
  await page.getByTestId('grid-tool-stulp').click();
  await page.getByTestId('grid-panel-root').click();
  await expect
    .poll(async () => {
      const g = (await model(page)).windowTypes[typeId]!.grid;
      return g.kind === 'split' ? g.bar : 'pole';
    })
    .toBe(0);
  // Přesah vnějšího parapetu do stran (připomínka uživatele 2026-12-10), výchozí 20 mm.
  await open(page, 'sills');
  await view(page, 'pl');
  const svg2 = await drawing(page);
  const side = page.getByTestId('tf-sillOutSide');
  await expect(side).toHaveValue('20');
  await side.fill('80');
  await side.press('Enter');
  await expect.poll(async () => (await model(page)).windowTypes[typeId]!.sills.outer.side).toBe(80);
  await expect.poll(() => drawing(page)).not.toBe(svg2);
});

test('značky oken 9 (připomínka uživatele 2026-12-10): ostění v editoru okna – výchozí ozub a náhled značky', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  await editGrid(page);
  await open(page, 'place');
  await view(page, 'pl');
  const svg0 = await drawing(page);
  await page.getByTestId('tf-revex-rebate').click();
  await expect
    .poll(async () => (await model(page)).windowTypes[typeId]!.reveals.exterior)
    .toMatchObject({ kind: 'rebate', width: 50, depth: 0 });
  await expect.poll(() => drawing(page)).not.toBe(svg0);
  await expect(page.getByTestId('tf-revExD')).toHaveValue('0');
});

test('značky oken 10 (připomínka uživatele 2026-12-10): vlastnosti okna → Editor typů s půdorysem značky, Ctrl+T rovnou na členění', async ({
  page,
}) => {
  await openAt(page, 4300, 0);
  await clickAt(page, 4300, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const mark = (await model(page)).windowTypes[typeId]!.mark;
  // Upravit typ ve vlastnostech otevře editor typů na tomto typu; půdorys je jedna ze záložek náhledu.
  await open(page, 'type');
  await page.getByTestId('window-open-types').click();
  const types = page.getByTestId('type-editor-dialog');
  await expect(types).toBeVisible();
  const row = types.getByTestId(`window-type-${mark}`);
  await expect(row).toHaveAttribute('aria-current', 'true');
  await view(page, 'pl');
  await expect(types.getByTestId('type-preview')).toHaveAttribute('data-view', 'pl');
  await page.getByTestId('type-editor-close').click();
  await editGrid(page);
  await expect(row).toHaveAttribute('aria-current', 'true');
  await expect(types.getByTestId('type-preview')).toHaveAttribute('data-view', 'el');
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
  // Štulp (bez sloupku) jde chytit a táhnout doleva; levé křídlo se zúží, pravé dopočte zbytek.
  await editGrid(page);
  await view(page, 'pl');
  const svg0 = await drawing(page);
  await view(page, 'el');
  const handle = page.getByTestId('grid-divider-root-0');
  const box = (await handle.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 60, cy, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await sizes())?.[1]).toBeNull();
  await expect.poll(async () => (await sizes())?.[0]).toBeGreaterThan(150);
  expect((await sizes())![0]).toBeLessThan(700);
  await view(page, 'pl');
  await expect.poll(() => drawing(page)).not.toBe(svg0);
  // Šířka levého křídla číslem, pravé zbytek.
  await page.getByTestId('tf-cell-:0').fill('400');
  await page.getByTestId('tf-cell-:0').press('Enter');
  // Číslo je kóta: krajní díl od okraje otvoru, v datech od rámu (Rozhodl Code 18, editor-typu-okna).
  await expect(page.getByTestId('tf-cell-:0')).toHaveValue('400');
  await expect.poll(async () => (await sizes())?.[0]).toBe(350);
  expect((await sizes())![1]).toBeNull();
});

test('značky oken 11 (kontrola rozdílu): klik na štulp bez tažení nic nemění; nástroj Sloupek u štulpu dělí pole', async ({
  page,
}) => {
  await openAt(page, 6900, 0);
  await clickAt(page, 6900, 0);
  const typeId = (await fillOf(page, (await selection(page)).openings[0]!)).typeId;
  const grid = async () => JSON.stringify((await model(page)).windowTypes[typeId]!.grid);
  await editGrid(page);
  const g0 = await grid();
  const box = (await page.getByTestId('grid-divider-root-0').boundingBox())!;
  // Pomalý klik kousek vedle osy štulpu (v úchopu, bez pohybu): model se nezmění.
  const [px, py] = [box.x + box.width / 2 + 3, box.y + box.height / 2];
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.waitForTimeout(150);
  expect(await grid()).toBe(g0);
  // Nástroj Sloupek: klik vedle štulpu rozdělí pravé pole dalším sloupkem (úchop klik nespolkne).
  await page.getByTestId('grid-tool-cols').click();
  const right = (await page.getByTestId('grid-panel-1').boundingBox())!;
  await page.mouse.move(right.x + right.width / 2, py);
  await page.mouse.click(right.x + right.width / 2, py);
  await expect
    .poll(async () => {
      const g = (await model(page)).windowTypes[typeId]!.grid;
      return g.kind === 'split' ? g.children.map((c) => c.kind) : [];
    })
    .toContain('split');
});
