// Podhledy P5 (docs/navrh-podhledy.md, maketa): obývací pokoj od prázdné místnosti jen levým tlačítkem, pohled na strop,
// dvě okna, tvary hran klikem do výkresu a velký řez s kótami.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

const open = async (page: import('@playwright/test').Page, sample: string) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => !!window.__bim);
};

test('navrh-podhledy P5: obývák z makety nejvýš na 25 kliknutí, jedno Zpět odebere poslední krok', async ({
  page,
}) => {
  await open(page, 'podhledy');
  let clicks = 0;
  const tap = (id: string) => (clicks++, page.getByTestId(id).first().click());
  const click = async (x: number, y: number) => {
    clicks++;
    const p = await px(page, x, y);
    await page.mouse.move(p.x, p.y);
    await page.mouse.click(p.x, p.y);
  };
  await tap('pal-ceiling');
  await tap('ceiling-preset-band');
  await click(5000, 1500);
  await expect(page.locator('.windows.stacked')).toBeVisible();
  await expect(page.getByTestId('two-windows')).toHaveAttribute('aria-pressed', 'true');
  await tap('ceiling-add-drop');
  clicks++;
  const [a, b] = [await px(page, 20, 4980), await px(page, 3600, 3500)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('ceiling-level-width')).toHaveValue('3600');
  await tap('ceiling-tab-add');
  await tap('ceiling-add-island');
  await click(1900, 2300);
  await tap('ceiling-tab-add');
  await tap('ceiling-kind-led');
  await tap('ceiling-level-close');
  await tap('ceiling-kind-curtain');
  await click(3600, 100);
  await expect(page.getByTestId('infobox-title')).toHaveText('Záclonový kaslík');
  await expect(page.getByTestId('ceiling-edge-section')).toContainText('200');
  await tap('ceiling-edge-close');
  await tap('ceiling-tab-set');
  expect(clicks).toBeLessThanOrEqual(25);
  await expect(page.getByTestId('ceiling-area')).toContainText('34,56');
  await expect(page.getByTestId('ceiling-led')).toContainText('21,30');
  await expect(page.getByTestId('status-clear-height')).toContainText(/Světlá výška 2.450 mm/);
  await page.getByTestId('undo').click();
  await expect(page.getByTestId('ceiling-area')).toContainText('36,00');
});

test('navrh-podhledy P5: dvě okna jdou vypnout i zapnout a dělítko mění jejich výšku', async ({ page }) => {
  await open(page, 'podhledy-strop');
  const two = page.getByTestId('two-windows');
  await two.click();
  // Otevřený půdorys nahoře zůstane, jen se pod něj přidá řez.
  await expect(page.getByTestId('window').locator('.view-label')).toContainText('Půdorys');
  await expect(page.getByTestId('section-label-passive')).toHaveText('Řez A, horní část');
  const top = page.locator('.windows.stacked > .window').first();
  const before = (await top.boundingBox())!.height;
  const bar = (await page.locator('.windows.stacked > .splitter').boundingBox())!;
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar.x + bar.width / 2, bar.y - 60, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => (await top.boundingBox())!.height).toBeLessThan(before - 40);
  await two.click();
  await expect(page.locator('.windows > .window')).toHaveCount(1);
});

test('náčrt ostrůvku 27. 12. 2026: ostrůvek s LED na tři kliknutí a šest čísel na jednom místě', async ({
  page,
}) => {
  await open(page, 'podhledy');
  const value = (k: string) => page.getByTestId(`ceiling-island-${k}`);
  await page.getByTestId('pal-ceiling').click();
  await page.getByTestId('ceiling-preset-ledIsland').click();
  const p = await px(page, 4000, 2500);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('infobox-title')).toHaveText('Ostrůvek s LED');
  await expect(page.locator('.windows.stacked')).toBeVisible();
  const sketch = { width: '2000', depth: '2000', body: '100', gap: '100', inset: '100', radius: '0' };
  for (const [k, v] of Object.entries(sketch)) await expect(value(k)).toHaveValue(v);
  await value('gap').fill('150');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('island-dim-gap')).toHaveText('150');
  await expect(value('body')).toHaveValue('100');
});

test('standard-rucni-kresleni 2.4 / podhled: šířka a hloubka vlastního obrysu z klávesnice', async ({
  page,
}) => {
  await open(page, 'podhledy');
  await page.getByTestId('pal-ceiling').click();
  await page.getByTestId('ceiling-place-own').click();
  const [a, b] = [await px(page, 2000, 1500), await px(page, 3000, 2500)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.click(a.x, a.y);
  await page.mouse.move(b.x, b.y);
  await page.keyboard.type('2000');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1700');
  await page.keyboard.press('Enter');
  await page.getByTestId('ceiling-tab-set').click();
  await page.getByTestId('ceiling-level-base').click();
  await expect(page.getByTestId('ceiling-level-width')).toHaveValue('2000');
  await expect(page.getByTestId('ceiling-level-depth')).toHaveValue('1700');
});

test('zapnuto kaslik: první klik na Podhled jen zapne nástroj, druhý nabídne i Kaslík na trám', async ({
  page,
}) => {
  await page.goto('./?ukazka=kaslik');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('pal-ceiling').click();
  await expect(page.getByTestId('tool-beamBox')).toHaveCount(0);
  await page.getByTestId('pal-ceiling').click();
  await page.getByTestId('tool-beamBox').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('Kaslík na trám');
});
