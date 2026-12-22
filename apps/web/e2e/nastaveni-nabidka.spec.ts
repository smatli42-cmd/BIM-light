// Nabídka Nastavení: texty položek celé ve všech velikostech rozhraní i v úzkém okně 1024 × 768
// (dřív se řídila šířkou tlačítka a dlouhé popisky končily třemi tečkami).
import { expect, test } from './base.ts';
import { uiSize } from './rozhrani-helpers.ts';

for (const size of ['small', 'medium', 'large', 'xlarge'])
  test(`standard rozhraní / nabídka Nastavení má v okně 1024 × 768 celé texty (${size})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('./');
    await uiSize(page, size);
    await page.getByTestId('settings-open').click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const bad = await menu.evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>('.menu-text')]
        .filter((t) => t.scrollWidth > t.clientWidth)
        .map((t) => t.textContent),
    );
    expect(bad).toEqual([]);
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1024);
  });
