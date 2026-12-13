// Prohlížečový test pracovní desky E4e (docs/STAV-nabytek.md, E4e akceptační list 6) se zapnutým
// přepínačem e4e: tlačítko u vybraných skříní založí desku, klik do přesahu ji vybere, pole v info boxu.
import { expect, test } from './base.ts';
import { clickAt, clickPx, dragPx, px, run, temps } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

test('STAV-nabytek E4e 6: Pracovní deska z vybraných skříní, výběr v přesahu, tloušťka v info boxu', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const base = { storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  await run(page, 'cabinet.create', { ...base, point: { x: 0, y: 0 } });
  await run(page, 'cabinet.create', { ...base, point: { x: 600, y: 0 } });
  await clickAt(page, 300, 300);
  await clickAt(page, 900, 300, 'Shift');
  await page.getByTestId('worktop-create').click();
  const worktops = () => page.evaluate(() => Object.values(window.__bim!.model().worktops));
  await expect.poll(async () => (await worktops()).length).toBe(1);
  await clickAt(page, 0, 0);
  await clickAt(page, 600, -10);
  await expect(page.getByTestId('worktop-thickness')).toBeVisible();
  await page.getByTestId('worktop-thickness').fill('40');
  await page.getByTestId('worktop-thickness').press('Enter');
  await expect.poll(async () => (await worktops())[0]?.thickness).toBe(40);
});

test('STAV-nabytek E4e 8–9: výřez v desce z info boxu, dřez udělá výřez sám, ✕ odebere ruční výřez', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const base = { storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  const [a] = await run(page, 'cabinet.create', { ...base, point: { x: 0, y: 0 } });
  const [b] = await run(page, 'cabinet.create', { ...base, point: { x: 600, y: 0 } });
  await run(page, 'worktop.create', { cabinetIds: [a, b] });
  const cutouts = () => page.evaluate(() => Object.values(window.__bim!.model().worktops)[0]?.cutouts ?? []);
  await run(page, 'item.place', { template: 'sink', storeyId, point: { x: 600, y: 540 } });
  await expect.poll(async () => (await cutouts()).map((c) => Boolean(c.source))).toEqual([true]);
  await clickAt(page, 0, 0);
  await clickAt(page, 1200, -10);
  await page.getByTestId('worktop-cutout-add').click();
  await clickAt(page, 300, 300); // umístění kliknutím do desky (připomínka 2026-12-13, 2. kolo)
  await expect.poll(async () => (await cutouts()).length).toBe(2);
  const manual = (await cutouts()).find((c) => !c.source)!;
  await page.getByTestId(`cutout-remove-${manual.id}`).click();
  await expect.poll(async () => (await cutouts()).length).toBe(1);
});

test('STAV-nabytek E4e náhled 3: úprava výřezu v info boxu, výřez podle tvaru z 2D kresby', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const base = { storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  const [a] = await run(page, 'cabinet.create', { ...base, point: { x: 0, y: 0 } });
  const [b] = await run(page, 'cabinet.create', { ...base, point: { x: 600, y: 0 } });
  await run(page, 'worktop.create', { cabinetIds: [a, b] });
  const pts = [
    { x: 100, y: 150 },
    { x: 400, y: 150 },
    { x: 250, y: 400 },
  ];
  const shape = { kind: 'polyline', path: { points: pts, bulges: [0, 0, 0], closed: true } };
  await run(page, 'draft.create', { storeyId, shape });
  const cutouts = () => page.evaluate(() => Object.values(window.__bim!.model().worktops)[0]?.cutouts ?? []);
  await clickAt(page, 0, 0);
  await clickAt(page, 1200, -10);
  await page.getByTestId('worktop-cutout-add').click();
  await clickAt(page, 300, 300); // umístění kliknutím do desky (připomínka 2026-12-13, 2. kolo)
  await expect.poll(async () => (await cutouts()).length).toBe(1);
  const [v] = await cutouts();
  await page.getByTestId(`cutout-width-${v!.id}`).fill('450');
  await page.getByTestId(`cutout-width-${v!.id}`).press('Enter');
  await expect.poll(async () => (await cutouts())[0]?.width).toBe(450);
  await page.getByTestId(`cutout-shape-${v!.id}`).selectOption('circle');
  await expect.poll(async () => (await cutouts())[0]?.shape).toBe('circle');
  const pick = page.getByTestId('cutout-shape-pick');
  await pick.selectOption({ index: 1 });
  await expect.poll(async () => (await cutouts()).map((c) => c.shape)).toEqual(['circle', 'polygon']);
});

