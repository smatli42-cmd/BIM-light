// Prohlížečové testy: ukázky (pokyn uživatele 2026-11-26) – otevření odkazem ?ukazka=.
import { expect, test } from './base.ts';
import { model } from './helpers.ts';

test('ukázky: odkaz ?ukazka=dum otevře Rodinný dům (1.PP, 1.NP a 2.NP, rekonstrukce)', async ({ page }) => {
  await page.goto('./?ukazka=dum');
  await expect(page.getByTestId('appbar')).toContainText('Rodinný dům – ukázka');
  const m = await model(page);
  expect(Object.keys(m.storeys)).toHaveLength(3);
  expect(Object.keys(m.elements).length).toBeGreaterThan(10);
});
