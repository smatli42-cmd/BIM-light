// Rozepsané číslo v levém panelu nábytku (revize 2026-12-24 RN-40): klik v kresbě vybere jinou přihrádku a pole zmizí
// dřív, než dostane blur – číslo se zapíše přihrádce, u které se psalo.
import { expect, test } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

test('STAV-nabytek (revize 2026-12-24): rozepsaná světlá šířka se po kliknutí na jinou přihrádku zapíše té první', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=menu-nabytku');
  await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets).find((x) => x.mark === 'A1')!;
    window.__bim!.pickCabinets([c.id]);
  });
  await page.keyboard.press('Control+t');
  const click = async (x: number) => {
    const p = await frontPoint(page, x, 1500);
    await page.mouse.click(p.x, p.y);
  };
  await click(1200);
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId('cm-clear-w').fill('500');
  await click(300);
  await expect(page.getByTestId('cm-title')).toHaveText('Přihrádka 1');
  await page.getByTestId('cm-tab-nastavit').click();
  await expect(page.getByTestId('cm-clear-w')).not.toHaveValue('500');
  await click(1200);
  await page.getByTestId('cm-tab-nastavit').click();
  await expect(page.getByTestId('cm-clear-w')).toHaveValue('500');
});
