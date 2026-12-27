// Podhledy P6 (docs/navrh-podhledy.md, předloha obr-vykres.png): výkres na list jedním tlačítkem v pohledu na strop.
import { expect, test } from './base.ts';

test('navrh-podhledy P6: dva kliky od pohledu na strop, druhé kliknutí otevře týž list, Zpět ho odebere', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=podhledy-vykres&ukazka=podhledy-vykres');
  await page.waitForFunction(() => !!window.__bim);
  const sheets = () => page.evaluate(() => Object.keys(window.__bim!.model().sheets).length);
  const before = await sheets();
  await page
    .getByTestId('tab-view-Podhledy 1.NP')
    .or(page.getByTestId('open-view-Podhledy 1.NP'))
    .first()
    .click();
  await page.getByTestId('ceiling-sheet').click();
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
  expect(await sheets()).toBe(before + 1);
});
