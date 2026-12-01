// Prohlížečový test: řady tlačítek v info boxu se při úzkém panelu zalomí, nic se neořízne, a ikona vyplní
// tlačítko (připomínky uživatele 2026-12-01, koncepce rozhraní 6a).
import { expect, test, type Locator, type Page } from '@playwright/test';
import { open } from './helpers.ts';

/** Všechna tlačítka skupiny leží celá uvnitř info boxu (nic se neschová za okraj). */
async function allInside(page: Page, group: Locator) {
  const box = (await page.getByTestId('infobox').boundingBox())!;
  const buttons = group.locator('button');
  const n = await buttons.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const b = (await buttons.nth(i).boundingBox())!;
    await expect(buttons.nth(i)).toBeVisible();
    expect(b.x, `tlačítko ${i}`).toBeGreaterThanOrEqual(box.x - 0.5);
    expect(b.x + b.width, `tlačítko ${i}`).toBeLessThanOrEqual(box.x + box.width + 0.5);
  }
}

/** Šířka info boxu v px rozhraní (jako tažením dělítka; 200 = nejužší povolená, 270 výchozí). */
async function setWidth(page: Page, w: number) {
  await page.evaluate((v) => document.documentElement.style.setProperty('--infobox-w', `${v / 10}rem`), w);
}

test.describe('připomínka uživatele 2026-12-01 / info box', () => {
  for (const w of [200, 270]) {
    test(`připomínka uživatele 2026-12-01: metody a referenční čára Stěny se zalomí v panelu ${w}`, async ({
      page,
    }) => {
      await open(page);
      await setWidth(page, w);
      await page.getByTestId('tool-wall').click();
      await allInside(page, page.getByTestId('wall-method'));
      await allInside(page, page.getByTestId('refline'));
      await page.getByTestId('tool-slab').click();
      await allInside(page, page.getByTestId('slab-method'));
    });
  }

  test('připomínka uživatele 2026-12-01: nejužší panel v úzkém okně – tlačítka metod vidět', async ({
    page,
  }) => {
    await open(page);
    await page.setViewportSize({ width: 1000, height: 800 });
    await setWidth(page, 200);
    await page.getByTestId('tool-wall').click();
    await allInside(page, page.getByTestId('wall-method'));
  });

  test('koncepce rozhraní 6a: ikona v tlačítku metody vyplní tlačítko s malým okrajem', async ({ page }) => {
    await open(page);
    await page.getByTestId('tool-wall').click();
    const btn = page.getByTestId('method-chain');
    const b = (await btn.boundingBox())!;
    const i = (await btn.locator('svg').boundingBox())!;
    expect(i.height / b.height).toBeGreaterThan(0.65);
    const t = (await page.getByTestId('tool-wall').boundingBox())!;
    const ti = (await page.getByTestId('tool-wall').locator('svg').boundingBox())!;
    expect(ti.height / t.height).toBeGreaterThan(0.65);
  });
});
