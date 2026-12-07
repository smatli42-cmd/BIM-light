// Prohlížečové testy připomínek k výkresu obkladu (2026-12-07): A rozpiska úprav se vzorky pod výkresem,
// B posun počátku spárořezu (úchyt, nápověda, Posunout počátek ve výkresu i v půdorysu).
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

interface LegendRow {
  mark: string;
  name: string;
  format: string | null;
  whole: number | null;
}
interface Elevation {
  id: string;
  name: string;
  face: string | null;
  narrowCuts: boolean;
  legend: LegendRow[];
}

const list = (page: Page) =>
  page.evaluate(() => window.__bim!.query('roomElevation.list', {}) as unknown) as Promise<Elevation[]>;

test('připomínky výkres obkladu A: rozpiska se vzorky v okně, velikost vzorku příkazem', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rozpiska-obkladu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const full = (await list(page)).find((e) => e.face === null)!;
  // Osmý řádek = úprava stropu (strop se kreslí vždy – rozhodnutí uživatele 2026-12-07 / D).
  expect(full.legend.map((r) => r.mark)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  expect(full.legend.find((r) => r.name === 'Mozaika 50×50 modrá')!.format).toBe('50×50');
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const before = Number(await canvas.getAttribute('data-primitives'));
  await page.evaluate(() => window.__bim!.run('display.setPaperSizes', { paperSizes: { legendSwatch: 12 } }));
  // Větší čtvereček = víc spár ve vzorku; kresba se přepočítá bez chyby.
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(before);
});

interface OriginPts {
  origin: { x: number; y: number };
  cross: { x: number; y: number };
  box: { u0: number; v0: number };
}

/** Bod výkresu (mm) na stránce podle data-view plátna výkresu. */
async function onCanvas(page: Page, x: number, y: number) {
  const c = page.getByTestId('elevation-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

test('připomínky výkres obkladu B: úchyt s nápovědou, Posunout počátek → klik na roh stěny, Ctrl+Z', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pocatek-sparorezu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  type Panel = {
    mark: string;
    wallId?: string;
    side?: string;
    x0: number;
    origins: { at: { x: number; y: number } }[];
  };
  const all = (await page.evaluate(() => window.__bim!.query('roomElevation.list', {}))) as {
    id: string;
    name: string;
    face: string | null;
    roomId: string;
    panels: Panel[];
  }[];
  const full = all.find((e) => e.face === null)!;
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const a = full.panels.find((p) => p.mark === 'A' && p.origins.length)!;
  const where = { roomId: full.roomId, place: 'wall', wallId: a.wallId, side: a.side };
  const pts = () =>
    page.evaluate((w) => window.__bim!.query('covering.originPoints', w), where) as Promise<OriginPts[]>;
  // Nad úchytem nápověda ve stavovém řádku.
  const g = await onCanvas(page, a.origins[0]!.at.x, a.origins[0]!.at.y);
  await page.mouse.move(g.x, g.y);
  await expect(page.getByTestId('hint')).toContainText('Počátek spárořezu');
  // Posunout počátek → klik kousek od levého dolního rohu stěny = přichytí se do rohu.
  const before = (await pts())[0]!;
  await page.getByTestId('elevation-pick-origin').click();
  await expect(page.getByTestId('elevation-pick-origin')).toHaveClass(/(^| )on( |$)/);
  const corner = await onCanvas(page, a.x0 + 30, 30);
  await page.mouse.move(corner.x, corner.y);
  await expect(page.getByTestId('hint')).toContainText('Klikni na bod stěny');
  await page.mouse.click(corner.x, corner.y);
  await expect.poll(async () => (await pts())[0]!.cross).toEqual({ x: before.box.u0, y: before.box.v0 });
  await expect(page.getByTestId('elevation-pick-origin')).not.toHaveClass(/(^| )on( |$)/);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await pts())[0]!.origin).toEqual(before.origin);
  // Štětec a výběr bodu počátku se vzájemně vypínají (kontrola kroku B).
  const on = /(^| )on( |$)/;
  await page.getByTestId('elevation-pick-origin').click();
  await page.getByTestId('elevation-brush-none').click();
  await expect(page.getByTestId('elevation-pick-origin')).not.toHaveClass(on);
  await page.getByTestId('elevation-pick-origin').click();
  await expect(page.getByTestId('elevation-brush-none')).not.toHaveClass(on);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('elevation-pick-origin')).not.toHaveClass(on);
});

test('připomínky výkres obkladu B: v půdorysu info box › Posunout počátek → klik = počátek dlažby', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pocatek-sparorezu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().rooms).length > 0);
  await clickAt(page, 1200, 1000);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
  await expect(page.getByTestId('hint')).toContainText('Místnost s dlažbou');
  await page.getByTestId('tiles-origin-floor-pick').click();
  await expect(page.getByTestId('hint')).toContainText('Klikni, kde má začínat spárořez dlažby');
  await clickAt(page, 700, 600, 'Alt');
  const floor = async () =>
    Object.values((await page.evaluate(() => window.__bim!.model())).rooms).find(
      (r) => r.name === 'Koupelna',
    )!.coverings?.tileOrigins?.['floor'];
  await expect.poll(floor).toBeDefined();
});

test('rozhodnutí uživatele 2026-12-07 / 3: úzké řezy ve výkresu výchozí bez výplně, zapnou se v liště', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rozpiska-obkladu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const full = (await list(page)).find((e) => e.face === null)!;
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const toggle = page.getByTestId('elevation-narrow');
  await expect(toggle).not.toBeChecked();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const before = Number(await canvas.getAttribute('data-primitives'));
  await toggle.check();
  const on = async () => (await list(page)).find((e) => e.id === full.id)?.narrowCuts;
  await expect.poll(on).toBe(true);
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(before);
});

test('připomínka uživatele 2026-12-07 / D: výkres obkladu má strop v malbě a nika je v rozpisce', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=nika-strop');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const full = (await list(page)).find((e) => e.face === null)!;
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const panels = await page.evaluate(
    () =>
      (
        window.__bim!.query('roomElevation.list', {}) as {
          face: string | null;
          panels: { place: string }[];
        }[]
      ).find((e) => e.face === null)!.panels,
  );
  expect(panels.map((p) => p.place)).toContain('ceiling');
  expect(full.legend.map((r) => r.name)).toContain('Malba bílá');
});
