// Podhledy P9 (docs/STAV-podhledy.md, akceptační list): rastr kazet obrázkem a svítidlo na střed kazety, s Alt volně.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Page = import('@playwright/test').Page;

const click = async (page: Page, x: number, y: number) => {
  const p = await px(page, x, y);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
};
/** Vybere kazety klikem nástroje Podhled do místnosti a otevře kartu panelu. */
const tiles = async (page: Page, tab: 'add' | 'set') => {
  await page.getByTestId('tool-ceiling').click();
  await click(page, 3600, 1900);
  await page.getByTestId(`ceiling-tab-${tab}`).click();
};
const spots = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const list = Object.keys(h.model().ceilings ?? {}).flatMap(
      (ceilingId) => h.query('ceiling.fixtures', { ceilingId }) as { point: { x: number; y: number } }[],
    );
    return list.map((f) => [Math.round(f.point.x), Math.round(f.point.y)]);
  });

test('navrh-podhledy P9: rastr od rohu jedním klikem, bodovka na střed kazety, s Alt v místě kliknutí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=podhledy-kazety&ukazka=podhledy-kazety');
  await page.waitForFunction(() => !!window.__bim);
  await tiles(page, 'add');
  await page.getByTestId('ceiling-add-spot').click();
  await click(page, 2800, 2600);
  await expect.poll(() => spots(page)).toContainEqual([2700, 2500]);
  // Obsazená kazeta: klik řekne proč a nic nepoloží, kurzor zůstane nabitý.
  await tiles(page, 'add');
  await page.getByTestId('ceiling-add-spot').click();
  await click(page, 2650, 2450);
  await expect(page.getByText('V téhle kazetě už je bodovka')).toBeVisible();
  expect(await spots(page)).toHaveLength(5);
  await page.keyboard.down('Alt');
  await click(page, 4600, 2600);
  await page.keyboard.up('Alt');
  await expect.poll(() => spots(page).then((l) => l.length)).toBe(6);
  const free = (await spots(page)).find(([x = 0]) => Math.abs(x - 4600) < 40);
  expect(free).toBeDefined();
  await tiles(page, 'set');
  await expect(page.getByTestId('ceiling-grid-counts')).toContainText('celých 84, řezaných 24');
  await page.getByTestId('ceiling-grid-corner').click();
  await expect(page.getByTestId('ceiling-grid-counts')).toContainText('celých 96, řezaných 12');
  await page.getByTestId('undo').click();
  await expect(page.getByTestId('ceiling-grid-center')).toHaveAttribute('aria-pressed', 'true');
});
