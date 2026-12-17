// Skryté hrany (STAV-zobrazeni 66–67, přepínač skryte-hrany; scéna ?ukazka=skryte-hrany): v liště okna
// Nastavení zobrazení „Skryté hrany: Kreslit čárkovaně / Nekreslit“ – ve všech stylech, Ctrl+Z vrátí.
import { expect, test, type Page } from './base.ts';

const state = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('display.hiddenEdges', {}) as { all: string }).all);

test('STAV-zobrazeni 66–67: přepínač Skryté hrany – Nekreslit ve všech stylech, Ctrl+Z vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=skryte-hrany&ukazka=skryte-hrany');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().cabinets ?? {}).length > 0);
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  const sw = page.getByTestId('ds-hidden-edges');
  await expect(sw).toHaveAttribute('data-state', 'dashed');
  await page.getByTestId('ds-hidden-edges-off').click();
  await expect(sw).toHaveAttribute('data-state', 'off');
  expect(await state(page)).toBe('off');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await expect.poll(() => state(page)).toBe('dashed');
});

test('STAV-zobrazeni 67: bez přepínače ?flags lišta volbu Skryté hrany nemá', async ({ page }) => {
  await page.goto('./?ukazka=skryte-hrany');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().cabinets ?? {}).length > 0);
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
  await expect(page.getByTestId('ds-hidden-edges')).toHaveCount(0);
});
