// Prohlížečový test: „Nastavení stylu“ s ozubeným kolečkem v horní liště (připomínka uživatele 2026-12-12:
// nastavení se špatně hledá); od revize rozhraní R2 v nabídce Sada ▾ hned vedle názvu sady.
import { expect, test } from './base.ts';

test('připomínka 2026-12-12 / nastavení stylu: Sada ▾ › Nastavení stylu otevře okno Nastavení zobrazení', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=styly-vlastni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('appbar').getByTestId('set-open').click();
  const btn = page.getByTestId('style-settings');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('title', /Podrobnost, čáry, kóty, vrstvy, přepisy/);
  await expect(page.getByTestId('display-settings-dialog')).toHaveCount(0);
  await btn.click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
});

test('připomínka 2026-12-12 / nastavení stylu: na liště 1280 px se kolečko schová, Nastavení ▾ jde kliknout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./?ukazka=nastaveni-kot');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await expect(page.getByTestId('style-settings')).toBeHidden();
  await page.getByTestId('settings-open').click({ timeout: 5000 });
  await expect(page.getByTestId('settings-dimensions')).toBeVisible();
});
