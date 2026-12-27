// Prohlížečový test: výkres kusu jde postupem Projekt → Pohledy → Výkresy (připomínka uživatele 2026-12-27) – nabídkou ⋯
// v Obsahu a tažením v Organizátoru.
import { expect, test } from './base.ts';
import { expandAll, organizer, rowMenu } from './contents-helpers.ts';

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
  const { org, project, views, row } = await organizer(page);
  const list = views.getByTestId('content-views');
  await row(project, `${name} – půdorys`).dragTo(list);
  await expect(row(views, `${name} – půdorys`)).toHaveText(/^půdorys/);
  await project.getByTestId(`piece-group-${name}`).dragTo(list);
  await expect(row(views, `${name} – 3D`)).toBeVisible();
  await org.getByTestId('org-new-sheet').click();
  await views.getByTestId(`piece-group-${name}`).dragTo(org.locator('[data-testid^="sheet-row-"]').last());
  await expect.poll(drawings).toEqual([...placed, 5]);
  // × je na řádku s názvem, ne pod ním.
  const front = row(views, `${name} – čelo`);
  const line = (await front.boundingBox())!;
  const cross = (await front.locator('xpath=..').getByTestId('cl-remove').boundingBox())!;
  expect(Math.abs(cross.y + cross.height / 2 - line.y - line.height / 2)).toBeLessThan(4);
  await page.screenshot({ path: test.info().outputPath('organizator.png') });
  await org.getByTestId('org-done').click();
  await page.getByTestId('ct-views').click();
  await page.screenshot({ path: test.info().outputPath('pohledy.png') });
});
