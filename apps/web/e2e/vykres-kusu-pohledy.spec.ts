// Prohlížečový test: výkres kusu jde postupem Projekt → Pohledy → Výkresy (připomínka uživatele 2026-12-27) – nabídkou ⋯
// v Obsahu a tažením v Organizátoru.
import { expect, test } from './base.ts';
import { expandAll, rowMenu } from './contents-helpers.ts';

const T = 'připomínka 2026-12-27, výkres kusu / Projekt → Pohledy → Výkresy';

test(`${T}: ⋯ zařadí pohled do Pohledů, v Organizátoru jde kus tažením do Pohledů a na výkres`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykres-kusu');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  const drawings = () =>
    page.evaluate(() => Object.values(window.__bim!.model().sheets).map((s) => s.drawings.length));
  const name = 'V1 Výdejní pult';
  const placed = await drawings();

  // Obsah: celý kus z Pohledů pryč, čelo zpátky jedním levým klikem v nabídce.
  const group = page.getByTestId(`piece-group-${name}`);
  await page.locator('.cl-head', { has: group }).getByTestId('piece-more').click();
  await page.getByTestId('cl-piece-from-views').click();
  await expandAll(page);
  await rowMenu(page, `${name} – čelo`, 'cl-in-views');
  await page.getByTestId('ct-views').click();
  await page.getByTestId('cl-filter').click();
  await page.getByTestId('cl-by-piece').click();
  await page.keyboard.press('Escape');
  await expandAll(page);
  await expect(page.getByTestId('content-views').getByTestId(`piece-group-${name}`)).toBeVisible();
  await expect(page.locator(`[data-testid="view-source"][data-name^="${name}"]`)).toHaveCount(1);
  expect(await drawings()).toEqual(placed);

  // Organizátor: řádek i celý kus tažením do Pohledů, z Pohledů na nový výkres.
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const views = org.getByTestId('org-views');
  await org.getByTestId(`org-piece-${name} – půdorys`).dragTo(views);
  await expect(org.getByTestId(`org-view-${name} – půdorys`)).toHaveText(/^půdorys/);
  await org.getByTestId(`org-piece-${name}`).dragTo(views);
  await expect(org.getByTestId(`org-view-${name} – 3D`)).toBeVisible();
  await org.getByTestId('org-new-sheet').click();
  await org.getByTestId(`org-view-${name}`).dragTo(org.locator('[data-testid^="sheet-row-"]').last());
  await expect.poll(drawings).toEqual([...placed, 5]);
  // × je na řádku s názvem, ne pod ním.
  const row = (await org.getByTestId(`org-view-${name} – čelo`).boundingBox())!;
  const cross = (await org.getByTestId(`org-view-${name} – čelo-remove`).boundingBox())!;
  expect(Math.abs(cross.y + cross.height / 2 - row.y - row.height / 2)).toBeLessThan(4);
  await page.screenshot({ path: test.info().outputPath('organizator.png') });
  await org.getByTestId('org-done').click();
  await page.getByTestId('ct-views').click();
  await page.screenshot({ path: test.info().outputPath('pohledy.png') });
});
