// Prohlížečový test tvarů stěny (úkol uživatele 2026-12-01, STAV-steny-tvar): metoda Lichoběžníková nástroje
// Stěna, Geometrie stěny v info boxu vybrané stěny, úchyt tloušťky na rohu šikmého líce.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, open, px, wall, walls } from './helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test('STAV-steny-tvar / lichoběžník 5: metoda Lichoběžníková nakreslí klín s tloušťkami z info boxu', async ({
  page,
}) => {
  await page.keyboard.press('w');
  await page.getByTestId('method-taper').click();
  await expect(page.getByTestId('method-taper')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('new-taper-start').fill('500');
  await page.getByTestId('new-taper-start').press('Enter');
  await page.getByTestId('new-taper-end').fill('300');
  await page.getByTestId('new-taper-end').press('Enter');
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 0);
  const [w] = await walls(page);
  expect(w?.taper).toEqual({ start: 500, end: 300 });
});

test('STAV-steny-tvar / lichoběžník 6: Geometrie stěny v info boxu a úchyt tloušťky', async ({ page }) => {
  const id = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
  await clickAt(page, 2000, 150);
  const start = page.getByTestId('sel-taper-start');
  await expect(start).toHaveValue('300');
  await start.fill('450');
  await start.press('Enter');
  await expect.poll(async () => (await walls(page))[0]?.taper).toEqual({ start: 450, end: 300 });
  // Kosočtverec na konci šikmého líce (4000, 300): tažení na 400 mm.
  await dragPx(page, await px(page, 4000, 300), await px(page, 4000, 400), 'Alt');
  await expect.poll(async () => (await walls(page))[0]?.taper).toEqual({ start: 450, end: 400 });
  await page.getByTestId('taper-remove').click();
  await expect.poll(async () => (await walls(page)).find((x) => x.id === id)?.taper).toBeUndefined();
});

const outlineWalls = async (page: Page) => (await walls(page)).filter((w) => w.outline);

test('STAV-steny-tvar / obrys 5: metoda Z obrysu – body a klik na první bod uzavře obrys', async ({
  page,
}) => {
  await page.keyboard.press('w');
  await page.getByTestId('method-outline').click();
  for (const [x, y] of [
    [0, 0],
    [2000, 0],
    [2000, 1000],
    [0, 1000],
    [0, 0],
  ] as const)
    await clickAt(page, x, y);
  await expect.poll(async () => (await outlineWalls(page)).length).toBe(1);
});

test('STAV-steny-tvar / obrys 6: kouzelná hůlka a Převést na stěnu, úchyt uzlu obrysu', async ({ page }) => {
  const box = (x0: number, y0: number, x1: number, y1: number) => [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
  await page.evaluate(
    (pts) => {
      const h = window.__bim!;
      for (let i = 0; i < 4; i++)
        h.run('draft.create', {
          storeyId: h.storeyId(),
          shape: { kind: 'line', a: pts[i], b: pts[(i + 1) % 4] },
        });
    },
    box(0, 0, 1000, 1000),
  );
  await page.keyboard.press('w');
  await page.getByTestId('method-wand').click();
  await clickAt(page, 500, 500);
  await expect.poll(async () => (await outlineWalls(page)).length).toBe(1);
  // Uzavřená řetězová čára → Převést na stěnu.
  await page.evaluate(
    (pts) => {
      const h = window.__bim!;
      h.run('draft.create', {
        storeyId: h.storeyId(),
        shape: { kind: 'polyline', path: { points: pts, bulges: [0, 0, 0, 0], closed: true } },
      });
    },
    box(3000, 0, 4000, 800),
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await clickAt(page, 3500, 0);
  await page.getByTestId('draft-to-wall').click();
  await expect.poll(async () => (await outlineWalls(page)).length).toBe(2);
  // Úchyt uzlu (4000, 800) táhni na (4500, 800).
  await clickAt(page, 3500, 400);
  await expect(page.getByTestId('wall-outline-info')).toBeVisible();
  await dragPx(page, await px(page, 4000, 800), await px(page, 4500, 800), 'Alt');
  const moved = () =>
    page.evaluate(() => {
      type Row = { outline?: { points: { x: number; y: number }[] } };
      const rows = window.__bim!.query('wall.list', {}) as Row[];
      return rows.some((r) => r.outline?.points.some((q) => Math.hypot(q.x - 4500, q.y - 800) < 1));
    });
  await expect.poll(moved).toBe(true);
});

test('STAV-steny-tvar / lichoběžník 7: proměnná vrstva v editoru typů (spádová izolace)', async ({
  page,
}) => {
  await openTypeEditor(page);
  await page.getByTestId('type-search').fill('Obvodová zateplená 465');
  await page.getByTestId('type-editor-dialog').locator('.fp-type').first().click();
  // Vnější vrstva (ve výpisu první).
  await page.getByTestId('layer-no-1').click();
  if (!(await page.getByTestId('layer-detail').count())) await page.getByTestId('layer-no-1').click();
  await page.getByTestId('layer-variable').check();
  const flags = () =>
    page.evaluate(() => {
      const t = Object.values(window.__bim!.model().wallTypes).find(
        (x) => x.name === 'Obvodová zateplená 465',
      );
      return t?.bands[0]?.layers.map((l) => !!l.variable);
    });
  await expect.poll(flags).toEqual([false, false, true]);
});
