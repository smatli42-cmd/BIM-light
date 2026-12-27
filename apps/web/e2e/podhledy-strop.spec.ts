// Podhledy P5 (docs/navrh-podhledy.md, maketa): obývací pokoj od prázdné místnosti jen levým tlačítkem, pohled na strop,
// dvě okna, tvary hran klikem do výkresu a velký řez s kótami.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

const open = async (page: import('@playwright/test').Page, sample: string) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?flags=podhledy-strop&ukazka=${sample}`);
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
  await tap('tool-ceiling');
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
