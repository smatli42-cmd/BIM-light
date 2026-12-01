// Prohlížečový test roviny řezu v místě otvoru (pokyn uživatele 2026-12-01, STAV-rovina-rezu): otvor nad
// rovinou řezu se řeže ve středu své výšky, výběr v půdorysu, volba Zobrazení v půdorysu v info boxu.
import { expect, test } from '@playwright/test';
import { clickAt, model, open, selection, wall } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

interface Plan {
  plan: string;
  planCutHeight: number;
}

test('STAV-rovina-rezu 1, 3: otvor s parapetem 1 500 je řezem, volba v info boxu ho dá čárkovaně', async ({
  page,
}) => {
  const w = await wall(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
  await page.evaluate(
    (id) => window.__bim!.run('opening.create', { wallId: id, offset: 1400, sill: 1500, height: 800 }),
    w,
  );
  const plan = () =>
    page.evaluate(() => {
      const h = window.__bim!;
      return (h.query('opening.list', { viewId: h.viewId() }) as Plan[])[0]!;
    });
  await expect.poll(plan).toMatchObject({ plan: 'cut', planCutHeight: 1900 });
  await clickAt(page, 2000, 150);
  expect((await selection(page)).openings).toHaveLength(1);
  const select = page.getByTestId('opening-plan-display');
  await expect(select).toHaveValue('auto');
  await select.selectOption('overhead');
  await expect.poll(async () => Object.values((await model(page)).openings)[0]!.planDisplay).toBe('overhead');
  await expect.poll(plan).toMatchObject({ plan: 'above' });
});
