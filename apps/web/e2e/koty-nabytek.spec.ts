// Dočasné kóty nábytku (?flags=docasne-koty; STAV-interier, Dočasné kóty nábytku; standard-rucni-kresleni 2.6).
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo, px, temps } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'STAV-interier / Dočasné kóty nábytku';
type Items = Record<string, { point: { x: number; y: number }; rotation: number }>;

const items = (page: Page) =>
  page.evaluate(() => (window.__bim!.model() as unknown as { items: Items }).items);
const side = async (page: Page, name: string) => (await temps(page)).find((t) => t.key.endsWith(`-${name}`));

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&ukazka=docasne-koty&flags=docasne-koty');
  await page.evaluate(() => window.__bim!.setView(0.1, 5000, 3500));
});

test(`${T} 1 a 3: klik na stolek ukáže odstupy, přepis čísla ho posune, Esc nic, Zpět vrátí`, async ({
  page,
}) => {
  await clickAt(page, 5200, 1900);
  await expect.poll(async () => (await temps(page)).length).toBe(4);
  const table = Object.entries(await items(page)).find(
    ([, i]) => i.point.x === 5200 && i.point.y === 1700,
  )![0];
  const back = (await side(page, 'back'))!;
  await page.mouse.click(back.text.x, back.text.y);
  const input = page.getByTestId('value-edit');
  await expect(input).toBeVisible();
  await page.keyboard.type('999');
  await input.press('Escape');
  expect((await items(page))[table]!.point.y).toBe(1700);
  await page.mouse.click(back.text.x, back.text.y);
  await expect(input).toBeVisible();
  await page.keyboard.type('450');
  await input.press('Enter');
  await expect.poll(async () => (await side(page, 'back'))!.value).toBeCloseTo(450, 3);
  expect((await items(page))[table]!.point.y).toBeCloseTo(1700 - (back.value - 450), 3);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await items(page))[table]!.point.y).toBeCloseTo(1700, 6);
});

test(`${T} 5: kóty jsou vidět při tažení i při vkládání předmětu`, async ({ page }) => {
  const from = await px(page, 5200, 1900);
  const to = await px(page, 5200, 2300);
  await page.mouse.click(from.x, from.y);
  const before = (await side(page, 'back'))!.value;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await expect.poll(async () => (await side(page, 'back'))!.value).toBeGreaterThan(before + 200);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.getByTestId('pal-tool-item').click();
  await moveTo(page, 8000, 1200);
  await expect.poll(async () => (await temps(page)).some((t) => t.key.startsWith('fd-new-'))).toBe(true);
});
