// Prohlížečový test: přepínače funkcí z adresy ?flags= (docs/postup-ci-prepinace.md).
import { FLAGS } from '../src/flags.ts';
import { expect, test } from './base.ts';

const T = 'postup-ci-prepinace / přepínače';

test(`${T}: bez ?flags= žádná hláška; překlep v adrese ohlásí, zapnutý přepínač taky`, async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.app')).toBeVisible();
  await expect(page.getByTestId('flags-banner')).toHaveCount(0);

  // Kterýkoli platný přepínač – test tak přežije odstranění jednotlivých přepínačů.
  const known = FLAGS[0]?.name;
  await page.goto(`./?ukazka=dum&flags=${known ?? ''},preklep`);
  const banner = page.getByTestId('flags-banner');
  if (known) await expect(banner).toContainText(`Zapnuté přepínače funkcí: ${known}`);
  await expect(banner).toContainText('Neznámý přepínač: preklep');
  await page.getByTestId('flags-close').click();
  await expect(banner).toHaveCount(0);
});
