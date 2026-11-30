// Prohlížečový test: galerie ikon (koncepce rozhraní 6a) – všechny ikony, návrhy variant, světlý i tmavý motiv.
import { expect, test } from '@playwright/test';

test('koncepce rozhraní 6a: galerie ikon ukáže všechny ikony ve třech velikostech a návrhy k výběru', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-icons').click();
  await expect(page.getByRole('heading', { name: 'Galerie ikon' })).toBeVisible();
  const cards = page.getByTestId('icon-card');
  expect(await cards.count()).toBeGreaterThan(100);
  await expect(page.locator('[data-icon="wall"] svg')).toHaveCount(3);
  await expect(page.getByTestId('icon-variant')).toHaveCount(12);
  await page.getByRole('button', { name: 'Tmavý' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Světlý' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});
