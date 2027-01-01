// Prohlížečový test: nabídka Soubor se vejde do okna i v nízkém okně a posouvá se uvnitř (fronta UK-1).
import { expect, test } from './base.ts';
import { open } from './helpers.ts';

test('fronta UK-1: nabídka Soubor v nízkém okně nepřeteče stránku a dojde se v ní až na konec', async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 1117, height: 600 });
  const tall = () => page.evaluate(() => document.documentElement.scrollHeight);
  // Stránka se po zmenšení okna nejdřív překreslí; měřit až její novou výšku.
  await expect.poll(tall).toBe(600);
  const before = await tall();
  await page.getByTestId('project-menu').click();
  const menu = page.locator('.project-menu .settings-list');
  await expect(menu.getByText('Poslední projekty')).toBeAttached();
  const box = (await menu.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(600);
  expect(await tall()).toBe(before);
  // Řádky se nestlačí, poslední je po posunutí v nabídce vidět.
  const row = (await page.getByTestId('project-new').boundingBox())!;
  expect(row.height).toBeGreaterThan(20);
  const last = menu.locator('.recent-empty, .recent-list').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
});
