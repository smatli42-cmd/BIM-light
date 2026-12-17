// Prohlížečové testy stylu otevřeného řezu (hlášení uživatele 2026-11-27: „Když mám otevřený řez, pořád ukazuje
// styl Projekt. Když přepnu na Studii, celý výkres zmizí a okno se přepne na půdorys.“). Základ 26: přepnutí
// stylu mění jen vzhled řezu v témže okně – přepínačem sady nahoře i výběrem stylu v záhlaví okna řezu.
import { expect, test, type Page } from './base.ts';
import { pickSet } from './rozhrani-helpers.ts';

const hatches = async (page: Page) =>
  Number(await page.getByTestId('section-canvas').getAttribute('data-hatches'));
const prims = async (page: Page) =>
  Number(await page.getByTestId('section-canvas').getAttribute('data-primitives'));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rezy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-label')).toHaveText('Řez · Řez A · 1:100');
});

test('základ 26 / hlášení uživatele: přepínač sady Studie ↔ Projekt mění jen vzhled řezu, okno zůstane na řezu', async ({
  page,
}) => {
  await pickSet(page, 'Studie');
  await expect(page.getByTestId('section-label')).toBeVisible();
  await expect(page.getByTestId('drawing-canvas')).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const m = window.__bim!.model();
      return m.display.styles[Object.values(m.sections).find((x) => x.name === 'Řez A')!.styleId]!.name;
    }),
  ).toBe('Studie');
  await expect.poll(() => prims(page)).toBeGreaterThan(20);
  expect(await hatches(page)).toBe(0);
  await expect(page.getByTestId('set-name')).toHaveText('Studie');
  await pickSet(page, 'Projekt');
  await expect(page.getByTestId('section-label')).toBeVisible();
  await expect.poll(() => hatches(page)).toBeGreaterThan(10);
  await expect(page.getByTestId('tab-Řez A')).toHaveAttribute('aria-selected', 'true');
});

test('základ 26: Sada v okně řezu (dřív výběr stylu v záhlaví) – Studie bez šraf, Projekt se šrafami, okno zůstane', async ({
  page,
}) => {
  await pickSet(page, 'Studie');
  // Obě hodnoty z téhož překreslení (dřív se četly šrafy z prázdného okna před vykreslením).
  await expect.poll(async () => (await prims(page)) > 20 && (await hatches(page)) === 0).toBe(true);
  await expect(page.getByTestId('set-name')).toHaveText('Studie');
  await pickSet(page, 'Projekt');
  await expect.poll(() => hatches(page)).toBeGreaterThan(10);
  await expect(page.getByTestId('section-label')).toBeVisible();
});
