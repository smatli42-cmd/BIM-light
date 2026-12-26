// Zakrývání nábytku v půdorysu (STAV-zakryvani-pudorys 4): výběr zasunutých židlí, Vždy navrchu jedním klikem pro
// obě, Zpět jedním krokem; u stolu věta, že je celý vidět; zakrytý kontejner jde vybrat klikem.
import { expect, test } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const S = 'STAV-zakryvani-pudorys';

test(`${S} 4: pořadí v půdorysu pro víc kusů jedním klikem, Zpět, věta proč`, async ({ page }) => {
  await openFlag(page, '&ukazka=zakryvani-pudorys');
  await page.evaluate(() => window.__bim!.setView(0.08, 60, 620));
  const orders = () =>
    page.evaluate(
      () => Object.values(window.__bim!.model().items).filter((x) => x.planOrder === 'top').length,
    );

  await clickAt(page, 1400, 2700);
  await page.keyboard.down('Shift');
  await clickAt(page, 2000, 2700);
  await page.keyboard.up('Shift');
  await page.getByTestId('plan-order-top').click();
  await expect.poll(orders).toBe(2);
  await page.keyboard.press('Control+z');
  await expect.poll(orders).toBe(0);

  await page.keyboard.press('Escape');
  // Kontejner je celý pod deskou stolu: klik vezme stůl, Tab a klik zakrytý kus.
  await clickAt(page, 8400, 3560);
  await expect(page.getByTestId('plan-order-why')).toContainText('celý vidět');
  await page.keyboard.press('Escape');
  await moveTo(page, 8420, 3560);
  await page.keyboard.press('Tab');
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByTestId('plan-order-why')).toContainText('Zakrytý');
  await page.getByTestId('plan-order-bottom').click();
  await expect
    .poll(() => page.evaluate(() => Object.values(window.__bim!.model().cabinets).map((x) => x.planOrder)))
    .toContain('bottom');
});
