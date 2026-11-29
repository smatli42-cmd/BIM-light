// Prohlížečové testy (hlášení uživatele 2026-11-28): „ve 3D nejsou vidět střechy“ – střechy ukázek jsou ve
// 3D vidět (kromě krov-skryti); „stěna po kliknutí, že horní vazba není připojena, je stejně pořád
// připojená ke střeše“ – Odpojit od střechy i volba Vršek „Nespojeno“ vrátí vršek stěny na její výšku
// ve 3D i v řezu.
import { expect, test, type Page } from '@playwright/test';
import { clickAt } from './helpers.ts';

const roofIds = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.__bim!.model().elements)
      .filter((e) => e.category === 'roof')
      .map((e) => e.id),
  );

for (const key of [
  'strechy-pozednice',
  'krov',
  'krov-generator',
  'krov-spojit',
  'dum',
  'strechy-s3',
  'strechy-typy-rez',
]) {
  test(`3D: střechy ukázky ${key} jsou ve 3D vidět`, async ({ page }) => {
    await page.setViewportSize({ width: 1700, height: 1000 });
    await page.goto(`./?ukazka=${key}&3d`);
    await page.waitForFunction(() => !!window.__bim3d?.drawn());
    const ids = await roofIds(page);
    expect(ids.length).toBeGreaterThan(0);
    await expect
      .poll(() => page.evaluate(() => window.__bim3d!.elements()))
      .toEqual(expect.arrayContaining(ids));
    await expect.poll(() => page.evaluate((id) => window.__bim3d!.hitOf(id), ids[0]!)).not.toBeNull();
  });
}

test('3D: krov-skryti má střechu ve 3D záměrně skrytou', async ({ page }) => {
  await page.goto('./?ukazka=krov-skryti&3d');
  await page.waitForFunction(() => !!window.__bim3d?.drawn());
  const ids = await roofIds(page);
  const shown = await page.evaluate(() => window.__bim3d!.elements());
  expect(ids.some((id) => shown.includes(id))).toBe(false);
});

/** Dům 6000 × 4000 (Zdivo 300), nadezdívka 1000, sedlová 40° se štíty vlevo a vpravo, stěny ke střeše. */
async function house(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?3d');
  await page.waitForFunction(() => !!window.__bim && !!window.__bim3d);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  const [dx, dy] = [Math.round(c.x) - c.x, Math.round(c.y) - c.y];
  await page.evaluate(([x, y]) => window.__bim!.setView(0.1, 300 + x, 500 + y), [dx, dy] as const);
  return page.evaluate(() => {
    const h = window.__bim!;
    const ids = h.run('wall.rectangle', {
      storeyId: h.storeyId(),
      typeId: h.typeId('Zdivo 300'),
      a: { x: 0, y: 0 },
      b: { x: 6000, y: 4000 },
    });
    h.run('wall.setHeight', {
      wallIds: ids,
      height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    const typeId = Object.values(h.model().roofTypes).find((t) => t.mark === 'R1')!.id;
    h.run('roof.create', {
      storeyId: h.storeyId(),
      typeId,
      rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 4300 } },
      shape: 'gable',
      slope: 40,
      refOffset: 1000,
    });
    h.run('wall.attachRoof', { wallIds: ids });
    // Řez podél osy x přes hřeben (y = 2000) protne obě štítové zdi; u = x + 1000.
    const [sectionId] = h.run('section.create', { start: { x: -1000, y: 2000 }, end: { x: 7000, y: 2000 } });
    const left = Object.values(h.model().elements).find(
      (e) => e.category === 'wall' && e.path.start.x === 0 && e.path.end.x === 0,
    )!.id;
    return { left, sectionId: sectionId! };
  });
}

/** Stav levé štítové zdi: vazba, vršek ve 3D a zda ji řez trefí ve výšce 2000 (nad nadezdívkou). */
const state = (page: Page, ids: { left: string; sectionId: string }) =>
  page.evaluate(({ left, sectionId }) => {
    const h = window.__bim!;
    const row = (h.query('wall.roofTop', { wallIds: [left] }) as { attachedRoofId: string | null }[])[0]!;
    const picked = h.query('section.pick', { sectionId, u: 850, z: 2000 }) as string[];
    return {
      attached: !!row.attachedRoofId,
      top3d: window.__bim3d!.topOf(left),
      inSection: picked.includes(left),
    };
  }, ids);

test('odpojení: info box stěny → Odpojit od střechy vrátí vršek na výšku stěny ve 3D i v řezu', async ({
  page,
}) => {
  const ids = await house(page);
  await expect.poll(async () => (await state(page, ids)).top3d).toBeGreaterThan(2500);
  expect((await state(page, ids)).inSection).toBe(true);
  await clickAt(page, -150, 1000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().walls)).toEqual([ids.left]);
  await expect(page.getByTestId('h-top-kind')).toHaveValue('roof');
  await page.getByTestId('wall-roof-detach').click();
  await expect.poll(() => state(page, ids)).toEqual({ attached: false, top3d: 1000, inSection: false });
  await expect(page.getByTestId('h-top-kind')).toHaveValue('height');
});

test('odpojení: volba Vršek „Nespojeno“ u stěny připojené ke střeše ji odpojí (jeden krok, Ctrl+Z)', async ({
  page,
}) => {
  const ids = await house(page);
  await clickAt(page, -150, 1000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().walls)).toEqual([ids.left]);
  await page.getByTestId('h-top-kind').selectOption('height');
  await expect.poll(() => state(page, ids)).toEqual({ attached: false, top3d: 1000, inSection: false });
  await expect(page.getByTestId('wall-roof-attach')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await state(page, ids)).attached).toBe(true);
  await expect.poll(async () => (await state(page, ids)).top3d).toBeGreaterThan(2500);
});

test('připomínka 2026-11-29 / vršek stěny: po odpojení je v seznamu Vršek dál „Ke střeše“ a znovu připojí', async ({
  page,
}) => {
  const ids = await house(page);
  await clickAt(page, -150, 1000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().walls)).toEqual([ids.left]);
  await page.getByTestId('h-top-kind').selectOption('height');
  await expect.poll(async () => (await state(page, ids)).attached).toBe(false);
  await expect(page.getByTestId('h-top-kind').locator('option', { hasText: 'Ke střeše' })).toHaveCount(1);
  await page.getByTestId('h-top-kind').selectOption({ label: 'Ke střeše' });
  await expect.poll(async () => (await state(page, ids)).attached).toBe(true);
  await expect.poll(async () => (await state(page, ids)).top3d).toBeGreaterThan(2500);
});
