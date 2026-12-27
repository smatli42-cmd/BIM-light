// S2 sestava ve skupině (docs/navrh-skupina-sestava.md 3.5, 3.9) v ukázce sestava-ve-skupine: klik myší
// vybere skupinu, Tab sestavu, řádek seznamu Prvky skupiny sestavu; Ctrl+klik dvou sestav a Ctrl+G = skupina
// (pokyn uživatele 2026-12-21), sloučení a přidání skříně jen v editoru nábytku; případ uživatele se 4 skříněmi.
// Klikání jde přes page.mouse; test kontroluje i to, co je vidět: modré zvýraznění výběru v kresbě a info box.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'navrh-skupina-sestava S2';
const at = (page: Page, x: number, y: number) =>
  page.evaluate(([px, py]) => window.__bim!.toPage(px!, py!), [x, y]);

async function clickModel(page: Page, x: number, y: number, key?: 'Control') {
  const p = await at(page, x, y);
  if (key) await page.keyboard.down(key);
  await page.mouse.click(p.x, p.y);
  if (key) await page.keyboard.up(key);
}

type Box = readonly [number, number, number, number];

/** Počet modrých pixelů výběru (overlay SELECT #1565c0) na plátně půdorysu v obdélníku modelu [x0, y0, x1, y1] mm. */
async function blue(page: Page, [x0, y0, x1, y1]: Box) {
  const p = await at(page, x0, y1);
  const q = await at(page, x1, y0);
  return page.evaluate(
    ([px0, py0, px1, py1]) => {
      const c = document.querySelector<HTMLCanvasElement>('[data-testid="drawing-canvas"]')!;
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      const x = Math.round((px0 - r.left) * k);
      const y = Math.round((py0 - r.top) * k);
      const w = Math.max(1, Math.round((px1 - px0) * k));
      const h = Math.max(1, Math.round((py1 - py0) * k));
      const d = c.getContext('2d')!.getImageData(x, y, w, h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 2]! > d[i]! + 90 && d[i + 3]! > 100) n++;
      return n;
    },
    [p.x, p.y, q.x, q.y] as const,
  );
}

/** Tab nad bodem, dokud stavový řádek neukáže hledaný kandidát. */
async function tabTo(page: Page, text: RegExp) {
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    if (text.test((await page.getByTestId('hint').textContent()) ?? '')) return;
  }
  throw new Error(`Tab nenašel ${text}`);
}

const assemblies = (page: Page) =>
  page.evaluate(() => Object.keys(window.__bim!.model().furnitureAssemblies).length);

// Kuchyňka: skříňky 0–1800 × 0–560, stěna y = 710; kopie o 4000 vpravo; sestavy Levá 9000–10200 a Pravá
// 10200–11400.
const CAB = [300, 280] as const;
/** Obdélníky kolem kresby: skříňky Kuchyňky (bez zadní hrany u stěny), stěna (líc 860 a čela), kopie, Levá, Pravá. */
const CABS: Box = [-100, -100, 1900, 500];
// Jen levý konec stěny: uprostřed sestavy vede ke stěně modrá dočasná kóta (schváleno 2026-12-22).
const WALL: Box = [-400, 620, 300, 920];
const COPY: Box = [3600, -100, 6200, 920];
const LEFT: Box = [8900, -100, 10150, 500];
const RIGHT: Box = [10250, -100, 11500, 500];

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&ukazka=sestava-ve-skupine');
  await page.evaluate(() => window.__bim!.setView(0.08, 300, 500));
});

test(`${T}: klik na skříňku vybere celou Kuchyňku, v seznamu je sestava jedním řádkem`, async ({ page }) => {
  await clickModel(page, ...CAB);
  await expect(page.getByTestId('group-name')).toHaveValue('Kuchyňka');
  const rows = page.getByTestId('group-member');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: /^Nábytková sestava A\d+ Linka/ })).toHaveCount(1);
  expect(await blue(page, WALL)).toBeGreaterThan(0);
  expect(await blue(page, CABS)).toBeGreaterThan(0);
  expect(await blue(page, COPY)).toBe(0);
});

test(`${T}: Tab nad skříňkou vybere sestavu ve skupině, Esc vrátí skupinu`, async ({ page }) => {
  const p = await at(page, ...CAB);
  await page.mouse.move(p.x, p.y);
  await tabTo(page, /Nábytková sestava „A\d+ Linka“/);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByTestId('assembly-editor-open')).toBeVisible();
  await expect(page.getByTestId('group-back')).toContainText('Kuchyňka');
  expect(await blue(page, CABS)).toBeGreaterThan(0);
  expect(await blue(page, WALL)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('group-name')).toHaveValue('Kuchyňka');
  expect(await blue(page, WALL)).toBeGreaterThan(0);
});

