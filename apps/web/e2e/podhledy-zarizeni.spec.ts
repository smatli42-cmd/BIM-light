// Podhledy P7 (docs/STAV-podhledy.md, akceptační list): řada bodovek na přesné míry jen levým tlačítkem a stránka kusu.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';
import { openSection, panelClosed } from './panel-helpers.ts';

type Page = import('@playwright/test').Page;

const open = async (page: Page, sample: string) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(() => !!window.__bim);
};
const click = async (page: Page, x: number, y: number) => {
  const p = await px(page, x, y);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
};
const fill = async (page: Page, id: string, v: number) => {
  await page.getByTestId(id).fill(String(v));
  await page.getByTestId(id).press('Enter');
};
const value = (page: Page, id: string) => expect(page.getByTestId(`ceiling-row-${id}`));

test('navrh-podhledy P7: od prázdné místnosti k řadě bodovek na 4 kliknutí, čísla jsou hned v panelu', async ({
  page,
}) => {
  await open(page, 'podhledy');
  await page.getByTestId('tool-ceiling').click();
  await click(page, 5000, 1500);
  await page.getByTestId('ceiling-add-row').click();
  await click(page, 5000, 800);
  await expect(page.getByTestId('ceiling-row')).toBeVisible();
  await expect(page.getByTestId('infobox-title')).toHaveText('Bodovka, 6 ks');
  await value(page, 'side').toHaveValue('800');
});

test('navrh-podhledy P7: rozteč, od stěny, počet a druhá řada se dopočítají, jedno Zpět vrátí krok', async ({
  page,
}) => {
  await open(page, 'podhledy-bodovky');
  await page.getByTestId('tool-ceiling').click();
  await click(page, 1000, 1500);
  await page.getByTestId('ceiling-tab-add').click();
  await page.getByTestId('ceiling-add-row').click();
  await click(page, 800, 2500);
  await value(page, 'edge').toHaveValue('625');
  await value(page, 'spacing').toHaveValue('1250');
  await fill(page, 'ceiling-row-spacing', 1200);
  await value(page, 'edge').toHaveValue('700');
  await fill(page, 'ceiling-row-edge', 500);
  await fill(page, 'ceiling-row-count', 5);
  await value(page, 'spacing').toHaveValue('1000');
  await fill(page, 'ceiling-row-rows', 2);
  await value(page, 'rowSpacing').toHaveValue('2400');
  await expect(page.getByTestId('infobox-title')).toHaveText('Bodovka, 10 ks');
  await page.getByTestId('undo').click();
  await expect(page.getByTestId('infobox-title')).toHaveText('Bodovka, 5 ks');
});

test('navrh-podhledy P7: vybraná bodovka 250 od stěny jde chytit za střed a posunout', async ({ page }) => {
  await open(page, 'podhledy-zarizeni');
  await openSection(page, 'contents');
  await page.getByText('Pohledy', { exact: true }).first().click();
  await page.getByText('Podhledy 1.NP').first().click();
  await expect(page.getByText('Výkres podhledů 1.NP')).toBeVisible();
  await panelClosed(page);
  await click(page, 6950, 1700);
  await expect(page.getByTestId('ceiling-fixture-right')).toHaveValue('250');
  const [a, b] = [await px(page, 6950, 1700), await px(page, 5450, 1700)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, a.y, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('ceiling-fixture-right')).toHaveValue(/^1[67]\d\d$/);
});
