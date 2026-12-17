// Prohlížečový test: okno editoru skříně podle schválené makety (R7 A, ?flags=rozhrani-editory) – paleta vlevo,
// záhlaví, velká kresba s kótami, malé pohledy a spodní lišta; kresba zůstala ovladatelná myší.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';

const T = 'navrh-revize-rozhrani / R7 A okno';

/** Skříň dvě přihrádky (police | zásuvky), natočená o `angle`, otevřená v editoru. */
async function openEditor(page: Page, angle = 0) {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=rozhrani-editory');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 1800, height: 2200, depth: 600, angle };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols', count: 2 });
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [0], front: 'doors', shelves: 3 });
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [1], front: 'drawers', drawers: 3 });
  await clickAt(page, angle ? -300 : 900, angle ? 900 : 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-pic')).toBeVisible();
  return id as string;
}

const main = (page: Page) => page.getByTestId('cab-editor-main');
/** Údaj plátna pro testy (čeká, až se plátno vykreslí). */
async function data<V>(page: Page, key: string): Promise<V> {
  await expect(main(page)).toHaveAttribute(`data-${key}`, /./);
  return JSON.parse((await main(page).getAttribute(`data-${key}`))!) as V;
}

/** Bod čela (mm vlastní soustavy skříně) na stránce. */
async function frontPoint(page: Page, x: number, z: number) {
  const [x0, y0, x1, y1] = await data<[number, number, number, number]>(page, 'local');
  const box = (await main(page).boundingBox())!;
  return {
    x: box.x + x0 + ((x1 - x0) * x) / 1000,
    y: box.y + y0 + ((y1 - y0) * z) / 1000,
  };
}

async function clickFront(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.click(p.x, p.y);
}

/** Klik na číslo kóty s hodnotou `value`. */
async function clickDim(page: Page, value: number) {
  const hit = (await data<number[][]>(page, 'dims')).find((d) => d[2] === value)!;
  const box = (await main(page).boundingBox())!;
  await page.mouse.click(box.x + hit[0]!, box.y + hit[1]!);
}

test(`${T}: paleta Vnitřek / Čela / Dílce místo nástrojů půdorysu, bez posouvání; nástroje upravují skříň`, async ({
  page,
}) => {
  await openEditor(page);
  const palette = page.getByTestId('cab-palette');
  await expect(palette).toContainText(/Vnitřek.*Čela.*Dílce/s);
  await expect(page.getByTestId('tool-wall')).toHaveCount(0);
  const fits = () => palette.evaluate((e) => e.scrollHeight <= e.clientHeight + 1);
  expect(await fits()).toBe(true);
  await clickFront(page, 400, 1000);
  await page.getByTestId('tb-split-rows').click();
  await expect(page.getByTestId('cp-sum-vnitrek')).toContainText('3 přihrádky');
  await page.getByTestId('undo').click();
  await page.getByTestId('pal-tb-doors').click();
  await page.getByTestId('tb-door-right').click();
  await expect(page.getByTestId('cp-sum-cela')).toContainText('pant vpravo');
  // Nízké okno: příbuzné nástroje se sloučí, paleta se pořád neposouvá.
  await page.setViewportSize({ width: 1366, height: 520 });
  await expect(page.getByTestId('pal-dilce')).toBeVisible();
  expect(await fits()).toBe(true);
  await page.getByRole('tab', { name: /1\.NP/ }).first().click();
  await expect(palette).toHaveCount(0);
});

test(`${T}: záhlaví a kresba podle otevřené skupiny; klik na přihrádku otevře Čela`, async ({ page }) => {
  await openEditor(page);
  const title = page.getByTestId('cab-editor-title');
  await expect(title).toHaveText('Čelo');
  await page.getByTestId('cp-row-vnitrek').click();
  await expect(title).toHaveText('Čelo bez dvířek');
  await clickFront(page, 1300, 1800);
  await expect(page.getByTestId('cp-group-vnitrek')).toContainText('přihrádka 2 z 2');
  await page.getByTestId('cp-row-sokl').click();
  await expect(title).toHaveText('Čelo');
  await clickFront(page, 400, 1000);
  await expect(page.getByTestId('cp-group-cela')).toHaveClass(/open/);
  await expect(page.getByTestId('cp-group-cela')).toContainText('přihrádka 1 z 2');
});

test(`${T}: malé pohledy se klikem prohodí s velkým; natočená skříň má v půdorysu čelo dole`, async ({
  page,
}) => {
  await openEditor(page, 90);
  const pic = page.getByTestId('cab-editor-pic');
  await page.getByTestId('cab-editor-small-section').click();
  await expect(page.getByTestId('cab-editor-title')).toHaveText('Řez');
  await expect(pic).toHaveAttribute('aria-label', /^Řez/);
  await expect(pic.locator('.d-cut2')).toHaveCount(3);
  await page.getByTestId('cab-editor-small-plan').click();
  await expect(pic).toHaveAttribute('aria-label', /^Půdorys/);
  // Skříň 1800 × 600 leží naležato, i když v domě stojí natočená o 90°.
  const out = (await pic.locator('.d-out').boundingBox())!;
  expect(out.width / out.height).toBeCloseTo(3, 1);
  await clickDim(page, 600);
  await page.getByTestId('cab-dim-input').fill('550');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cp-sum-rozmery')).toHaveText('1800 × 2200 × 550');
  // Čára řezu jde dál posunout tahem.
  const [cx, cy] = await data<[number, number]>(page, 'cut');
  const box = (await main(page).boundingBox())!;
  await page.mouse.move(box.x + cx, box.y + cy);
  await page.mouse.down();
  await page.mouse.move(box.x + cx + 120, box.y + cy, { steps: 4 });
  await page.mouse.up();
  expect((await data<[number, number]>(page, 'cut'))[0]).toBeGreaterThan(cx + 80);
  await page.getByTestId('cab-editor-small-3d').click();
  await expect(page.getByTestId('cab-editor-main-3d')).toBeVisible();
});

