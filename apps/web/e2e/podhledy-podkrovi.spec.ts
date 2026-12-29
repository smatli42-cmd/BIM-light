// Podhled v podkroví (docs/STAV-podhledy.md, akceptační list P10): od kliknutí do místnosti po předstěnu jen myší.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Page = import('@playwright/test').Page;

const click = async (page: Page, x: number, y: number) => {
  const p = await px(page, x, y);
  await page.mouse.move(p.x, p.y);
  await page.mouse.click(p.x, p.y);
};

test('navrh-podhledy P10: podhled s kleštinami jedním klikem, předstěna obrázkem, Zpět ji vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?flags=podhledy-podkrovi&ukazka=podhledy-podkrovi');
  await page.waitForFunction(() => !!window.__bim);
  // Starý podhled pryč, nový se zakládá od začátku.
  await page.getByTestId('tool-ceiling').click();
  await click(page, 2600, 6100);
  await expect(page.getByTestId('infobox-title')).toHaveText('Podhled v podkroví');
  await page.keyboard.press('Delete');
  await page.getByTestId('tool-ceiling').click();
  await page.getByTestId('ceiling-attic-collar').click();
  await click(page, 2600, 6100);
  // Kleštiny ukázky mají spodek 2 640, rošt a deska 39,5: podhled se bez zadání vejde těsně pod ně.
  const height = page.getByTestId('ceiling-attic-height');
  await expect(height).toHaveValue('2600');
  await height.fill('2500');
  await height.press('Enter');
  await expect(height).toHaveValue('2500');
  const knee = page.getByTestId('ceiling-attic-knee');
  await expect(knee).toHaveValue('900');
  await page.getByTestId('ceiling-attic-front').click();
  await expect(page.getByTestId('ceiling-attic-depth')).toHaveValue('600');
  await expect(knee).not.toHaveValue('900');
  // Popisek míry není oříznutý.
  const cut = await page
    .getByTestId('ceiling-attic-depth')
    .locator('xpath=ancestor::label//span')
    .first()
    .evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(cut).toBe(false);
  await page.getByTestId('undo').click();
  await expect(knee).toHaveValue('900');
});
