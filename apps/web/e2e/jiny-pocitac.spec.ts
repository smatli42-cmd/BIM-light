// Program na cizím počítači (zkouška 2026-12-30): zvětšený notebook a prohlížeč v angličtině.
import { expect, test } from './base.ts';

const T = 'revize 2026-12-30 / jiný počítač';

test.describe('okno notebooku 1366 × 768 se zvětšením Windows 125 %', () => {
  test.use({ viewport: { width: 1093, height: 476 } });

  test(`${T}: všechny nástroje palety jsou v okně nad spodní lištou, nabídka dole nepřeteče nahoru`, async ({
    page,
  }) => {
    await page.goto('./');
    const palette = page.getByTestId('pal-group-model').locator('..');
    await expect(palette).toBeVisible();
    const floor = (await page.locator('.bottombar').boundingBox())!.y;
    for (const b of await palette.locator('button').all()) {
      const r = (await b.boundingBox())!;
      expect(r.y + r.height, (await b.getAttribute('aria-label')) ?? '').toBeLessThanOrEqual(floor);
    }
    await page.getByTestId('view-more').click();
    await page.getByTestId('trace-menu').click();
    const menu = (await page.getByTestId('trace-menu-menu').boundingBox())!;
    expect(menu.y).toBeGreaterThanOrEqual(0);
  });
});

test(`${T}: desetinná čárka v číselném poli platí i v anglickém prohlížeči`, async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('tool-wall').waitFor();
  await page.evaluate(() => {
    const i = Object.assign(document.createElement('input'), { type: 'number', step: 'any', id: 'zkouska' });
    i.style.cssText = 'position:fixed;top:0;left:0;z-index:99999';
    document.body.append(i);
  });
  const field = page.locator('#zkouska');
  await field.focus();
  await page.keyboard.type('2,5');
  await expect(field).toHaveValue('2.5');
});
