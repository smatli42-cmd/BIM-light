// Prohlížečové testy dělení ploch ve výkresu obkladu (návrh dělení ploch 3.3; dřív krok C připomínek
// 2026-12-07): výběr dílu do info boxu, Delete a Zpět, obdélník, nástroj Dělit, Shift+klik a Sloučit z menu.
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
  await page.setViewportSize({ width: 2000, height: 1000 });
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

test('navrh-deleni-ploch / 3.3: klik do dílu → info box, změna typu, Delete, Ctrl+Z', async ({ page }) => {
  const { walls, regions } = await openBath(page);
  const c = walls[2]!;
  const [sq] = await regions(c);
  const inside = await onCanvas(page, c.x0 + sq!.u0 + 100, sq!.v0 + 150);
  await page.mouse.move(inside.x, inside.y);
  await expect(page.getByTestId('hint')).toContainText('Díl plochy');
  await page.mouse.click(inside.x, inside.y);
  await expect(page.getByTestId('covering-region-pick')).toContainText('Díl p1');
  await page.getByTestId('covering-region-type').selectOption('cov-paint-white');
  await expect.poll(async () => (await regions(c)).length).toBe(1);
  await page.mouse.click(inside.x, inside.y);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await regions(c)).length).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await regions(c)).length).toBe(1);
});

test('navrh-deleni-ploch / 3.3: Plocha = tažení obdélníku, Dělit = klik (čára přes pás); každé jeden krok Zpět', async ({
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
  await page.getByTestId('elevation-draw-divide').click();
  const at = await onCanvas(page, d.x0 + d.width - 700, 1000);
  await page.keyboard.down('Alt');
  await page.mouse.click(at.x, at.y);
  await page.keyboard.up('Alt');
  await expect.poll(async () => (await regions(d)).length).toBe(2);
  const right = (await regions(d)).find((x) => x.u1 > d.width - 1)!;
  expect(Math.abs(right.u0 - (d.width - 700))).toBeLessThan(30);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await regions(d)).length).toBe(0);
});

test('navrh-deleni-ploch / 3.3: Dělit svisle a vodorovně, Shift+klik dva díly, pravé tlačítko › Sloučit vybrané', async ({
  page,
}) => {
  const { walls, regions } = await openBath(page);
  const d = walls[3]!;
  const pt = (u: number, v: number) => onCanvas(page, d.x0 + u, v);
  await page.getByTestId('elevation-draw-divide').click();
  await page.keyboard.down('Alt');
  const a = await pt(d.width / 2, 600);
  await page.mouse.click(a.x, a.y);
  await page.keyboard.up('Alt');
  await expect.poll(async () => (await regions(d)).length).toBe(2);
  await page.keyboard.press('Escape');
  const left = await pt(d.width / 4, 600);
  const right = await pt((3 * d.width) / 4, 600);
  await page.mouse.click(left.x, left.y);
  await page.keyboard.down('Shift');
  await page.mouse.click(right.x, right.y);
  await page.keyboard.up('Shift');
  await expect(page.getByTestId('covering-part-merge')).toBeEnabled();
  await page.mouse.click(right.x, right.y, { button: 'right' });
  await page.getByTestId('part-menu-merge').click();
  await expect.poll(async () => (await regions(d)).length).toBe(1);
});

