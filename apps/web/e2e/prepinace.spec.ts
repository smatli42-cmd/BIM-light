// Prohlížečový test: přepínače funkcí z adresy ?flags= (docs/postup-ci-prepinace.md).
import { expect, test } from './base.ts';

const T = 'postup-ci-prepinace / přepínače';

test(`${T}: bez ?flags= žádná hláška; přepínač s ukázkou ohlásí zapnutí i překlep`, async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.app')).toBeVisible();
  await expect(page.getByTestId('flags-banner')).toHaveCount(0);

  await page.goto('./?ukazka=dum&flags=menu-skupiny,preklep');
  const banner = page.getByTestId('flags-banner');
  await expect(banner).toContainText('Zapnuté přepínače funkcí: menu-skupiny');
  await expect(banner).toContainText('Neznámý přepínač: preklep');
  await page.getByTestId('flags-close').click();
  await expect(banner).toHaveCount(0);
});
