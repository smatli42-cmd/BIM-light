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
  await expect(summary).toContainText('- Stěna: N1 (šrafa po 6) – bez kliku');
  // Deska, Trám, Vikýř, Místnost: dnes + A / B / C.
  for (const icon of ['slab', 'beam', 'dormer', 'room'])
    for (const k of ['dnes', 'A', 'B', 'C'])
      await expect(page.getByTestId(`pick-${icon}-${k}`)).toBeVisible();
  await page.getByTestId('pick-slab-A').click();
  await page.getByTestId('pick-room-B').click();
  await expect(page.getByTestId('pick-slab-A')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('pick-slab-B')).toHaveAttribute('aria-pressed', 'false');
  await expect(summary).toContainText('Ostatní ikony: Deska A');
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
  await expect(summary).toContainText('Ostatní ikony: Dveře vlastní');
  await expect(summary).toContainText('Starší poznámky (zapracováno):');
  await expect(summary).toContainText('- Dveře: chci to jako v Arditu, ale tenčí');
  await expect(summary).toContainText('<path d="M4 4v16h16"/>');
});

test('volba uživatele 2026-12-01: návrh k odsouhlasení – dnes a N1–N3, výběr, paleta dnes a s návrhem', async ({
  page,
}) => {
  await page.goto('./#ikony');
  const drafts = page.getByTestId('icon-drafts');
  await expect(drafts.getByRole('heading', { name: 'Návrh k odsouhlasení' })).toBeVisible();
  for (const icon of [
    'wall',
    'window',
    'opening',
    'roof',
    'section',
    'elevation',
    'level-dim',
    'beam',
    'dormer',
    'room',
  ])
    for (const k of ['dnes', 'N1', 'N2', 'N3'])
      await expect(page.getByTestId(`draft-pick-${icon}-${k}`)).toBeVisible();
  const btns = page.getByTestId('palette-draft-light').locator('.ig-palette-btn');
  expect(await btns.count()).toBe(
    await page.getByTestId('palette-now-light').locator('.ig-palette-btn').count(),
  );
  const before = await page.getByTestId('palette-draft-light').innerHTML();
  await page.getByTestId('draft-pick-wall-N2').click();
  await expect(page.getByTestId('draft-pick-wall-N2')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.getByTestId('palette-draft-light').innerHTML()).not.toBe(before);
  await page.getByTestId('draft-note-roof').fill('dvojitá čára tenčí');
  await page.getByTestId('draft-note-roof').blur();
  const summary = page.getByTestId('icon-choice-summary');
  await expect(summary).toContainText('- Stěna: N2 (řidší šrafa)');
  await expect(summary).toContainText('- Stěna N2: <svg viewBox="0 0 24 24"');
  await expect(summary).toContainText('Poznámky k návrhu:');
  await expect(summary).toContainText('- Střecha: dvojitá čára tenčí');
  // Oprava 2026-12-01: výběr v Návrhu se uloží a po načtení stránky zůstane.
  await page.getByTestId('draft-pick-section-N3').click();
  await page.reload();
  await expect(page.getByTestId('draft-pick-wall-N2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('draft-pick-section-N3')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('draft-note-roof')).toHaveValue('dvojitá čára tenčí');
  await expect(page.getByTestId('icon-choice-summary')).toContainText('- Řez: N3 (delší šipky, dvě tečky)');
});
