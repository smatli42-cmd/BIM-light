// Podhledy P1 (docs/navrh-podhledy.md, maketa stavy #novy a #rovny): nástroj z palety, klik do místnosti, panel, řez.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Ceilings = { ceilings: Record<string, { height: { from: string; value: number } }> };

test('navrh-podhledy P1: klik do místnosti založí podhled, panel mu změní výšku a Zpět vše vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=podhledy&ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  const heights = () =>
    page.evaluate(() =>
      Object.values((window.__bim!.model() as unknown as Ceilings).ceilings).map((c) => c.height),
    );
  await page.getByTestId('tool-ceiling').click();
  await expect(page.getByTestId('ceiling-clear')).toHaveValue('2650');
  await expect(page.getByTestId('ceiling-drop')).toHaveValue('150');
  const at = await px(page, 5000, 1500);
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('ceiling-area')).toContainText('36,00');
  await expect(page.getByTestId('ceiling-room-volume')).toContainText('95,4');
  expect(await heights()).toEqual([{ from: 'slab', value: 150 }]);

  await page.getByTestId('ceiling-level-base').click();
  const clear = page.getByTestId('ceiling-clear');
  await clear.fill('2500');
  await clear.press('Enter');
  await expect.poll(heights).toEqual([{ from: 'floor', value: 2500 }]);
  await expect(page.getByTestId('ceiling-drop')).toHaveValue('300');
  await page.getByTestId('undo').click();
  await page.getByTestId('undo').click();
  await expect.poll(heights).toEqual([]);
});

test('navrh-podhledy P1: bez přepínače nástroj v paletě není', async ({ page }) => {
  await page.goto('./?ukazka=podhledy');
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('tool-slab')).toBeVisible();
  await expect(page.getByTestId('tool-ceiling')).toHaveCount(0);
});
