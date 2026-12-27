// Prohlížečový test: přenos z Projektu do Pohledů (připomínka uživatele 2026-12-13: „Zkoušel jsem dát do
// pohledů jižní pohled a vložil se mi pohled na střechu.“). Ukázkový dům: okno drží uložený Půdorys krovu,
// uživatel otevře Jižní a v Obsah › Pohledy dá + Nový pohled z okna; pak totéž tahem v Organizátoru.
import { expect, test } from './base.ts';
import { expandAll, newView, organizer } from './contents-helpers.ts';

const T = 'připomínka uživatele 2026-12-13 / Projekt → Pohledy';

test(`${T}: Jižní → Pohledy dá pohled Jižní, ne půdorys střechy (z okna i tahem v Organizátoru)`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=dum');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  const views = () => page.evaluate(() => Object.keys(window.__bim!.model().views).length);
  await page.getByTestId('ct-views').click();
  await page.locator('[data-testid="saved-view"][data-name="Půdorys krovu"]').click();
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Jižní').click();
  await page.getByTestId('ct-views').click();
  // Pod Jižním leží uložený Půdorys krovu – nesmí se tvářit jako otevřený.
  await expect(page.getByTestId('view-row-open')).toHaveCount(0);
  const before = await views();
  await newView(page, 'from-window');
  await expect(page.locator('[data-testid="view-source"][data-name="Jižní (2)"]')).toBeVisible();
  expect(await views()).toBe(before);
  // Otevřená je kopie, ne půdorys krovu.
  await expect(page.getByTestId('view-row-open')).toHaveCount(1);
  await expect(page.getByTestId('view-row-open')).toContainText('Jižní (2)');

  await page.getByTestId('ct-sheets').click();
  const { project, views: list, row } = await organizer(page);
  await project.getByTestId('open-section-Severní').dragTo(list.getByTestId('content-views'));
  await expandAll(list);
  await expect(row(list, 'Severní')).toBeVisible();
  await expect(row(list, 'Jižní (2)')).toBeVisible();
  expect(await views()).toBe(before);
});
