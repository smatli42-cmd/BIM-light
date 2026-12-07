// Prohlížečové testy výkresu obkladu (rozvinutý pohled místnosti, prvky stavby 9, základy 14, 26): založení
// z info boxu místnosti, otevření z Obsahu v okně, tažení počátku spárořezu = jeden příkaz, Ctrl+Z ho vrátí.
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

interface Origin {
  originKey: string | null;
  at: { x: number; y: number };
  offset: { x: number; y: number };
}
interface Elevation {
  id: string;
  name: string;
  face: string | null;
  panels: { mark: string; place: string; origins: Origin[] }[];
}

const list = (page: Page) =>
  page.evaluate(() => window.__bim!.query('roomElevation.list', {}) as unknown) as Promise<Elevation[]>;

/** Bod výkresu (mm) na stránce podle data-view plátna. */
async function at(page: Page, x: number, y: number) {
  const c = page.getByTestId('elevation-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s, s: v.s };
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykres-obkladu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
});

test('rozhodnuti-prvky-stavby / 9 spárořez: výkres z Obsahu, tažení počátku = jeden krok Zpět', async ({
  page,
}) => {
  await page.getByTestId('ct-project').click();
  const full = (await list(page)).find((e) => e.face === null)!;
  await page.getByTestId(`open-elevation-${full.name}`).click();
  await expect(page.getByTestId('elevation-label')).toContainText(`Výkres obkladu · ${full.name} · 1:25`);
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  await expect(canvas).toHaveAttribute('data-view', /"s"/);

  const a = full.panels.find((p) => p.mark === 'A')!.origins.find((o) => o.originKey?.includes(':'))!;
  const p0 = await at(page, a.at.x, a.at.y);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p0.x + 30, p0.y, { steps: 4 });
  await page.mouse.move(p0.x + 60, p0.y, { steps: 4 });
  await page.mouse.up();
  const moved = 60 / p0.s;
  const offset = async () => {
    const e = (await list(page)).find((x) => x.id === full.id)!;
    return e.panels.find((p) => p.mark === 'A')!.origins.find((o) => o.originKey === a.originKey)!.offset.x;
  };
  await expect.poll(offset).toBeGreaterThan(a.offset.x + moved - 15);
  await page.keyboard.press('Control+z');
  await expect.poll(offset).toBe(a.offset.x);
});

test('rozhodnuti-prvky-stavby / 9 spárořez: info box místnosti › Výkres obkladu otevře výkres, podrobnost v záhlaví', async ({
  page,
}) => {
  await page.evaluate(() => window.__bim!.setView(0.15, 300, 600));
  await clickAt(page, 1200, 1000);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
  await page.getByTestId('room-elevation-open').click();
  await expect(page.getByTestId('elevation-label')).toContainText('rozvinutý pohled');
  // Už založený výkres se jen otevře, nový nevznikne.
  expect(await list(page)).toHaveLength(2);
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const medium = Number(await canvas.getAttribute('data-primitives'));
  await page.getByTestId('elevation-detail').selectOption('coarse');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeLessThan(medium);
});