test(`${T}: kóta kresby jde přepsat, příčka táhnout a vlastní kóta přidat`, async ({ page }) => {
  await openEditor(page);
  await clickDim(page, 1800);
  await page.getByTestId('cab-dim-input').fill('1500');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cp-sum-rozmery')).toHaveText('1500 × 2200 × 600');
  // Kresba se novému rozměru přizpůsobila: kóta 1500 je v okně.
  await expect.poll(async () => (await data<number[][]>(page, 'dims')).some((d) => d[2] === 1500)).toBe(true);
  const spans = () => page.locator('.cab-pic .d-dt').allTextContents();
  const before = await spans();
  await page.getByTestId('cp-row-vnitrek').click();
  const a = await frontPoint(page, 750, 400);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 40, a.y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await spans()).join()).not.toBe(before.join());
  await page.getByTestId('undo').click();
  await page.getByTestId('pal-tb-dim').click();
  await page.getByTestId('tb-dim').click();
  await expect(page.getByTestId('hint')).toContainText('body kóty');
  await clickFront(page, 0, 0);
  await clickFront(page, 0, 2200);
  await clickFront(page, -300, 1400);
  await expect
    .poll(async () => (await data<number[][]>(page, 'dims')).filter((d) => d[2] === 2200).length)
    .toBe(2);
});

test(`${T}: spodní lišta, záložka a příkazy patří skříni`, async ({ page }) => {
  await openEditor(page);
  const bar = page.getByTestId('bottombar');
  await expect(bar).toContainText('krok vyp.');
  await expect(page.getByTestId('hint')).toHaveText('Klikni na přihrádku nebo dílec.');
  await expect(bar.getByTestId('combo-menu')).toHaveCount(0);
  const zoom = page.getByTestId('zoom-menu');
  const was = await zoom.textContent();
  await bar.getByLabel('Přiblížit').click();
  await expect(zoom).not.toHaveText(was ?? '');
  await zoom.click();
  await page.getByTestId('zoom-all').click();
  await expect(zoom).toHaveText(was ?? '');
  const p = await frontPoint(page, 900, 1100);
  await page.mouse.move(p.x, p.y);
  await expect(page.getByTestId('cab-xy')).toHaveText(/^X (89\d|90\d) Y 1\s(09|10)\d$/);
  await expect(page.getByRole('tab', { name: /^Skříň / })).toBeVisible();
  await expect(page.getByTestId('set-open')).toHaveCount(0);
  await expect(page.getByTestId('cmd-move')).toBeDisabled();
  await expect(page.getByTestId('cmd-align')).toBeDisabled();
  await page.getByTestId('cab-editor-more').click();
  await page.getByTestId('cab-editor-parts-open').click();
  await expect(page.getByTestId('cab-editor-parts')).toBeVisible();
  await page.getByTestId('cab-parts-toggle').click();
  await expect(page.getByTestId('cab-editor-parts')).toHaveCount(0);
});

test(`${T}: ve dvou oknech vedle sebe zůstane velká kresba, ustoupí malé pohledy`, async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('layout-2').click();
  await expect(page.locator('.cab-thumbs')).toBeHidden();
  await expect(page.getByTestId('cab-editor-more')).toBeVisible();
  expect((await page.getByTestId('cab-stage').boundingBox())!.width).toBeGreaterThan(140);
});

test(`${T}: lišta přiblíží aktivní okno, i když obě ukazují tutéž skříň`, async ({ page }) => {
  await openEditor(page);
  await page.getByTestId('layout-2').click();
  // Druhé okno dostane tutéž skříň, aktivní zůstane první.
  await page.locator('[data-testid="window-passive"]').click({ position: { x: 40, y: 300 } });
  await page.evaluate(() => window.__bim!.setView(0.1, 100, 400));
  await clickAt(page, 900, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-stage')).toHaveCount(2);
  await page
    .getByTestId('cab-stage')
    .first()
    .click({ position: { x: 4, y: 4 } });
  const width = (n: number) => page.getByTestId('cab-editor-pic').nth(n).locator('.d-out').boundingBox();
  const [a, b] = [(await width(0))!.width, (await width(1))!.width];
  await page.getByTestId('bottombar').getByLabel('Přiblížit').click();
  await expect.poll(async () => (await width(0))!.width).toBeGreaterThan(a * 1.2);
  expect((await width(1))!.width).toBeCloseTo(b, 0);
});

test(`${T}: vybranému dílci jde v panelu dát dekor (dřív lišta editoru)`, async ({ page }) => {
  await openEditor(page);
  await clickFront(page, 400, 1000);
  await clickFront(page, 400, 1000);
  await expect(page.getByTestId('cp-back')).toBeVisible();
  const decors = () =>
    page.evaluate(() => JSON.stringify(Object.values(window.__bim!.model().cabinets)[0]!.boards));
  const before = await decors();
  await page.getByTestId('tb-palette').locator('.cab-swatch').first().click();
  expect(await decors()).not.toBe(before);
});

test(`${T}: bez přepínače zůstává dosavadní editor`, async ({ page }) => {
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 1800, height: 2200, depth: 600 };
  await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size });
  await clickAt(page, 900, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-tab-front')).toBeVisible();
  await expect(page.getByTestId('cab-palette')).toHaveCount(0);
  await expect(page.getByTestId('set-open')).toBeVisible();
});
