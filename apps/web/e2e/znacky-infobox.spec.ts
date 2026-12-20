// Info box značky 2D (kolo oprav Z1): zaškrtávací pole sedí v jednom řádku s popiskem jako v ostatních
// info boxech (třída `check`), pole není roztažené přes celý panel; stavový řádek počítá celý výběr.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

const T = 'navrh-znacky-2d / Z1 info box';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1740, height: 1000 });
  await page.goto('./?flags=znacky&ukazka=znacky');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.03, 600, 700));
});

test(`${T}: zaškrtávací pole jsou v řádku s popiskem, malá, a „výběr“ ve stavovém řádku je 1`, async ({
  page,
}) => {
  const at = await px(page, 3000, 9500);
  await page.mouse.click(at.x, at.y);
  expect((await page.evaluate(() => window.__bim!.selection())).kinds['symbolIds']).toHaveLength(1);
  await expect(page.getByTestId('symbol-info')).toBeVisible();
  for (const id of ['symbol-mirror-h', 'symbol-mirror-v', 'symbol-mask']) {
    const box = (await page.getByTestId(id).boundingBox())!;
    const label = (await page.getByTestId(id).locator('xpath=..').boundingBox())!;
    // Pole je vlevo ve stejném řádku jako popisek: malé a svisle uvnitř štítku, který je jen o málo vyšší.
    expect(box.width, id).toBeLessThan(30);
    expect(label.height, id).toBeLessThan(box.height + 20);
    expect(box.y, id).toBeGreaterThanOrEqual(label.y - 1);
    expect(box.y + box.height, id).toBeLessThanOrEqual(label.y + label.height + 1);
  }
  await expect(page.locator('.status-info')).toContainText('výběr 1');
});
