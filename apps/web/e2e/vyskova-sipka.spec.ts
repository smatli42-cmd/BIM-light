// Prohlížečové testy výškové kóty šipkou s odkazovou čarou (vzor uživatele 2026-11-30, detail skladby R1):
// nástroj Výšková kóta s tvarem „šipka“ vloží kótu na hranici vrstev skladby, tažení ramene nechá hrot na
// místě (mění lom a stranu), karta kóty přepne tvar zpět na praporek.
import { expect, test, type Page } from './base.ts';
import { palTool } from './rozhrani-helpers.ts';

async function at(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function click(page: Page, u: number, z: number) {
  const p = await at(page, u, z);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
}

interface Dim {
  id: string;
  at: number;
  marker?: string;
  rise?: number;
  side?: string;
  ref: { kind: string; boundary?: number };
}
const dims = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().levelDims ?? {})) as Promise<Dim[]>;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vyskova-sipka');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
});

test('vzor uživatele / nástroj: tvar „šipka“ a klik na hranici vrstev EPS / štěrk vloží šipku na tu hranici', async ({
  page,
}) => {
  await palTool(page, 'levelDim');
  await page.getByTestId('level-section-marker-default').selectOption('arrow');
  const before = (await dims(page)).length;
  await click(page, 2000, 7901);
  await expect.poll(async () => (await dims(page)).length).toBe(before + 1);
  const d = (await dims(page)).at(-1)!;
  expect(d.marker).toBe('arrow');
  expect(d.ref).toMatchObject({ kind: 'layer', boundary: 1 });
});

test('vzor uživatele / tažení: rameno s hodnotou jde doleva a výš, hrot zůstane; karta přepne na praporek', async ({
  page,
}) => {
  // Kóta +7,951 na horním líci (hrot u = 1300), rameno vpravo, lom 4 mm × 1:20 = 80 mm.
  const top = (await dims(page)).find((d) => d.ref.kind === 'layer' && d.ref.boundary === 0)!;
  await click(page, 1300 + 150, 7951 + 80 + 30);
  await expect(page.getByTestId('level-value')).toHaveText('+7,951');
  await expect(page.getByTestId('level-section-marker')).toHaveValue('arrow');
  const a = await at(page, 1300 + 150, 7951 + 80 + 30);
  const b = await at(page, 1300 - 300, 7951 + 160);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await dims(page)).find((d) => d.id === top.id)?.side).toBe('left');
  const moved = (await dims(page)).find((d) => d.id === top.id)!;
  expect(moved.at).toBe(top.at);
  expect(moved.rise).toBeGreaterThan(6);
  await page.getByTestId('level-section-marker').selectOption('flag');
  await expect.poll(async () => (await dims(page)).find((d) => d.id === top.id)?.marker).toBe('flag');
});
