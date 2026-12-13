// Přesun a kopie s pomocnou čarou pro všechny prvky (pravidla-interakce: Přesun a kopie s pomocnou čarou).
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo, open, room, run, selection, walls, wall } from './helpers.ts';

type P3 = { x: number; y: number; z: number };
interface BeamRow {
  id: string;
  start: P3;
  end: P3;
}
const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;

async function beam(page: Page, start: P3, end: P3): Promise<string> {
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = await run(page, 'beam.create', { storeyId, start, end });
  return id as string;
}

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('pravidla-interakce / přesun a kopie (všechny prvky)', () => {
  test('přesun a kopie 1: základní bod se přichytí i k vybrané příčce (originálu), ne jen k obvodu', async ({
    page,
  }) => {
    const perimeter = await room(page);
    const part = await wall(page, { x: 2000, y: 500 }, { x: 2000, y: 2500 });
    await clickAt(page, 2000, 1500);
    expect((await selection(page)).walls).toEqual([part]);
    await page.keyboard.press('k');
    // Základní bod 30 mm vedle líce příčky (x = 2000): přichytí se k líci příčky, od připomínky 2026-12-13 ke
    // středu výběru (= střed příčky) jako u Otočit (body testu po celých px).
    await moveTo(page, 2030, 1500);
    const snap = await page.evaluate(() => window.__bim!.overlay().snap);
    expect(['líc', 'střed', 'střed výběru']).toContain(snap?.label);
    expect(snap?.point.x).toBeCloseTo(2000, 3);
    await clickAt(page, 2030, 1500);
    // Cíl na vnitřním líci levé obvodové stěny (x = 0).
    await clickAt(page, 30, 1500);
    await page.keyboard.press('Escape');
    const copies = (await walls(page)).filter(
      (w) => w.id !== part && !perimeter.includes(w.id) && Math.abs(w.path.start.x - w.path.end.x) < 1,
    );
    expect(copies.length).toBe(1);
    // Kopie leží přesně na líci a ve stejné výšce jako příčka (bez posunu o zaokrouhlení bodu).
    expect(copies[0]!.path.start.x).toBeCloseTo(0, 3);
    expect(copies[0]!.path.start.y).toBeCloseTo(500, 3);
  });

  test('přesun a kopie 2, 4: trám – kopie o napsanou vzdálenost, Tab = úhel, další kopie od poslední, Esc končí', async ({
    page,
  }) => {
    const id = await beam(page, { x: 0, y: 0, z: 2000 }, { x: 0, y: 3000, z: 2000 });
    await clickAt(page, 0, 1500);
    expect((await selection(page)).beams).toEqual([id]);
    await page.keyboard.press('k');
    await page.getByTestId('opt-copy-last').check();
    await clickAt(page, 0, 0, 'Alt');
    await moveTo(page, 800, 30);
    await page.keyboard.type('1000');
    await page.keyboard.press('Enter');
    // Druhá kopie: od poslední kopie, napsaná vzdálenost i úhel (Tab) – 1000 mm pod 90° = +y.
    await page.keyboard.type('1000');
    await page.keyboard.press('Tab');
    await page.keyboard.type('90');
    await page.keyboard.press('Enter');
    await page.keyboard.type('500');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => window.__bim!.tool())).toBe('select');
    const starts = (await beams(page)).map((b) => [Math.round(b.start.x), Math.round(b.start.y), b.start.z]);
    expect(starts).toHaveLength(4);
    expect(starts).toContainEqual([1000, 0, 2000]);
    expect(starts).toContainEqual([1000, 1000, 2000]);
    // Třetí kopie: úhel z Tabu zůstal vymazaný → směr podle myši (od poslední kopie).
    expect(starts.every((p) => p[2] === 2000)).toBe(true);
  });

  test('přesun a kopie 1: pomocná čára přichytí směr po 15° (kopie stěny pod 30°)', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 0, y: 3000 });
    await clickAt(page, -150, 1500);
    await page.keyboard.press('k');
    await clickAt(page, 0, 0);
    const a = (31.5 * Math.PI) / 180;
    await moveTo(page, 4000 * Math.cos(a), 4000 * Math.sin(a));
    await page.keyboard.type('2000');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    const copy = (await walls(page)).find((w) => w.path.start.x > 1)!;
    expect(copy.path.start.x).toBeCloseTo(2000 * Math.cos(Math.PI / 6), 3);
    expect(copy.path.start.y).toBeCloseTo(1000, 3);
  });

  test('přesun a kopie 5: pole 6 × 4200 podél pomocné čáry (rozteč) a 6 na 4200 (celková délka)', async ({
    page,
  }) => {
    await beam(page, { x: 0, y: 0, z: 0 }, { x: 0, y: 3000, z: 0 });
    await clickAt(page, 0, 1500);
    await page.keyboard.press('p');
    await page.getByTestId('opt-array-count').fill('6');
    await clickAt(page, 0, 0, 'Alt');
    await moveTo(page, 3000, 20);
    await page.keyboard.type('4200');
    await page.keyboard.press('Enter');
    const xs = (await beams(page)).map((b) => Math.round(b.start.x)).sort((p, q) => p - q);
    expect(xs).toEqual([0, 4200, 8400, 12600, 16800, 21000]);
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await beams(page)).length).toBe(1);
    await clickAt(page, 0, 1500);
    await page.keyboard.press('p');
    await page.getByTestId('opt-array-distribute').check();
    await clickAt(page, 0, 0, 'Alt');
    await moveTo(page, 3000, 20);
    await page.keyboard.type('4200');
    await page.keyboard.press('Enter');
    const ys = (await beams(page)).map((b) => Math.round(b.start.x)).sort((p, q) => p - q);
    expect(ys).toEqual([0, 840, 1680, 2520, 3360, 4200]);
  });
});

async function at(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function clickSection(page: Page, u: number, z: number, mod?: 'Alt') {
  const p = await at(page, u, z);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  if (mod) await page.keyboard.down(mod);
  await page.mouse.down();
  await page.mouse.up();
  if (mod) await page.keyboard.up(mod);
}

test('pravidla-interakce / přesun a kopie 3: kopie trámu v okně řezu zůstane v rovině řezu (kolmo nic)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  const sec = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez A')!.id,
  );
  const origin = await page.evaluate(
    (id) =>
      window.__bim!.query('section.modelPoint', { sectionId: id, u: 0, z: 0 }) as { x: number; y: number },
    sec,
  );
  // Kleština v rovině řezu (x = 2520) mezi y 3000 a 5000 ve výšce 1800 nad podlažím.
  const id = await beam(page, { x: origin.x, y: 3000, z: 1800 }, { x: origin.x, y: 5000, z: 1800 });
  const before = (await beams(page)).length;
  const elev = await page.evaluate(() => {
    const b = window.__bim!;
    return b.model().storeys[b.storeyId()]!.elevation;
  });
  await clickSection(page, 4000 - origin.y, 1800 + elev);
  await expect.poll(async () => (await selection(page)).beams).toEqual([id]);
  await page.keyboard.press('k');
  await clickSection(page, 3000 - origin.y, 1800 + elev, 'Alt');
  await page.keyboard.type('600');
  await page.keyboard.press('Tab');
  await page.keyboard.type('90');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(before + 1);
  const copy = (await beams(page)).find((b) => b.id !== id && Math.abs(b.start.z - 2400) < 1)!;
  expect(copy.start.x).toBeCloseTo(origin.x, 1);
  expect(copy.start.y).toBeCloseTo(3000, 1);
  expect(copy.end.y).toBeCloseTo(5000, 1);
});
