// Knihovna nábytku A5b-1 (maketa-moje-atypy body 1–5, přepínač moje-atypy): Uložit do knihovny… s kategorií,
// karta Nábytek v okně Knihovna (kategorie, štítek ve výkresu), vložení klikem s natočením mezerníkem,
// druhé uložení pod stejným názvem nabídne novou verzi, ⋯ › Duplikovat a Smazat z knihovny.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'maketa-moje-atypy A5b-1';

const assemblies = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().furnitureAssemblies).map((a) => a.library ?? null));

async function select(page: Page, x: number, y: number) {
  const at = await page.evaluate(([px, py]) => window.__bim!.toPage(px!, py!), [x, y]);
  await page.mouse.click(at.x, at.y);
}

test(`${T} 1–5: uložit do knihovny, karta Nábytek, vložit, nová verze, ⋯ nabídka`, async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await openFlag(page, '&flags=moje-atypy&ukazka=moje-atypy');

  // 3: Uložit do knihovny… – kategorie podle druhu, název.
  await select(page, 300, 2400);
  await page.getByTestId('atyp-save').click();
  await expect(page.getByTestId('save-lib-category')).toHaveValue('Sestavy');
  await page.getByTestId('save-lib-name').fill('Linka 2 m');
  await page.getByTestId('save-lib-ok').click();
  await expect.poll(async () => (await assemblies(page))[0]?.version).toBe(1);
  await page.keyboard.press('Escape');

  // 1: karta Nábytek – kategorie Sestavy má kus, dlaždice nese štítek ve výkresu.
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-tab-furniture').click();
  await expect(page.getByTestId('lib-furn-cat-Sestavy')).toContainText('1');
  await page.getByTestId('lib-furn-cat-Sestavy').click();
  const tile = page.locator('[data-testid^="lib-furn-tile-"]').filter({ hasText: 'Linka 2 m' });
  await expect(tile.getByTestId('lib-furn-used')).toContainText('ve výkresu 1×');

  // 2: klik na dlaždici = vkládání, info box Nábytek, mezerník otočí, klik vloží.
  await tile.click();
  await expect(page.getByTestId('furn-place-name')).toContainText('Linka 2 m');
  const at = await page.evaluate(() => window.__bim!.toPage(1000, 800));
  await page.mouse.move(at.x, at.y);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('furn-turn')).toHaveValue('90');
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await assemblies(page)).length).toBe(2);
  await page.keyboard.press('Escape');

  // 3: stejný název – výchozí volba je nová verze 2.
  await select(page, 300, 2400);
  await page.getByTestId('atyp-save').click();
  await page.getByTestId('save-lib-name').fill('Linka 2 m');
  await expect(page.getByTestId('save-lib-version')).toBeChecked();
  await page.getByTestId('save-lib-ok').click();
  await expect.poll(async () => (await assemblies(page))[0]?.version).toBe(2);
  await page.keyboard.press('Escape');

  // 4: ⋯ › Duplikovat přidá položku, Smazat z knihovny ji odebere.
  await page.getByTestId('tab-library').click();
  await page.getByTestId('lib-furn-cat-Sestavy').click();
  await page.locator('[data-testid^="lib-furn-menu-"]').first().click();
  await page.getByTestId('lib-furn-duplicate').click();
  await expect(page.locator('[data-testid^="lib-furn-tile-"]')).toHaveCount(2);
  await page.locator('[data-testid^="lib-furn-menu-"]').last().click();
  await page.getByTestId('lib-furn-delete').click();
  await expect(page.locator('[data-testid^="lib-furn-tile-"]')).toHaveCount(1);
});
