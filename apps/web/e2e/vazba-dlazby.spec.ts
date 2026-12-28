// Prohlížečové testy vazby a natočení spárořezu (prvky stavby 9): ukázka povrchy-typy, změna natočení
// a vazby v okně typů (sekce Povrch, Rozhodl Code 24) se hned projeví ve spárořezu (covering.joints – zdroj
// půdorysu, 3D i výkresu obkladu).
import { expect, test, type Page } from './base.ts';
import { typeKind, typeRow, typeSection } from './helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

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

/** Z úpravy na její povrch a jeho dílec a spáru. */
async function openFormat(page: Page) {
  await typeSection(page, 'look');
  await page.getByTestId('covering-look-edit').click();
  await typeSection(page, 'fmt');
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
  await openTypeEditor(page);
  const dialog = page.getByTestId('type-editor-dialog');
  await typeKind(page, 'coverings');
  await typeRow(page, 'Dlažba 300×300 pod 45°').click();
  await openFormat(page);
  await expect(dialog.getByTestId('look-angle')).toHaveValue('45');
  await dialog.getByTestId('look-angle').fill('0');
  await dialog.getByTestId('look-angle').press('Tab');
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
  await openTypeEditor(page);
  await typeKind(page, 'coverings');
  await page.locator('.fp-type').filter({ hasText: 'Obklad metro' }).click();
  await openFormat(page);
  await page.getByTestId('look-bond-stack').click();
  await expect.poll(longest).toBeGreaterThan(1000);
});
