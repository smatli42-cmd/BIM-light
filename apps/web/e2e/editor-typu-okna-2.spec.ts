// Editor typů – členění okna přímo v náhledu (docs/maketa-editor-typu.md, pravidlo 5; ?flags=editor-typu-okna-2, scéna
// editor-typu-okna-2): nástroje, tah s přichycením, přepis kót dílů, zrcadlový pohled zvenku, klávesy v okně.
import type { GridNode, GridPanel, GridSplit } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';

const M = 'maketa-editor-typu';
const URL2 = './?flags=editor-typu-okna-2&ukazka=editor-typu-okna-2';

const grid = (page: Page, mark: string) =>
  page.evaluate(
    (k) => Object.values(window.__bim!.model().windowTypes).find((t) => t.mark === k)!.grid,
    mark,
  ) as Promise<GridNode>;
const splitOf = async (page: Page, mark: string) => (await grid(page, mark)) as GridSplit;
const openings = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().openings).length);

async function open(page: Page, mark: string) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(URL2);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-types').click();
  await page.getByTestId('type-kind-openings').click();
  await page.getByTestId(`window-type-${mark}`).click();
  const head = page.getByTestId('fp-sec-grid-head');
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
}
const tool = (page: Page, id: string) => page.getByTestId(`grid-tool-${id}`).click();

/** Bod obrazovky v poli: podíl šířky a výšky pole na cestě `path`. */
async function inPanel(page: Page, path: string, fx: number, fy = 0.5) {
  const b = (await page.getByTestId(`grid-panel-${path}`).boundingBox())!;
  return { x: b.x + b.width * fx, y: b.y + b.height * fy };
}
async function clickPanel(page: Page, path: string, fx = 0.5, fy = 0.5) {
  const p = await inPanel(page, path, fx, fy);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
}
/** Chytí dělení a posune ho o `dx`, `dy` px; myš zůstane stisknutá. */
async function drag(page: Page, id: string, dx: number, dy = 0) {
  const b = (await page.getByTestId(`grid-divider-${id}`).boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y + dy / 2);
  await page.mouse.move(x + dx, y + dy);
}
const dims = (page: Page) =>
  page
    .locator('.ts-stage [data-d^="cols cell-"] text')
    .allTextContents()
    .then((t) => t.map((x) => x.replace(/\s/g, '')));

test(`${M} / 5.5: okno 1 → 3 pole nástrojem Sloupek, přichycení, otevírání obrázkem, Zpět po krocích`, async ({
  page,
}) => {
  await open(page, 'O5');
  await tool(page, 'cols');
  const third = await inPanel(page, 'root', 0.34);
  await page.mouse.move(third.x, third.y);
  await expect(page.getByTestId('grid-ghost')).toBeVisible();
  await expect(page.getByTestId('grid-snap')).toHaveText('třetina');
  await page.mouse.click(third.x, third.y);
  expect((await splitOf(page, 'O5')).children).toHaveLength(2);
  // Nástroj zůstává: druhý klik doprostřed zbytku dá tři stejná pole.
  await clickPanel(page, '1', 0.5);
  await expect(page.locator('.tg-panel')).toHaveCount(3);
  const three = (await splitOf(page, 'O5')) as GridSplit;
  expect([three.children.length, three.sizes]).toEqual([3, [null, null, null]]);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('grid-tool-select')).toHaveAttribute('aria-pressed', 'true');
  await clickPanel(page, '0');
  await expect(page.getByTestId('grid-picked')).toHaveAttribute('data-path', '0');
  await page.getByTestId('grid-op-tilt-turn').click();
  await page.getByTestId('grid-hinge-right').click();
  const first = (await splitOf(page, 'O5')).children[0] as GridPanel;
  expect([first.op, first.hinge]).toEqual(['tilt-turn', 'right']);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z');
  expect((await grid(page, 'O5')).kind).toBe('panel');
  await expect(page.getByTestId('window-type-fields')).toBeVisible();
});

test(`${M} / 5.5: tah sloupku se přichytí na osu, C další cíl, číslo + Enter velikost dílu, jeden krok Zpět`, async ({
  page,
}) => {
  await open(page, 'O2');
  await drag(page, 'root-0', 60);
  await expect(page.locator('.tg-overlay.drag')).toBeAttached();
  const live = await dims(page);
  expect(live[0]).not.toBe('750');
  expect((await splitOf(page, 'O2')).sizes[0]).toBeNull();
  // Zpátky k ose okna: značka přichycení.
  const b = (await page.getByTestId('grid-divider-root-0').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2 + 5, b.y + b.height / 2);
  await expect(page.getByTestId('grid-snap')).toHaveText('osa otvoru');
  await page.mouse.move(b.x + 80, b.y + b.height / 2);
  await page.keyboard.type('600');
  await expect(page.getByTestId('grid-typed')).toContainText('600 mm');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  await expect.poll(() => dims(page)).toEqual(['600', '900']);
  await page.keyboard.press('Control+z');
  expect((await splitOf(page, 'O2')).sizes).toEqual([null, null]);
  // Esc tah zruší, okno zůstane otevřené.
  await drag(page, 'root-0', 80);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect((await splitOf(page, 'O2')).sizes).toEqual([null, null]);
  await expect(page.getByTestId('window-type-fields')).toBeVisible();
});

