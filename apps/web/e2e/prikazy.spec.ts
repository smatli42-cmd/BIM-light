import { expect, test } from './base.ts';
import { clickAt, dragPx, moveTo, open, px, room, selection, wall, wallById, walls } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('pravidla-interakce / Příkazy nad výběrem (základ 25)', () => {
  test('Přesun (M): základní bod, napsaná vzdálenost + Enter; navazující stěny se natáhnou, ostatní stojí', async ({
    page,
  }) => {
    const [left, top, right] = await room(page);
    await clickAt(page, -150, 1500);
    await page.keyboard.press('m');
    await clickAt(page, 0, 0);
    await moveTo(page, 600, 0);
    await page.keyboard.type('500');
    await page.keyboard.press('Enter');
    expect((await wallById(page, left)).path.start.x).toBeCloseTo(500, 6);
    expect((await wallById(page, top)).path.start.x).toBeCloseTo(500, 6);
    expect((await wallById(page, right)).path.start.x).toBeCloseTo(4000, 6);
  });

  test('Kopie (K): klikání na další kopie, Esc končí', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 0, y: 3000 });
    await clickAt(page, -150, 1500);
    await page.keyboard.press('k');
    await clickAt(page, 0, 0);
    await clickAt(page, 1000, 0);
    await clickAt(page, 2000, 0);
    await page.keyboard.press('Escape');
    expect((await walls(page)).length).toBe(3);
  });

  test('Otočit (R): střed, napsaný úhel + Enter; volba Kopie otočí kopii', async ({ page }) => {
    const id = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await clickAt(page, 1500, 150);
    await page.keyboard.press('r');
    await clickAt(page, 0, 0);
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    const w = await wallById(page, id);
    expect(w.path.end.x).toBeCloseTo(0, 6);
    expect(w.path.end.y).toBeCloseTo(3000, 6);
    await clickAt(page, -150, 1500);
    await page.keyboard.press('r');
    // Volby příkazu jsou v info boxu, když je příkaz aktivní (koncepce rozhraní, část 2 D).
    await page.getByTestId('opt-copy').check();
    await clickAt(page, 0, 0);
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    expect((await walls(page)).length).toBe(2);
  });

  test('pokyn 2026-12-12 / Otočit: střed se přichytí ke středu výběru, úhel myší po 45°', async ({
    page,
  }) => {
    const a = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    const b = await wall(page, { x: 0, y: 2000 }, { x: 3000, y: 2000 });
    await clickAt(page, 1500, 150);
    await clickAt(page, 1500, 2150, 'Control');
    await page.keyboard.press('r');
    // Kurzor kousek vedle středu obálky (1500, 1000) – přichytí se na „střed výběru“.
    await moveTo(page, 1530, 1040);
    const o = await page.evaluate(() => window.__bim!.overlay());
    expect(o.snap?.label).toContain('střed výběru');
    expect(o.markers).toContainEqual({ x: 1500, y: 1000 });
    await clickAt(page, 1530, 1040);
    await clickAt(page, 4000, 1000);
    // Koncový směr myší pod ~85° se přichytí na 90°.
    await clickAt(page, 1750, 4000);
    const wa = await wallById(page, a);
    expect(wa.path.start.x).toBeCloseTo(2500, 6);
    expect(wa.path.start.y).toBeCloseTo(-500, 6);
    expect(wa.path.end.x).toBeCloseTo(2500, 6);
    expect(wa.path.end.y).toBeCloseTo(2500, 6);
    expect((await wallById(page, b)).path.start.x).toBeCloseTo(500, 6);
  });

  test('připomínka uživatele (nábytek 2026-12-13) / Posun: bod odkud i kam se přichytí ke středu výběru jako u Otočit', async ({
    page,
  }) => {
    const a = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await wall(page, { x: 0, y: 2000 }, { x: 3000, y: 2000 });
    await clickAt(page, 1500, 150);
    await clickAt(page, 1500, 2150, 'Control');
    await page.keyboard.press('m');
    // Odkud: kurzor kousek vedle středu obálky (1500, 1000) – přichytí se na „střed výběru“.
    await moveTo(page, 1530, 1040);
    const o = await page.evaluate(() => window.__bim!.overlay());
    expect(o.snap?.label).toContain('střed výběru');
    expect(o.markers).toContainEqual({ x: 1500, y: 1000 });
    // Odkud z rohu prvku (0, 0), kam = střed výběru → posun o (1500, 1000).
    await clickAt(page, 20, -30);
    await moveTo(page, 1530, 1040);
    expect((await page.evaluate(() => window.__bim!.overlay())).snap?.label).toContain('střed výběru');
    await clickAt(page, 1530, 1040);
    const wa = await wallById(page, a);
    expect(wa.path.start.x).toBeCloseTo(1500, 6);
    expect(wa.path.start.y).toBeCloseTo(1000, 6);
  });

  test('Zrcadlit (F): zrcadlová kopie; Shift+klik původní nahradí', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await clickAt(page, 1500, 150);
    await page.keyboard.press('f');
    await clickAt(page, -1000, 2000);
    await clickAt(page, 4000, 2000);
    const ws = await walls(page);
    expect(ws.length).toBe(2);
    expect(ws.some((w) => Math.abs(w.path.start.y - 4000) < 1 && w.side === 'right')).toBe(true);
    await clickAt(page, 1500, 150);
    await page.keyboard.press('f');
    await clickAt(page, 5000, -1000);
    await clickAt(page, 5000, 3000, 'Shift');
    expect((await walls(page)).length).toBe(2);
  });

  test('Pole (P): počet z panelu, rozteč napsaná; radiální pole', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 0, y: 3000 });
    await clickAt(page, -150, 1500);
    await page.keyboard.press('p');
    await page.getByTestId('opt-array-count').fill('4');
    await clickAt(page, 0, 0);
    await moveTo(page, 1000, 0);
    await page.keyboard.type('1500');
    await page.keyboard.press('Enter');
    const xs = (await walls(page)).map((w) => Math.round(w.path.start.x)).sort((a, b) => a - b);
    expect(xs).toEqual([0, 1500, 3000, 4500]);
    await clickAt(page, -150, 1500);
    await page.keyboard.press('p');
    await page.getByTestId('opt-radial').check();
    await page.getByTestId('opt-array-count').fill('3');
    await clickAt(page, 0, 0);
    await clickAt(page, 0, 1000);
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    expect((await walls(page)).length).toBe(6);
  });

  test('Zarovnat (L): líc druhé stěny se zarovná do přímky s referenčním', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    const t = await wall(page, { x: 4000, y: 400 }, { x: 7000, y: 400 });
    await page.keyboard.press('l');
    await clickAt(page, 1500, 0);
    await clickAt(page, 5500, 400);
    expect((await wallById(page, t)).path.start.y).toBeCloseTo(0, 6);
  });

  test('Do rohu (T): dvě stěny se spojí v rohu', async ({ page }) => {
    const a = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    const b = await wall(page, { x: 4000, y: 600 }, { x: 4000, y: 3000 });
    await page.keyboard.press('t');
    await clickAt(page, 1000, 150);
    await clickAt(page, 3850, 2000);
    expect((await wallById(page, a)).path.end.x).toBeCloseTo(4000, 6);
    expect((await wallById(page, b)).path.start.y).toBeCloseTo(0, 6);
  });

  test('Rozdělit (X): klik na stěnu ji rozdělí na dvě', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await page.keyboard.press('x');
    await clickAt(page, 1200, 100);
    expect((await walls(page)).length).toBe(2);
  });

  test('Obdélník (B): šířka, Tab výška, Enter', async ({ page }) => {
    await page.keyboard.press('b');
    await clickAt(page, 0, 0);
    await moveTo(page, 1000, 1000);
    await page.keyboard.type('5000');
    await page.keyboard.press('Tab');
    await page.keyboard.type('4000');
    await page.keyboard.press('Enter');
    const ws = await walls(page);
    expect(ws.length).toBe(4);
    expect(Math.max(...ws.map((w) => w.path.start.x))).toBeCloseTo(5000, 6);
    expect(Math.max(...ws.map((w) => w.path.start.y))).toBeCloseTo(4000, 6);
  });

  test('Undo / Redo (Ctrl+Z, Ctrl+Y) a tlačítka', async ({ page }) => {
    await room(page);
    await page.keyboard.press('Control+z');
    expect((await walls(page)).length).toBe(0);
    await page.keyboard.press('Control+y');
    expect((await walls(page)).length).toBe(4);
    await page.getByTestId('undo').click();
    expect((await walls(page)).length).toBe(0);
    await page.getByTestId('redo').click();
    expect((await walls(page)).length).toBe(4);
  });

  test('Schránka: Ctrl+C, Ctrl+V (klik umístí); Ctrl+D duplikuje', async ({ page }) => {
    await room(page);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+c');
    await page.keyboard.press('Control+v');
    await clickAt(page, 6000, 1500);
    expect((await walls(page)).length).toBe(8);
    expect((await selection(page)).walls.length).toBe(4);
    await page.keyboard.press('Control+d');
    await clickAt(page, 1500, -2000);
    expect((await walls(page)).length).toBe(12);
  });

  test('šipky posouvají výběr o 10 mm, Shift 100, Ctrl 1000', async ({ page }) => {
    const id = await wall(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await clickAt(page, 1500, 150);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Shift+ArrowUp');
    await page.keyboard.press('Control+ArrowRight');
    const w = await wallById(page, id);
    expect(w.path.start.y).toBeCloseTo(110, 6);
    expect(w.path.start.x).toBeCloseTo(1000, 6);
  });

  test('přesun tažením celého výběru myší', async ({ page }) => {
    const [left, top] = await room(page);
    await clickAt(page, -150, 1500);
    await clickAt(page, 2000, 3150, 'Shift');
    await dragPx(page, await px(page, -150, 1500), await px(page, -150 - 1000, 1500 + 500));
    expect((await wallById(page, left)).path.start.x).toBeCloseTo(-1000, 6);
    expect((await wallById(page, top)).path.start.y).toBeCloseTo(3500, 6);
  });

  test('Z přiblíží na výběr, Home na vše', async ({ page }) => {
    await room(page);
    const s0 = await page.evaluate(() => window.__bim!.scale());
    await clickAt(page, -150, 1500);
    await page.keyboard.press('z');
    const s1 = await page.evaluate(() => window.__bim!.scale());
    expect(s1).toBeGreaterThan(s0);
    await page.keyboard.press('Home');
    // Na širokém okně se místnost i levá stěna vejdou na výšku stejně – Home ale vycentruje celou místnost.
    expect(await page.evaluate(() => window.__bim!.scale())).toBeLessThanOrEqual(s1);
    const c = await px(page, 2000, 1500);
    const box = (await page.getByTestId('drawing-canvas').boundingBox())!;
    expect(Math.abs(c.x - (box.x + box.width / 2))).toBeLessThan(2);
  });
});
