// Prohlížečový test: galerie ikon (koncepce rozhraní 6a) – všechny ikony, výběr variant klikem, vlastní SVG,
// souhrn volby, světlý i tmavý motiv (připomínka uživatele 2026-12-01).
import { expect, test } from '@playwright/test';

const SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 4v16h16"/></svg>';

test('koncepce rozhraní 6a: galerie ikon ukáže všechny ikony ve třech velikostech a motivy', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-icons').click();
  await expect(page.getByRole('heading', { name: 'Galerie ikon' })).toBeVisible();
  expect(await page.getByTestId('icon-card').count()).toBeGreaterThan(100);
  await expect(page.locator('[data-icon="wall"] svg')).toHaveCount(3);
  await page.getByRole('button', { name: 'Tmavý' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Světlý' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});

test('připomínka uživatele 2026-12-01: klik na variantu ji vybere, je v souhrnu a pamatuje se', async ({
  page,
}) => {
  await page.goto('./#ikony');
  const summary = page.getByTestId('icon-choice-summary');
  await expect(summary).toHaveText('Moje volba ikon: zatím nic nevybráno');
  // Deska, Trám, Vikýř, Místnost: dnes + A / B / C.
  for (const icon of ['slab', 'beam', 'dormer', 'room'])
    for (const k of ['dnes', 'A', 'B', 'C'])
      await expect(page.getByTestId(`pick-${icon}-${k}`)).toBeVisible();
  await page.getByTestId('pick-slab-A').click();
  await page.getByTestId('pick-room-B').click();
  await expect(page.getByTestId('pick-slab-A')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('pick-slab-B')).toHaveAttribute('aria-pressed', 'false');
  await expect(summary).toContainText('Moje volba ikon: Deska A, Místnost B');
  await page.reload();
  await expect(page.getByTestId('pick-slab-A')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('icon-choice-copy').click();
  await expect(page.getByText(/Zkopírováno|Kopírování nejde/)).toBeVisible();
});

test('připomínka uživatele 2026-12-01: vlastní SVG – upozornění podle pravidel, výběr a souhrn', async ({
  page,
}) => {
  await page.goto('./#ikony');
  await page.getByTestId('add-custom-door').click();
  const box = page.getByTestId('custom-icon-svg');
  await box.fill('<svg viewBox="0 0 48 48"><rect x="0" y="0" width="48" height="48" fill="red"/></svg>');
  await expect(page.getByTestId('custom-icon-warnings')).toContainText('viewBox není 0 0 24 24');
  await expect(page.getByTestId('custom-icon-warnings')).toContainText('bez výplní');
  await box.fill(SVG);
  await expect(page.getByTestId('custom-icon-warnings')).toHaveCount(0);
  await page.getByTestId('custom-icon-save').click();
  await expect(page.getByTestId('pick-door-vlastni')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('note-door').fill('chci to jako v Arditu, ale tenčí');
  await page.getByTestId('note-door').blur();
  const summary = page.getByTestId('icon-choice-summary');
  await expect(summary).toContainText('Dveře vlastní');
  await expect(summary).toContainText('Poznámka: chci to jako v Arditu, ale tenčí');
  await expect(summary).toContainText('<path d="M4 4v16h16"/>');
});
