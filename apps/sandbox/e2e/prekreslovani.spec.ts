// Prohlížečové testy mezipaměti kresby (revize 54-1, 61-2): po změně modelu je na plátně nový stav, ne kresba
// z mezipaměti; Zpět a Znovu vrátí správnou kresbu; řez se po změně modelu překreslí a pohyb myši ho nemění.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, dragPx, model, moveTo, open, px, wall, wallById, type Pt } from './helpers.ts';

/** Počet tmavých pixelů plátna půdorysu v obdélníku daném dvěma body v mm modelu (čáry a šrafy stěny). */
async function ink(page: Page, a: Pt, b: Pt): Promise<number> {
  const [p, q] = [await px(page, a.x, a.y), await px(page, b.x, b.y)];
  return page.evaluate(
    ([x0, y0, x1, y1]) => {
      const c = document.querySelector<HTMLCanvasElement>('[data-testid="drawing-canvas"]')!;
      const r = c.getBoundingClientRect();
      const k = c.width / r.width;
      const x = Math.round((Math.min(x0, x1) - r.left) * k);
      const y = Math.round((Math.min(y0, y1) - r.top) * k);
      const w = Math.max(1, Math.round(Math.abs(x1 - x0) * k));
      const h = Math.max(1, Math.round(Math.abs(y1 - y0) * k));
      const d = c.getContext('2d')!.getImageData(x, y, w, h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i]! + d[i + 1]! + d[i + 2]! < 300 && d[i + 3]! > 200) n++;
      return n;
    },
    [p.x, p.y, q.x, q.y] as const,
  );
}

/** Pár pohybů myši nad prázdným místem výkresu (překreslení bez změny modelu). */
async function wiggle(page: Page) {
  for (const [x, y] of [
    [3000, -800],
    [3400, -600],
    [2800, -900],
    [3200, -700],
  ] as const)
    await moveTo(page, x, y);
}

test('revize 54-1: po tažení uzlu stěny je na plátně nový stav; Zpět a Znovu vrátí správnou kresbu', async ({
  page,
}) => {
  await open(page);
  const id = await wall(page, { x: 0, y: 0 }, { x: 0, y: 2000 });
  // Tělo stěny (tloušťka vlevo) a místo nad ní, kam se stěna protáhne.
  const body = [
    { x: -300, y: 500 },
    { x: 0, y: 1500 },
  ] as const;
  const above = [
    { x: -300, y: 2600 },
    { x: 0, y: 3200 },
  ] as const;
  await expect.poll(() => ink(page, ...body)).toBeGreaterThan(20);
  await wiggle(page);
  const empty = await ink(page, ...above);
  await clickAt(page, -150, 1000);
  const g = (await page.evaluate(() => window.__bim!.grips())).find((x) => x.end === 'end')!;
  await dragPx(page, g.at, await px(page, 0, 3500));
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(3500, 6);
  await page.keyboard.press('Escape');
  await wiggle(page);
  await expect.poll(() => ink(page, ...above)).toBeGreaterThan(empty + 20);
  const drawn = await ink(page, ...above);
  await page.keyboard.press('Control+z');
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(2000, 6);
  await expect.poll(() => ink(page, ...above)).toBe(empty);
  await wiggle(page);
  expect(await ink(page, ...above)).toBe(empty);
  await page.keyboard.press('Control+y');
  expect((await wallById(page, id)).path.end.y).toBeCloseTo(3500, 6);
  await wiggle(page);
  await expect.poll(() => ink(page, ...above)).toBe(drawn);
});

test('revize 61-2: řez vedle půdorysu se po změně modelu a po Zpět překreslí, pohyb myši ho nemění', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rezy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('layout-2').click();
  await page.getByTestId('drawing-canvas-passive').click({ position: { x: 200, y: 200 } });
  await page.getByTestId('open-section-Řez A').click();
  // Aktivní je zpět půdorys vlevo, řez zůstane vpravo jako neaktivní okno.
  await page.getByTestId('drawing-canvas-passive').click({ position: { x: 200, y: 200 } });
  const section = page.getByTestId('section-canvas-passive');
  const count = async () => Number(await section.getAttribute('data-primitives'));
  await expect.poll(count).toBeGreaterThan(10);
  const before = await count();
  const box = (await page.getByTestId('drawing-canvas').boundingBox())!;
  for (let i = 0; i < 6; i++) await page.mouse.move(box.x + 150 + i * 30, box.y + 300 + i * 10);
  expect(await count()).toBe(before);
  const ids = Object.values((await model(page)).elements)
    .filter((e) => e.category === 'wall')
    .map((w) => w.id);
  await page.evaluate((w) => window.__bim!.run('selection.delete', { wallIds: w }), ids);
  await expect.poll(count).toBeLessThan(before);
  await page.mouse.move(box.x + 200, box.y + 320);
  await page.keyboard.press('Control+z');
  await expect.poll(count).toBe(before);
});