test(`${M} / 5.2 a 5.5: kóta dílu se přepíše v náhledu i v poli stejně, prázdné pole = zbytek`, async ({
  page,
}) => {
  await open(page, 'O2');
  await page.locator('.ts-stage [data-d="cols cell-:0"] text').click({ force: true });
  await page.getByTestId('type-dim-edit').fill('500');
  await expect(page.getByTestId('tf-cell-:0')).toHaveValue('500');
  await page.getByTestId('type-dim-edit').press('Enter');
  await expect.poll(() => dims(page)).toEqual(['500', '1000']);
  // Přepsaný „zbytek“ je přesně zadaný, dopočte se soused.
  await page.getByTestId('tf-cell-:1').fill('700');
  await page.getByTestId('tf-cell-:1').press('Enter');
  await expect.poll(() => dims(page)).toEqual(['800', '700']);
  await page.getByTestId('tf-cell-:1').fill('');
  await page.getByTestId('tf-cell-:1').press('Enter');
  await expect.poll(() => dims(page)).toEqual(['750', '750']);
  await expect(page.getByTestId('tf-cell-:1')).toHaveAttribute('placeholder', 'zbytek');
});

test(`${M} / 5.5: pole pod nadsvětlíkem má v sekci šířku i výšku číslem`, async ({ page }) => {
  await open(page, 'O4');
  await clickPanel(page, '1.0');
  const set = async (id: string, v: string) => {
    await page.getByTestId(id).fill(v);
    await page.getByTestId(id).press('Enter');
  };
  await set('tf-cell-1:0', '600');
  await set('tf-cell-:1', '1300');
  await expect.poll(() => dims(page)).toEqual(expect.arrayContaining(['600', '500', '1300']));
  const g = await splitOf(page, 'O4');
  expect(g.dir).toBe('rows');
  await page.keyboard.press('Control+z');
  await expect.poll(() => dims(page)).toEqual(expect.arrayContaining(['600', '520', '1280']));
});

test(`${M} / 5.5: pohled zvenku je zrcadlový – výběr, tah i číslo platí pro to, co je vidět`, async ({
  page,
}) => {
  await open(page, 'O3');
  await page.getByTestId('type-side-outside').click();
  await expect(page.getByTestId('type-preview')).toHaveAttribute('data-side', 'outside');
  // Levé pole na obrazovce je v typu druhé.
  const left = (await page.getByTestId('grid-panel-1').boundingBox())!;
  const right = (await page.getByTestId('grid-panel-0').boundingBox())!;
  expect(left.x).toBeLessThan(right.x);
  await drag(page, 'root-0', -40);
  await page.keyboard.type('500');
  await page.keyboard.press('Enter');
  await page.mouse.up();
  await expect.poll(() => dims(page)).toEqual(['500', '1000']);
  const after = (await page.getByTestId('grid-panel-1').boundingBox())!;
  expect(after.width).toBeLessThan(left.width);
  // Zevnitř totéž okno: užší pole je vpravo.
  await page.getByTestId('type-side-inside').click();
  await expect.poll(() => dims(page)).toEqual(['1000', '500']);
});

test(`${M} / 5.5: dveře s nadsvětlíkem příčkou, Delete zruší dělení a nesmaže nic v půdorysu`, async ({
  page,
}) => {
  await open(page, 'D2');
  const before = await openings(page);
  await tool(page, 'rows');
  await clickPanel(page, 'root', 0.5, 0.25);
  const s = await splitOf(page, 'D2');
  expect(s.dir).toBe('rows');
  await page.keyboard.press('Escape');
  await clickPanel(page, '0');
  await page.getByTestId('grid-op-fixed').click();
  await page.getByTestId('grid-fill-glass').click();
  expect(((await splitOf(page, 'D2')).children[0] as GridPanel).fill).toBe('glass');
  await clickPanel(page, '1');
  await page.keyboard.press('Delete');
  expect((await grid(page, 'D2')).kind).toBe('panel');
  expect(await openings(page)).toBe(before);
});

test(`${M} / 5.5: střešní okno a převzetí členění; štulp, zrušení celého členění`, async ({ page }) => {
  await open(page, 'O9');
  await expect(page.getByTestId('grid-op-slide')).toHaveCount(0);
  await expect(page.getByTestId('type-side-outside')).toHaveText('pohled kolmo na střechu, zevnitř');
  await page.getByTestId('grid-op-top-hung').click();
  expect(((await grid(page, 'O9')) as GridPanel).op).toBe('top-hung');
  await page.getByTestId('window-type-O1').click();
  await tool(page, 'stulp');
  await clickPanel(page, 'root', 0.5);
  expect((await splitOf(page, 'O1')).bar).toBe(0);
  await page.getByTestId('grid-copy').click();
  await page.getByTestId('grid-copy-O4').click();
  await expect(page.locator('.tg-panel')).toHaveCount(4);
  await page.getByTestId('grid-reset').click();
  await expect(page.locator('.tg-panel')).toHaveCount(1);
});

test(`${M} / 2: 3D pohled se myší otáčí, kolečko přibližuje, dvojklik vrátí výchozí pohled`, async ({
  page,
}) => {
  await open(page, 'O2');
  await page.getByTestId('type-view-d3').click();
  const svg = () => page.locator('.ts-stage .fp-figure').innerHTML();
  const start = await svg();
  const b = (await page.locator('.ts-stage').boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 90, b.y + b.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  await expect.poll(svg).not.toBe(start);
  await page.mouse.wheel(0, -200);
  await expect(page.locator('.ts-stage .fp-figure')).toHaveAttribute('style', /scale/);
  await page.mouse.dblclick(b.x + 8, b.y + 8);
  await expect(page.locator('.ts-stage .fp-figure')).not.toHaveAttribute('style', /scale/);
});
