// Prohlížečové testy: nápověda N1 (návrh nápovědy, rozhodnutí 2026-11-30) – panel v pravé liště, rozcestník,
// stránka z markdownu, generované přehledy příkazů a kláves, hledání, ?napoveda=, samostatné okno.
import { expect, test } from './base.ts';
import { open } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'návrh-nápovědy N1';

test(`${T}: ikona Nápověda v pravé liště otevře rozcestník, odkaz vede na stránku a Zpět vrátí`, async ({
  page,
}) => {
  await open(page);
  await openSection(page, 'help');
  await expect(page.getByTestId('help-page-body-rozcestnik')).toBeVisible();
  await page.getByTestId('help-chapter-Začínáme').click();
  await page.getByTestId('help-page-prostredi').click();
  await expect(page.getByTestId('help-page-body-prostredi')).toContainText('Info box');
  await page.getByLabel('Zpět', { exact: true }).last().click();
  await expect(page.getByTestId('help-page-body-rozcestnik')).toBeVisible();
});

test(`${T}: přehledy z registru – příkazy se skupinami a klávesy z tabulky`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?napoveda=prikazy');
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('help-commands').first()).toContainText('Stěna');
  await page
    .locator('summary')
    .filter({ hasText: /^Stěna \(\d+\)$/ })
    .click();
  await expect(page.getByTestId('help-cmd-wall.create')).toContainText('W');
  await page.getByTestId('help-search').fill('klávesy');
  await page.getByTestId('help-results').getByText('Všechny klávesy').click();
  await expect(page.getByTestId('help-keys')).toContainText('Shift+O');
  await expect(page.getByTestId('help-keys')).toContainText('Mezerník');
});

test(`${T}: samostatné okno nápovědy bez projektu (?napoveda=klavesy&okno)`, async ({ page }) => {
  await page.goto('./?napoveda=klavesy&okno');
  await expect(page.getByTestId('help-keys')).toBeVisible();
  await expect(page.getByTestId('drawing-canvas')).toHaveCount(0);
});

test(`${T}: bublina nástroje bere klávesu z tabulky kláves`, async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-testid="palette"] [aria-label="Okno"]')).toHaveAttribute(
    'title',
    'Okno – Shift+O',
  );
  await expect(page.locator('[data-testid="palette"] [aria-label="Výběr"]')).toHaveAttribute(
    'title',
    'Výběr – Esc',
  );
});
