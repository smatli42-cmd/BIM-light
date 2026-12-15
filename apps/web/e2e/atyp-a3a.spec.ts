// Atyp A3a (navrh-atyp-nabytek-2 kap. 5, přepínač atyp-a3a, ukázka atyp-a3a): editor profilu na společné
// ploše 2D tvarů – obrys lomenou čárou s délkami číslem a Enterem, Zpět; řídicí celková kóta přepsaná číslem.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

interface Row {
  id: string;
  name: string;
  width: number;
  height: number;
}

const profiles = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('profile.list', {}) as { profiles: Row[] }).profiles);

/** Bod profilu (mm, y nahoru) na stránce podle data-view plátna. */
async function at(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('profile-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  return { x: box.x + x * v.s + v.ox, y: box.y + v.oy - y * v.s };
}

async function move(page: Page, x: number, y: number) {
  const p = await at(page, x, y);
  await page.mouse.move(p.x, p.y);
}

async function typeLength(page: Page, digits: string) {
  for (const d of digits) await page.keyboard.press(d);
  await page.keyboard.press('Enter');
}

test('navrh-atyp-nabytek-2 A3a příklad 2: obrys 60 × 30 lomenou čarou s délkami číslem, Zpět ho vrátí', async ({
  page,
}) => {
  await openFlag(page, '&flags=atyp-a3a');
  await page.getByTestId('tab-profiles').click();
  await page.getByTestId('profile-new').click();
  await page.getByTestId('profile-new-empty').click();
  await page.getByTestId('profile-tool-polyline').click();
  const p0 = await at(page, 0, 0);
  await page.mouse.click(p0.x, p0.y);
  await move(page, 20, 0);
  await typeLength(page, '60');
  await move(page, 60, 15);
  await typeLength(page, '30');
  await move(page, 40, 30);
  await typeLength(page, '60');
  const close = await at(page, 0, 0);
  await page.mouse.click(close.x, close.y);
  await expect(page.getByTestId('profile-size')).toContainText('60 × 30');
  const drawn = (await profiles(page)).at(-1)!;
  expect([drawn.width, drawn.height]).toEqual([60, 30]);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await profiles(page)).at(-1)!.width).toBe(0);
});

test('navrh-atyp-nabytek-2 A3a příklad 1: klik na celkovou kótu vlysu a číslo 50 – profil 50 × 20', async ({
  page,
}) => {
  await openFlag(page, '&flags=atyp-a3a&ukazka=atyp-a3a');
  await page.getByTestId('tab-profiles').click();
  await page.getByTestId('profile-item-Vlys 60').click();
  await expect(page.getByTestId('profile-size')).toContainText('60 × 20');
  const p = await at(page, 30, -12);
  await page.mouse.click(p.x, p.y);
  const input = page.getByTestId('profile-dim-input');
  await expect(input).toBeFocused();
  await input.fill('50');
  await input.press('Enter');
  await expect(page.getByTestId('profile-size')).toContainText('50 × 20');
  const vlys = (await profiles(page)).find((x) => x.name === 'Vlys 60')!;
  expect(vlys.width).toBe(50);
});