test('STAV-nabytek E4e náhled 3: poloha madla v editoru skříně – vodorovně nahoře', async ({ page }) => {
  await openFlag(page, '&flags=e4e');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const base = { storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  const [id] = await run(page, 'cabinet.create', { ...base, point: { x: 0, y: 0 } });
  await run(page, 'cabinet.fromTemplate', { cabinetId: id, template: 'kitchen-base' });
  await clickAt(page, 300, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const win = page.getByTestId('window');
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const door = await frontPoint(page, 500, 400);
  await page.mouse.click(door.x, door.y);
  await expect(win.getByTestId('handle-place')).toBeVisible();
  await win.getByTestId('handle-orient').selectOption('horizontal');
  await win.getByTestId('handle-place-at').selectOption('top');
  const handle = () =>
    page.evaluate((cid) => {
      const sp = window.__bim!.model().cabinets[cid]!.spaces;
      return sp?.kind === 'split' ? (sp.children[1] as { handle?: unknown }).handle : null;
    }, id as string);
  await expect.poll(handle).toMatchObject({ orient: 'horizontal', place: 'top' });
});

test('STAV-nabytek E4e připomínka 2026-12-13 / 2: výřez táhnout s přichycením, kóta od hrany, šipky o rozměr', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e');
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const base = { storeyId, width: 600, height: 870, depth: 560, plinth: 100 };
  const [a] = await run(page, 'cabinet.create', { ...base, point: { x: 0, y: 0 } });
  const [b] = await run(page, 'cabinet.create', { ...base, point: { x: 600, y: 0 } });
  const [wt] = await run(page, 'worktop.create', { cabinetIds: [a, b] });
  const [v] = await run(page, 'cutout.add', { worktopId: wt, x: 300, y: 300, width: 400, depth: 300 });
  const gaps = () =>
    page.evaluate(([w, c]) => window.__bim!.query('cutout.gaps', { worktopId: w, cutoutId: c }), [
      wt,
      v,
    ] as const);
  await clickAt(page, 0, 0);
  await clickAt(page, 600, -10);
  // Tažení o 90 mm doleva: levá hrana 10 mm od hrany desky se přichytí na hranu (odstup 0).
  await dragPx(page, await px(page, 300, 300), await px(page, 210, 300));
  await expect.poll(async () => ((await gaps()) as { left: number }).left).toBe(0);
  // Dočasná kóta od přední hrany: klik na číslo, zadat 80.
  const front = (await temps(page)).find((t) => t.key === 'ol-y-');
  expect(front?.value).toBe(170);
  await clickPx(page, front!.text);
  await page.getByTestId('value-edit').fill('80');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(async () => ((await gaps()) as { front: number }).front).toBe(80);
  // Info box: odstup od levé hrany a posun šipkou o 10 mm.
  await expect(page.getByTestId(`cutout-front-${v}`)).toHaveValue('80');
  await page.getByTestId(`cutout-nudge-→-${v}`).click();
  await expect.poll(async () => ((await gaps()) as { left: number }).left).toBe(10);
});

test('STAV-nabytek E4e připomínka 2026-12-13 / 2 (2. kolo): Přidat výřez na desce do L – klik do desky ho položí, klik mimo ne', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e&ukazka=kuchyn');
  await page.evaluate(() => window.__bim!.setView(0.2, 100, 900));
  const cutouts = () => page.evaluate(() => Object.values(window.__bim!.model().worktops)[0]?.cutouts ?? []);
  const before = (await cutouts()).length;
  // Deska do L: přední hrana dlouhé řady y = 2320, přesah 20 mm; klik do přesahu ji vybere.
  await clickAt(page, 1500, 2328);
  await page.getByTestId('worktop-cutout-add').click();
  await expect.poll(() => page.evaluate(() => window.__bim!.tool())).toBe('cutoutPlace');
  await clickAt(page, 1500, 2000); // mimo desku – nic
  expect((await cutouts()).length).toBe(before);
  await clickAt(page, 900, 2610);
  await expect.poll(async () => (await cutouts()).length).toBe(before + 1);
  expect(await page.evaluate(() => window.__bim!.tool())).toBe('select');
  // Nový výřez je zvolený – dočasné kóty k hranám desky.
  await expect.poll(async () => (await temps(page)).length).toBeGreaterThan(1);
});

test('STAV-nabytek E4e připomínka 2026-12-13 / 2 (2. kolo): ve scéně kuchyň jde u každého ručního výřezu změnit odstup od hran', async ({
  page,
}) => {
  await openFlag(page, '&flags=e4e&ukazka=kuchyn');
  await page.evaluate(() => window.__bim!.setView(0.2, 100, 900));
  const wt = () => page.evaluate(() => Object.values(window.__bim!.model().worktops)[0]!);
  await clickAt(page, 1500, 2328);
  const w = await wt();
  for (const c of w.cutouts!.filter((x) => !x.source)) {
    const gaps = () =>
      page.evaluate(
        ([a, b]) => window.__bim!.query('cutout.gaps', { worktopId: a, cutoutId: b }),
        [w.id, c.id],
      ) as Promise<{
        front: number;
        left: number;
      }>;
    const was = await gaps();
    for (const [k, v] of [
      ['front', was.front + 15],
      ['left', was.left + 25],
    ] as const) {
      const f = page.getByTestId(`cutout-${k}-${c.id}`);
      await f.fill(String(v));
      await f.press('Enter');
      await expect.poll(async () => (await gaps())[k]).toBeCloseTo(v, 0);
    }
  }
});
