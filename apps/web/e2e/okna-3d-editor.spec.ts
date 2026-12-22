// Oprava podle uživatele 2026-11-30: okno vybrané ve 3D → „Upravit typ…“ otevře editor okna hned
// (plovoucí dialogy nezávisí na tom, které okno pohledu je aktivní).
import { expect, test } from './base.ts';

test('oprava 2026-11-30: výběr okna ve 3D (jen 3D okno) → Upravit v editoru → editor okna je hned vidět', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  // 3D otevřené z Obsahu nahradí okno půdorysu (jen 3D) – tehdy editor dřív nešel otevřít.
  await page.goto('./?ukazka=okna-otevirani');
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-3d-3D').click();
  await expect(page.getByTestId('window')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const ids = await page.evaluate(() => Object.keys(window.__bim!.model().openings));
  let picked: string | null = null;
  for (const id of ids) {
    const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), id);
    if (!at) continue;
    await page.mouse.click(at.x, at.y);
    picked = id;
    break;
  }
  expect(picked).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().openings)).toEqual([picked]);
  await page.getByTestId('fp-sec-type-head').click();
  await page.getByTestId('window-open-types').click();
  await expect(page.getByTestId('type-editor-dialog')).toBeVisible();
  const grid = page.getByTestId('fp-sec-grid-head');
  if ((await grid.getAttribute('aria-expanded')) !== 'true') await grid.click();
  await expect(page.getByTestId('grid-tool-cols')).toBeVisible();
  await page.getByTestId('type-editor-close').click();
  await expect(page.getByTestId('type-editor-dialog')).toBeHidden();
});
