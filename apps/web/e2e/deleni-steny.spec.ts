// Prohlížečové testy kroku C připomínek k výkresu obkladu (2026-12-07): plochy přes zóny na stěně –
// výběr plochy do info boxu, Delete a Zpět, kreslení obdélníku a svislé dělení v okně výkresu.
import { expect, test, type Page } from './base.ts';

interface Panel {
  mark: string;
  wallId?: string;
  side?: string;
  x0: number;
  width: number;
  height: number;
}
interface Region {
  id: string;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/** Bod výkresu (mm) na stránce podle data-view plátna výkresu. */
async function onCanvas(page: Page, x: number, y: number) {
  const c = page.getByTestId('elevation-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

async function openBath(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=deleni-steny');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const all = (await page.evaluate(() => window.__bim!.query('roomElevation.list', {}))) as {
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
  const walls = full.panels.filter((p) => p.wallId);
  const regions = (p: Panel) =>
    page.evaluate((w) => (window.__bim!.query('covering.faceZones', w) as { regions: Region[] }).regions, {
      roomId: full.roomId,
      wallId: p.wallId,
      side: p.side,
    });
  return { walls, regions };
}

test('připomínky výkres obkladu C: klik do plochy → info box, změna typu, Delete, Ctrl+Z', async ({
  page,
}) => {
  const { walls, regions } = await openBath(page);
  const c = walls[2]!;
  const [sq] = await regions(c);
  const inside = await onCanvas(page, c.x0 + sq!.u0 + 100, sq!.v0 + 150);
  await page.mouse.move(inside.x, inside.y);
  await expect(page.getByTestId('hint')).toContainText('Plocha na stěně');
  await page.mouse.click(inside.x, inside.y);
  await expect(page.getByTestId('covering-region-pick')).toContainText('Plocha p1');
  await page.getByTestId('covering-region-type').selectOption('cov-paint-white');
  await expect.poll(async () => (await regions(c)).length).toBe(1);
  await page.mouse.click(inside.x, inside.y);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await regions(c)).length).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await regions(c)).length).toBe(1);
});

test('připomínky výkres obkladu C: Plocha = tažení obdélníku, Svislé dělení = klik; každé jeden krok Zpět', async ({
  page,
}) => {
  const { walls, regions } = await openBath(page);
  const a = walls[0]!;
  await page.getByTestId('elevation-draw-rect').click();
  const p0 = await onCanvas(page, a.x0 + 300, 1700);
  const p1 = await onCanvas(page, a.x0 + 900, 2200);
  await page.mouse.move(p0.x - 5, p0.y);
  await expect(page.getByTestId('hint')).toContainText('Plocha: táhni obdélník');
  await page.keyboard.down('Alt');
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await expect.poll(async () => (await regions(a)).length).toBe(1);
  const [r] = await regions(a);
  expect(r!.u1 - r!.u0).toBeGreaterThan(500);
  await expect(page.getByTestId('covering-region-pick')).toBeVisible();
  await expect(page.getByTestId('elevation-draw-rect')).not.toHaveClass(/(^| )on( |$)/);

  const d = walls[3]!;
  await page.getByTestId('elevation-draw-split').click();
  const at = await onCanvas(page, d.x0 + d.width - 700, 1000);
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await regions(d)).length).toBe(1);
  const [s] = await regions(d);
  expect(Math.round(s!.u1)).toBe(Math.round(d.width));
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await regions(d)).length).toBe(0);
});
