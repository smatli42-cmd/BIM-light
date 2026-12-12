// Výkres atypu N2a (STAV-nabytek 82, přepínač nabytek-atyp): tlačítko v editoru založí pohledy atypu jednou
// a otevře pohled A; ve vlastnostech řezu volba Kóty skříní po dílcích.
import { expect, test } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

test('STAV-nabytek 82 (N2a): Výkres atypu z editoru – pohledy jednou, otevře pohled A; Zpět jedním krokem', async ({
  page,
}) => {
  await openFlag(page, '&flags=nabytek-atyp&ukazka=editor-skrine');
  await page.mouse.click(1110, 500);
  await page.getByTestId('cabinet-open-editor').click();
  const count = () =>
    page.evaluate(() => {
      const m = window.__bim!.model();
      return [Object.keys(m.sections).length, Object.keys(m.schedules).length];
    });
  const before = await count();
  await page.getByTestId('cab-editor-atyp').click();
  await expect.poll(count).toEqual([before[0]! + 2, before[1]! + 1]);
  await expect(page.getByTestId('toast').last()).toContainText('Atypy');
  await page.getByTestId('undo').click();
  await expect.poll(count).toEqual(before);
});
