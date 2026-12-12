// Prohlížečový test: tlačítko s ozubeným kolečkem „Nastavení stylu“ v horní liště (připomínka uživatele
// 2026-12-12: nastavení se špatně hledá).
import { expect, test } from './base.ts';

test('připomínka 2026-12-12 / nastavení stylu: kolečko v horní liště otevře okno Nastavení zobrazení', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=styly-vlastni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  const btn = page.getByTestId('appbar').getByTestId('style-settings');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('title', /Nastavení stylu – podrobnost, čáry, kóty, vrstvy, přepisy/);
  await expect(page.getByTestId('display-settings-dialog')).toHaveCount(0);
  await btn.click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
});
