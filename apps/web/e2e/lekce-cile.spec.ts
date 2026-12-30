// Každý krok každé hotové lekce orámuje část okna, která v programu opravdu je (nález 2026-12-28: krok „Lišta
// příkazů“ neměl rámeček, lekce hledala starý název lišty). Lekce se berou ze seznamu v programu, ne z testu.
import { expect, test, type Page } from './base.ts';

const N = 'nález 2026-12-28';

/** Otevře seznam lekcí v sekci Nápověda pravého panelu. */
async function openList(page: Page) {
  const first = page.locator('button[data-testid^="lesson-"]').first();
  if (await first.isVisible()) return;
  await page.getByTestId('tab-help').click();
  await expect(first).toBeVisible();
}

for (const width of [1366, 1920])
  test(`${N}: každý krok lekcí má modrý rámeček na své části okna (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`./`);
    await page.waitForFunction(() => !!window.__bim);
    await openList(page);
    const ids = await page
      .locator('button[data-testid^="lesson-"]')
      .evaluateAll((all) => all.map((b) => b.getAttribute('data-testid') ?? ''));
    expect(ids.length).toBeGreaterThan(1);
    const bubble = page.getByTestId('lesson-bubble');
    for (const [i, id] of ids.entries()) {
      if (i) await openList(page);
      await page.getByTestId(id).click();
      const steps = Number(/krok 1 \/ (\d+)/.exec(await bubble.innerText())?.[1]);
      expect(steps).toBeGreaterThan(0);
      for (let k = 1; k <= steps; k++) {
        await expect(bubble).toContainText(`krok ${k} / ${steps}`);
        await expect(page.getByTestId('lesson-frame'), `${id}, krok ${k}`).toBeVisible();
        await page.getByTestId('lesson-next').click();
      }
      await expect(bubble).toHaveCount(0);
    }
  });
