// Dočasné kóty dalších prvků (STAV-interier; standard-rucni-kresleni 2.6). Přepínač docasne-koty-prvky-2.
import { expect, test, type Page } from './base.ts';
import { clickAt, px, temps } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'STAV-interier / Dočasné kóty dalších prvků';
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

const drains = (page: Page) =>
  page.evaluate(() =>
    Object.values(
      (window.__bim!.model() as unknown as { drains: Record<string, { point: { x: number } }> }).drains,
    ).map((d) => Math.round(d.point.x)),
  );

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&ukazka=docasne-koty-prvky-2&flags=docasne-koty-prvky-2');
});

test(`${T} 1: vpusť – klik, přepis čísla, tah a Zpět`, async ({ page }) => {
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 750));
  await clickAt(page, 2000, 3000);
  await expect.poll(async () => (await temps(page)).length).toBe(4);
  await rewrite(page, 'left', '1500');
  await expect.poll(() => drains(page)).toEqual([1500, 6000]);
  await page.keyboard.press('Control+z');
  await expect.poll(() => drains(page)).toEqual([2000, 6000]);
  const [from, to] = [await px(page, 2000, 3000), await px(page, 2600, 3000)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect.poll(async () => (await side(page, 'left'))?.value ?? 0).toBeGreaterThan(2400);
  await page.mouse.up();
  await expect.poll(async () => (await drains(page))[0]).toBeGreaterThan(2400);
});

test(`${T} 4: střešní okno – odstup od souseda se přepíše v rovině střechy`, async ({ page }) => {
  await page.evaluate(() => window.__bim!.setView(0.1, -2200, 750));
  const id = await page.evaluate(() => {
    const m = window.__bim!.model() as unknown as {
      slabOpenings: Record<string, { id: string; roofPlace?: { s: number } }>;
    };
    return Object.values(m.slabOpenings).find((o) => o.roofPlace)!.id;
  });
  const at = await page.evaluate((x) => {
    const m = window.__bim!.model() as unknown as {
      slabOpenings: Record<string, { outline: { x: number; y: number }[] }>;
    };
    const pts = m.slabOpenings[x]!.outline;
    return {
      x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
      y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    };
  }, id);
  await clickAt(page, at.x, at.y);
  await rewrite(page, 'right', '600');
  await expect.poll(async () => Math.round((await side(page, 'right'))?.value ?? 0)).toBe(600);
});
