// Prohlížečový test: Sada ▾ v liště patří oknu, na které se dívám (přepínač sada-okna, rozhodnutí uživatele 2027-01-01).
import type { Page } from '@playwright/test';
import { expect, test } from './base.ts';
import { listRow, viewGroup } from './contents-helpers.ts';
import { pickSet } from './rozhrani-helpers.ts';

const R = 'koncepce-rozhrani 4 (sada okna 2027-01-01)';
const set = (page: Page) => page.getByTestId('set-name');
const inList = (page: Page, name: string) => listRow(page, name);

async function start(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=sada-okna&flags=sada-okna');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByText('Pohledy', { exact: true }).first().click();
}

test(`${R}: lišta jde za otevřeným pohledem; volba změní jen ten a Zpět ji vrátí`, async ({ page }) => {
  await start(page);
  await expect(set(page)).toHaveText('Studie');
  await inList(page, 'Projekt').click();
  await expect(set(page)).toHaveText('Projekt');
  await pickSet(page, 'Elektro');
  await expect(set(page)).toHaveText('Elektro');
  await expect(page.getByTestId('back-to-working')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(set(page)).toHaveText('Projekt');
  await page.getByTestId('set-open').click();
  await page.getByTestId('set-working').click();
  await page.getByTestId('working-style-Studie').click();
  await expect(set(page)).toHaveText('Studie');
  await expect(page.getByTestId('back-to-working')).toHaveCount(0);
});

test(`${R}: jiné vrstvy mají hvězdičku a řádek s ↺; ručně skrytý prvek má vlastní větu`, async ({ page }) => {
  await start(page);
  await inList(page, 'Projekt, jiné vrstvy').click();
  await expect(page.getByTestId('set-changed')).toBeVisible();
  const row = page.getByTestId('view-change').filter({ hasText: 'Kombinace vrstev Bez trámů' });
  if (!(await row.isVisible())) await viewGroup(page, 'Úpravy pohledu');
  await row.getByTestId('view-change-reset').click();
  await expect(page.getByTestId('set-changed')).toHaveCount(0);
  await inList(page, 'Projekt, skrytá zeď').click();
  await expect(page.getByTestId('temp-section')).toContainText('Ručně skryto v pohledu: 1');
  await page.getByTestId('set-open').click();
  await expect(page.getByTestId('set-unhide')).toContainText('(1)');
});
