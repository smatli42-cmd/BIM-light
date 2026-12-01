// Prohlížečové testy: trasování (připomínka uživatele 2026-12-01; Archicad Trace & Reference, Revit Underlay) –
// šedý odkaz spodního podlaží, přichytávání k jeho prvkům, volba v nabídce, zapamatování po obnovení stránky.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, model, open, run } from './helpers.ts';

/** Pod aktivním 1.NP vloží 1.PP se stěnou 0 → 4000 (Zdivo 300); vrátí její rohy (líce). */
async function basement(page: Page) {
  const active = await page.evaluate(() => window.__bim!.storeyId());
  const [pp] = await run(page, 'storey.insert', { storeyId: active, where: 'below' });
  const typeId = await page.evaluate(() => window.__bim!.typeId('Zdivo 300'));
  await run(page, 'wall.create', {
    storeyId: pp,
    typeId,
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } },
  });
  return { active, pp: pp as string };
}

/** Nástrojem Stěna z bodu u rohu stěny 1.PP nahoru; vrátí začátek nové stěny na aktivním podlaží. */
async function drawFromCorner(page: Page, active: string) {
  await page.keyboard.press('w');
  await clickAt(page, 3960, 30);
  await clickAt(page, 3960, 3000);
  await page.keyboard.press('Escape');
  const m = await model(page);
  const own = Object.values(m.elements).filter((e) => e.storeyId === active);
  expect(own).toHaveLength(1);
  return { start: own[0]!.path.start, relations: Object.keys(m.relations).length };
}

test.beforeEach(async ({ page }) => {
  await open(page);
});

test('trasování: Shift+F2 zapne odkaz, stěna se přichytí k rohu stěny spodního podlaží', async ({ page }) => {
  const { active } = await basement(page);
  await expect(page.getByTestId('trace-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Shift+F2');
  await expect(page.getByTestId('trace-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('trace-menu')).toContainText('Níž · 1.PP');
  const { start, relations } = await drawFromCorner(page, active);
  expect(start.x).toBeCloseTo(4000, 3);
  expect([0, 150, -150, 300, -300].some((y) => Math.abs(start.y - y) < 0.5)).toBe(true);
  expect(relations).toBe(0);
});

test('trasování: bez přichytávání k odkazu (volba v nabídce) zůstane volný bod', async ({ page }) => {
  const { active } = await basement(page);
  await page.getByTestId('trace-toggle').click();
  await page.getByTestId('trace-menu').click();
  await page.getByTestId('trace-snap').click();
  await page.keyboard.press('Escape');
  const { start } = await drawFromCorner(page, active);
  expect(start.x).toBeCloseTo(3960, 3);
});

test('trasování: zapnuté trasování a intenzita přežijí obnovení stránky', async ({ page }) => {
  await page.getByTestId('trace-toggle').click();
  await page.getByTestId('trace-menu').click();
  await page.getByTestId('trace-menu-menu').getByText('silná').click();
  await page.reload();
  await page.waitForFunction(() => !!window.__bim);
  await expect(page.getByTestId('trace-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('trace-menu').click();
  await expect(page.getByTestId('trace-menu-menu').getByText('silná')).toHaveClass(/on/);
});