test(`${T}: řádek sestavy v Prvky skupiny vybere celou sestavu`, async ({ page }) => {
  await clickModel(page, ...CAB);
  await page
    .getByTestId('group-member')
    .filter({ hasText: /^Nábytková sestava/ })
    .click();
  await expect(page.getByTestId('assembly-editor-open')).toBeVisible();
  await expect(page.getByTestId('group-back')).toContainText('Kuchyňka');
  expect(await blue(page, CABS)).toBeGreaterThan(0);
  expect(await blue(page, WALL)).toBe(0);
});

const groupCount = (page: Page) => page.evaluate(() => Object.keys(window.__bim!.model().groups).length);

test(`${T} 3.1 (pokyn 2026-12-21): Ctrl+klik na dvě sestavy a Ctrl+G = skupina, sestavy do ní jdou celé`, async ({
  page,
}) => {
  // Sestavy Levá a Pravá leží vpravo od Kuchyněk – pohled se posune, ať jsou na plátně.
  await page.evaluate(() => window.__bim!.setView(0.08, -600, 500));
  const [na, ng] = [await assemblies(page), await groupCount(page)];
  await clickModel(page, 9300, 280);
  await clickModel(page, 10500, 280, 'Control');
  expect(await blue(page, LEFT)).toBeGreaterThan(0);
  expect(await blue(page, RIGHT)).toBeGreaterThan(0);
  await page.keyboard.press('Control+g');
  await expect(page.getByTestId('group-dialog-assembly')).toContainText(
    /vznikne skupina, nábytkové sestavy A\d+, A\d+ do ní půjdou celé/,
  );
  await page.getByTestId('group-dialog-ok').click();
  await expect.poll(() => groupCount(page)).toBe(ng + 1);
  expect(await assemblies(page)).toBe(na);
});

test(`${T} 3.6 (pokyn 2026-12-21): v editoru nábytku Připojit sestavu a Skříň z půdorysu`, async ({
  page,
}) => {
  await page.evaluate(() => window.__bim!.setView(0.08, -600, 500));
  const before = await assemblies(page);
  await clickModel(page, 9300, 280);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('cm-title')).toContainText('Levá');
  await page.getByTestId('cm-group-kusy').click();
  await page.getByTestId('cm-fn-sloucitS').click();
  await page.getByTestId('cm-page').getByRole('button', { name: /Pravá/ }).click();
  await expect.poll(() => assemblies(page)).toBe(before - 1);
  const members = () =>
    page.evaluate(
      () =>
        Object.values(window.__bim!.model().furnitureAssemblies).find((a) => a.name === 'Levá')?.memberIds
          .length,
    );
  expect(await members()).toBe(4);
  await page.getByTestId('cm-back').click();
  await page.getByTestId('cm-fn-existS').click();
  await page.locator('[data-testid^="asm-join-"]:not([data-testid="asm-join-pick"])').first().click();
  await expect.poll(members).toBe(5);
});

test(`${T}: sestava a stěna se spojí tlačítkem Seskupit v panelu výběru, Enter potvrdí okno`, async ({
  page,
}) => {
  await page.evaluate(() => window.__bim!.setView(0.08, -600, 500));
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('wall.create', {
      storeyId: h.storeyId(),
      typeId: h.typeId('Zdivo 300'),
      path: { kind: 'line', start: { x: 8900, y: 900 }, end: { x: 10200, y: 900 } },
    });
  });
  const before = await groupCount(page);
  await clickModel(page, 9300, 280);
  await clickModel(page, 9600, 900, 'Control');
  const btn = page.getByTestId('group-do');
  await expect(btn).toContainText('Seskupit');
  await btn.click();
  await expect(page.getByTestId('group-dialog')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('group-dialog')).toHaveCount(0);
  await expect.poll(() => groupCount(page)).toBe(before + 1);
});

test(`${T} 3.1 (případ uživatele 2026-12-21): 4 volné skříně → sestava ze dvou → sestava + 2 skříně = skupina`, async ({
  page,
}) => {
  await page.evaluate(() => window.__bim!.setView(0.08, -600, 500));
  const [na, ng] = [await assemblies(page), await groupCount(page)];
  await clickModel(page, 13300, 280);
  await clickModel(page, 13900, 280, 'Control');
  const btn = page.getByTestId('group-do');
  await expect(btn).toContainText('Seskupit (N. sestava)');
  await btn.click();
  await expect(page.getByTestId('group-dialog-name')).toHaveValue('Nábytková sestava');
  await page.getByTestId('group-dialog-ok').click();
  await expect.poll(() => assemblies(page)).toBe(na + 1);
  await page.keyboard.press('Escape');
  await clickModel(page, 13300, 280);
  await clickModel(page, 14500, 280, 'Control');
  await clickModel(page, 15100, 280, 'Control');
  await expect(btn).toHaveText(/^Seskupit do skupiny\s*Ctrl\+G$/);
  await btn.click();
  await expect(page.getByTestId('group-dialog-assembly')).toContainText(/volné skříně \(2\) jako prvky/);
  await page.getByTestId('group-dialog-ok').click();
  await expect.poll(() => groupCount(page)).toBe(ng + 1);
  expect(await assemblies(page)).toBe(na + 1);
});
