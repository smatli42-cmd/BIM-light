// VO4 (připomínka uživatele 2026-12-14): info box místnosti › + Nový výkres obkladu založí další úplný výkres,
// klik na nadpis pohledu › Odebrat z výkresu ho skryje, záhlaví › Skryté pohledy ho vrátí.
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

interface Elevation {
  id: string;
  name: string;
  face: string | null;
  hidden: { key: string; label: string }[];
}
interface Vp {
  label: string;
  box: { x0: number; y0: number; x1: number; y1: number };
}

const list = (page: Page) =>
  page.evaluate(() => window.__bim!.query('roomElevation.list', {}) as unknown) as Promise<Elevation[]>;

/** Bod výkresu (mm) na stránce podle data-view plátna. */
async function at(page: Page, x: number, y: number) {
  const c = page.getByTestId('elevation-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

test('VO4: + Nový výkres obkladu, odebrat pohled B z výkresu a vrátit ho ze záhlaví', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykres-obkladu');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length);
  await page.evaluate(() => window.__bim!.setView(0.15, 300, 600));
  await clickAt(page, 1200, 1000);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
  await page.getByTestId('room-elevation-new').click();
  await expect(page.getByTestId('elevation-label')).toContainText('rozvinutý pohled (2)');
  const fresh = (await list(page)).find((e) => e.name.endsWith('(2)'))!;
  expect(fresh.face).toBeNull();

  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const vps = (await page.evaluate(
    (id) => window.__bim!.query('roomElevation.viewports', { roomElevationId: id }),
    fresh.id,
  )) as Vp[];
  const b = vps.find((v) => v.label === 'Pohled B')!;
  const p = await at(page, (b.box.x0 + b.box.x1) / 2, b.box.y0 + 60);
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('viewport-menu-hide').click();
  await expect.poll(async () => (await list(page)).find((e) => e.id === fresh.id)!.hidden.length).toBe(1);
  await expect(page.getByTestId('elevation-hidden')).toHaveText('Skryté pohledy (1)');

  await page.getByTestId('elevation-hidden').click();
  await page.getByTestId('elevation-show-all').click();
  await expect(page.getByTestId('elevation-hidden')).toHaveText('Skryté pohledy (0)');
});
