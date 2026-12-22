// Dočasné kóty trámu, sloupku a schodiště (STAV-interier; standard-rucni-kresleni 2.6), přepínač docasne-koty-prvky.
import { expect, test, type Page } from './base.ts';
import { clickAt, px, temps } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'STAV-interier / Dočasné kóty trámu, sloupku a schodiště';
interface Beam {
  category: string;
  role?: string;
  start: { x: number; y: number };
}

const beams = (page: Page, role: string) =>
  page.evaluate(
    (r) =>
      Object.values((window.__bim!.model() as unknown as { elements: Record<string, Beam> }).elements)
        .filter((e) => e.category === 'beam' && e.role === r)
        .map((e) => e.start),
    role,
  );
const side = async (page: Page, name: string) => (await temps(page)).find((t) => t.key.endsWith(`-${name}`));

async function rewrite(page: Page, name: string, value: string) {
  await expect.poll(async () => !!(await side(page, name))).toBe(true);
  const t = (await side(page, name))!;
  await page.mouse.click(t.text.x, t.text.y);
  const input = page.getByTestId('value-edit');
  await expect(input).toBeVisible();
  await page.keyboard.type(value);
  await input.press('Enter');
}

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&ukazka=docasne-koty-prvky&flags=docasne-koty-prvky');
});

test(`${T} 1: krokev – přepis čísla ji posune, sousední stojí, Zpět vrátí`, async ({ page }) => {
  await page.evaluate(() => window.__bim!.setView(0.1, 100, 750));
  await clickAt(page, 4500, 3000);
  await expect.poll(async () => (await temps(page)).length).toBe(2);
  await rewrite(page, 'left', '900');
  const xs = async () => (await beams(page, 'rafter')).filter((p) => p.y < 0).map((p) => p.x);
  await expect.poll(xs).toContain(4400);
  expect(await xs()).toEqual(expect.arrayContaining([3500, 5500]));
  await page.keyboard.press('Control+z');
  await expect.poll(xs).toContain(4500);
});

test(`${T} 5 a 7: schodiště – kóty při tažení, 0 přirazí ke stěně`, async ({ page }) => {
  await page.evaluate(() => window.__bim!.setView(0.1, -1000, 750));
  await clickAt(page, 13400, 1700);
  await expect.poll(async () => (await temps(page)).length).toBe(4);
  const before = (await side(page, 'left'))!.value;
  const [from, to] = [await px(page, 13100, 1700), await px(page, 13400, 1700)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect.poll(async () => (await side(page, 'left'))?.value ?? 0).toBeGreaterThan(before + 150);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await rewrite(page, 'left', '0');
  await expect.poll(async () => await side(page, 'left')).toBeUndefined();
});
