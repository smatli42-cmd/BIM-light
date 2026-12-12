// Prohlížečové testy vazby a natočení spárořezu (prvky stavby 9): ukázka povrchy-typy, změna natočení
// a vazby v okně typů (sekce Povrch, Rozhodl Code 24) se hned projeví ve spárořezu (covering.joints – zdroj
// půdorysu, 3D i výkresu obkladu).
import { expect, test, type Page } from './base.ts';

interface Joints {
  place: string;
  typeId: string;
  segments: { a: { x: number; y: number }; b: { x: number; y: number } }[];
}

const joints = (page: Page) =>
  page.evaluate(() => window.__bim!.query('covering.joints', {}) as unknown) as Promise<Joints[]>;

/** Podíl úhlopříčných spár podlahy. */
async function diagonal(page: Page) {
  const s = (await joints(page)).find((j) => j.place === 'floor')!.segments;
  const d = s.filter((x) => Math.abs(Math.abs(x.b.x - x.a.x) - Math.abs(x.b.y - x.a.y)) < 0.3);
  return d.length / s.length;
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=povrchy-typy');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().rooms).length > 0);
});

test('rozhodnuti-prvky-stavby / 9: natočení dlažby 45° → 0° v okně typů, Zpět vrátí úhlopříčku', async ({
  page,
}) => {
  await expect.poll(() => diagonal(page)).toBe(1);
  await page.getByTestId('tab-types').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('type-kind-coverings').click();
  await dialog.getByTestId('covering-type-row').filter({ hasText: 'Dlažba 300×300 pod 45°' }).click();
  const editor = dialog.getByTestId('covering-type-editor');
  await expect(editor.getByTestId('appearance-angle')).toHaveValue('45');
  await editor.getByTestId('appearance-angle').fill('0');
  await editor.getByTestId('appearance-angle').press('Tab');
  await expect.poll(() => diagonal(page)).toBe(0);
  await dialog.getByTestId('type-editor-close').click();
  await page.getByTestId('undo').click();
  await expect.poll(() => diagonal(page)).toBe(1);
});

test('rozhodnuti-prvky-stavby / 9: vazba obkladu na střih dá průběžné svislé spáry', async ({ page }) => {
  const longest = async () => {
    const wall = (await joints(page)).filter((j) => j.place === 'wall').flatMap((j) => j.segments);
    return Math.max(...wall.filter((s) => s.a.x === s.b.x).map((s) => Math.abs(s.b.y - s.a.y)));
  };
  expect(await longest()).toBeLessThanOrEqual(102.1);
  await page.getByTestId('tab-types').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await dialog.getByTestId('type-kind-coverings').click();
  await dialog.getByTestId('covering-type-row').filter({ hasText: 'Obklad metro' }).click();
  await dialog.getByTestId('covering-type-editor').getByTestId('appearance-bond').selectOption('stack');
  await expect.poll(longest).toBeGreaterThan(1000);
});
