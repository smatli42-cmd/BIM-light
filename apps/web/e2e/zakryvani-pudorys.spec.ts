// Zakrývání nábytku v půdorysu (STAV-zakryvani-pudorys 4): výběr zasunutých židlí, Vždy navrchu jedním klikem pro
// obě, Zpět jedním krokem; u stolu věta, že je celý vidět; zakrytý kontejner jde vybrat klikem.
import { expect, test } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const S = 'STAV-zakryvani-pudorys';

test(`${S} 6 a 7: pořadí u židle na hlavní stránce panelu, u typu a u značky 2D`, async ({ page }) => {
  await openFlag(page, '&ukazka=zakryvani-pudorys');
  await page.evaluate(() => window.__bim!.setView(0.08, -300, 620));
  // Odsunutá židle s vlastní značkou: volba je hned v panelu, bez další stránky.
  await clickAt(page, 11800, 4500);
  await expect(page.getByTestId('cabinet-item-menu')).toBeVisible();
  await expect(page.getByTestId('plan-order-type')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('plan-order-of-type-top').click();
  const types = () =>
    page.evaluate(() => Object.values(window.__bim!.model().itemTypes).map((x) => x.planOrder ?? ''));
  await expect.poll(types).toContain('top');
  await page.getByTestId('plan-order-bottom').click();
  await expect(page.getByTestId('plan-order-bottom')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');

  // Značka 2D: vespod → podle výšky s polem výška.
  await clickAt(page, 11000, 3120);
  await expect(page.getByTestId('symbol-order-bottom')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('plan-order-why')).toContainText('Zčásti zakrytý');
  await page.getByTestId('symbol-order-auto').click();
  await expect(page.getByTestId('symbol-order-height')).toHaveValue('450');
  await page.getByTestId('symbol-order-height').fill('900');
  await page.getByTestId('symbol-order-height').press('Enter');
  await expect(page.getByTestId('plan-order-why')).toContainText('celý vidět');
});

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