test('navrh-ovladani-vykresu-obkladu / Rozhodl Code 8: štítek nástroje, po Dělit zpět Výběr, klik na čáru ji vybere, Esc = Výběr', async ({
  page,
}) => {
  const { walls, regions } = await openBath(page);
  const d = walls[3]!;
  const badge = page.getByTestId('elevation-tool-badge');
  await expect(badge).toHaveCount(0);
  await expect(page.getByTestId('elevation-tool-select')).toHaveClass(/(^| )on( |$)/);
  // Klávesa X = Dělit: štítek ukáže nástroj; Esc vrátí Výběr.
  await page.getByTestId('elevation-canvas').hover();
  await page.keyboard.press('x');
  await expect(badge).toContainText('Dělit');
  await page.keyboard.press('Escape');
  await expect(badge).toHaveCount(0);
  // Dělit → klik: čára vznikne a nástroj se vrátí na Výběr.
  await page.getByTestId('elevation-draw-divide').click();
  const at = await onCanvas(page, d.x0 + d.width / 2, 600);
  await page.keyboard.down('Alt');
  await page.mouse.click(at.x, at.y);
  await page.keyboard.up('Alt');
  await expect.poll(async () => (await regions(d)).length).toBe(2);
  await expect(badge).toHaveCount(0);
  // Klik na čáru ji vybere (ne rozdělí): panel vpravo ukáže polohu, Delete ji smaže.
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await regions(d)).length).toBe(2);
  await expect(page.getByTestId('elevation-divider-props')).toContainText('Dělicí čára');
  await expect(page.getByTestId('elevation-props-head')).toContainText('Dělicí čára');
  // Smazání čáry: díly se sloučí do jednoho (větší vyhraje).
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await regions(d)).length).toBe(1);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await regions(d)).length).toBe(2);
});

test('připomínka D2 (tři nástroje Dělit): ikona Dělit šikmo → dvě kliknutí → šikmá čára; mezerník přepne ikonu', async ({
  page,
}) => {
  const { walls, regions } = await openBath(page);
  const d = walls[3]!;
  const free = page.getByTestId('elevation-draw-divide-free');
  await expect(free).toHaveAttribute('title', /Dělit šikmo \(Alt\+X\)/);
  await free.click();
  await expect(free).toHaveClass(/(^| )on( |$)/);
  await expect(page.getByTestId('elevation-tool-badge')).toContainText('Dělit šikmo');
  await expect(page.getByTestId('elevation-divide-hint')).toContainText('Šikmo: klik = 1. bod');
  const a = await onCanvas(page, d.x0 + d.width * 0.3, 500);
  const b = await onCanvas(page, d.x0 + d.width * 0.7, 1100);
  await page.keyboard.down('Alt');
  await page.mouse.move(a.x, a.y);
  await page.mouse.click(a.x, a.y);
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.click(b.x, b.y);
  await page.keyboard.up('Alt');
  await expect.poll(async () => (await regions(d)).length).toBe(2);
  const dirs = await page.evaluate(
    (w) => {
      const m = window.__bim!.model();
      const key = `${w.wallId}:${w.side}`;
      const room = Object.values(m.rooms).find((r) => r.coverings?.divisions?.[key]);
      return room?.coverings?.divisions?.[key]?.dividers.map((x) => x.dir) ?? [];
    },
    { wallId: d.wallId, side: d.side },
  );
  expect(dirs).toEqual(['free']);
  // Klávesa Shift+X = Dělit vodorovně; mezerník přepne směr dál (vodorovně → šikmo) i zvýrazněnou ikonu.
  await page.getByTestId('elevation-canvas').hover();
  await page.keyboard.press('Shift+X');
  await expect(page.getByTestId('elevation-draw-divide-h')).toHaveClass(/(^| )on( |$)/);
  await page.keyboard.press(' ');
  await expect(free).toHaveClass(/(^| )on( |$)/);
  await expect(page.getByTestId('elevation-draw-divide-h')).not.toHaveClass(/(^| )on( |$)/);
  // Panel dílu › Rozdělit › Šikmo zapne Dělit rovnou šikmo.
  await page.keyboard.press('Escape');
  // Bod pod šikmou čárou vpravo (mimo úchyt počátku spárořezu v levém dolním rohu dílu).
  const inPart = await onCanvas(page, d.x0 + d.width * 0.85, 300);
  await page.mouse.click(inPart.x, inPart.y);
  await page.getByTestId('covering-part-free').click();
  await expect(free).toHaveClass(/(^| )on( |$)/);
});
