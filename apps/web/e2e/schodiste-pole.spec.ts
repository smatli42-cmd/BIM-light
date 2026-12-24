// Nepovinná čísla schodiště (OptNum): Tab i klik jinam hodnotu zapíší tomu schodišti, u kterého se psalo
// (revize 2026-12-24 RN-51). Data vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';

const heights = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.__bim!.model().stairs).map((s) =>
      s.height.top.kind === 'height' ? s.height.top.value : null,
    ),
  );

test('katalog-schodiste 9a (revize 2026-12-24 RN-51): celková výška se zapíše po Tab i kliknutím na jiné schodiště', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  for (const x of [0, 2500])
    await run(page, 'stair.create', {
      storeyId,
      points: [
        { x, y: 0 },
        { x, y: 4500 },
      ],
      width: 1000,
    });
  await page.evaluate(() => window.__bim!.setView(0.1, 500, 800));
  const picked = () => page.evaluate(() => [...window.__bim!.selection().stairs]);
  const ids = await page.evaluate(() => Object.keys(window.__bim!.model().stairs));
  await clickAt(page, 300, 1500);
  await expect.poll(picked).toEqual([ids[0]]);
  const field = page.getByTestId('stair-sel-height');
  await field.fill('2800');
  await field.press('Tab');
  await expect.poll(() => heights(page)).toEqual([2800, null]);
  await field.fill('2900');
  await clickAt(page, 2800, 1500);
  await expect.poll(picked).toEqual([ids[1]]);
  await expect.poll(() => heights(page)).toEqual([2900, null]);
  await expect(field).toHaveValue('');
});
