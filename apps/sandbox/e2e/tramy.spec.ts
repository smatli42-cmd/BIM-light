// Prohlížečové testy trámů krovu S4a (zadání koordinátora 2026-11-28): nástroj Trám v půdorysu (dva kliky,
// výšky z info boxu), výběr klikem a info box, úchop konce, kopie v rozteči z info boxu; v okně řezu
// kreslení trámu ve skutečné výšce (bod řezu = 3D bod) a Del.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, open } from './helpers.ts';

interface BeamRow {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
}

const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;

async function setNumber(page: Page, testid: string, value: string) {
  const f = page.getByTestId(testid);
  await f.fill(value);
  await f.press('Enter');
}

test('S4a / půdorys: nástroj Trám – dva kliky, výšky z info boxu, výběr, úchop konce, kopie v rozteči', async ({
  page,
}) => {
  await open(page);
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-role').selectOption('purlin');
  await setNumber(page, 'new-beam-start-z', '2400');
  await setNumber(page, 'new-beam-end-z', '2400');
  await clickAt(page, 0, 0);
  await clickAt(page, 4000, 0);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(1);
  const [b] = await beams(page);
  expect(b!.role).toBe('purlin');
  expect([b!.start, b!.end]).toEqual([
    { x: 0, y: 0, z: 2400 },
    { x: 4000, y: 0, z: 2400 },
  ]);
  // Výběr klikem do trámu a info box.
  await page.keyboard.press('Escape');
  await clickAt(page, 2000, 30);
  await expect
    .poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams)
    .toEqual([b!.id]);
  await expect(page.getByTestId('beam-length')).toHaveText('4000 mm');
  // Úchop konce: tažení na x = 5000 (Alt bez přichycení), výška zůstane.
  await clickAt(page, 4000, 0);
  await clickAt(page, 5000, 0, 'Alt');
  await expect.poll(async () => (await beams(page))[0]!.end).toEqual({ x: 5000, y: 0, z: 2400 });
  // Kopie v rozteči 1000 po ose Y, 2×.
  await page.getByTestId('beam-array-dir').selectOption('y');
  await setNumber(page, 'beam-array-spacing', '1000');
  await setNumber(page, 'beam-array-count', '2');
  await page.getByTestId('beam-array-run').click();
  await expect.poll(async () => (await beams(page)).map((x) => x.start.y)).toEqual([0, 1000, 2000]);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await beams(page)).length).toBe(1);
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

test('S4a / řez: scéna krov – trám nakreslený v řezu leží ve skutečné výšce v rovině řezu, Del smaže', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  const before = (await beams(page)).length;
  await page.getByTestId('tool-beam').click();
  await page.getByTestId('new-beam-role').selectOption('collar');
  // Kleština v řezu: z u = 3000 do u = 7000 ve výšce 1800 (Alt = bez přichycení).
  const sec = await page.evaluate(
    () => Object.values(window.__bim!.model().sections).find((s) => s.name === 'Řez A')!.id,
  );
  const u = (y: number) =>
    page.evaluate(
      ([id, y]) => {
        const b = window.__bim!;
        const pt = b.query('section.modelPoint', { sectionId: id, u: 0, z: 0 }) as { y: number };
        return y - pt.y;
      },
      [sec, y] as const,
    );
  await clickSection(page, await u(3000), 1800, 'Alt');
  await clickSection(page, await u(5000), 1800, 'Alt');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await beams(page)).length).toBe(before + 1);
  const added = (await beams(page)).at(-1)!;
  expect(added.role).toBe('collar');
  // Bod v rovině řezu (x = 2520), y a výška podle kliku (± 1 px výkresu).
  const near = (a: number, b: number) => Math.abs(a - b) <= 20;
  expect(Math.round(added.start.x)).toBe(2520);
  expect(near(added.start.y, 3000) && near(added.end.y, 5000)).toBe(true);
  expect(near(added.start.z, 1800) && near(added.end.z, 1800)).toBe(true);
  // Výběr trámu v řezu a Del.
  await page.keyboard.press('Escape');
  await clickSection(page, await u(4000), 1800);
  await expect
    .poll(async () => (await page.evaluate(() => window.__bim!.selection())).beams)
    .toEqual([added.id]);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await beams(page)).length).toBe(before);
});
