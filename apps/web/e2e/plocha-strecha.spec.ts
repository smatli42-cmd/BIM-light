// Plochá střecha P1 (STAV-plocha-strecha, za přepínačem ?flags=plocha-strecha): klikem jako uživatel – výběr
// střechy na podlaží Střecha, sekce Spád v info boxu (spád, druh), nástroj Vpusť a smazání vpusti ze seznamu.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'STAV-plocha-strecha P1';

const drainage = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    const slab = Object.values(h.model().elements).find(
      (e) => e.category === 'slab' && e.slabFunction === 'roof',
    )!;
    return h.query('slab.drainage', { slabId: slab.id }) as {
      drains: unknown[];
      lowest: number;
      highest: number;
      drainage: { mode: string; slope: number };
    };
  });

async function openRoof(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?flags=plocha-strecha&ukazka=plocha-strecha');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-storey-Střecha').click();
  await page.evaluate(() => window.__bim!.setView(0.05, 200, 700));
}

test(`${P} 5, 7: klik na střechu – sekce Spád; spád 3 % a rovina mění výšky jako příkaz`, async ({
  page,
}) => {
  await openRoof(page);
  await clickAt(page, 6000, 1500);
  const section = page.getByTestId('slab-drainage');
  await expect(section).toBeVisible();
  await expect(page.getByTestId('drain-count')).toHaveText('2');
  const before = await drainage(page);
  // Roh desky (−150, 8 150) je od vpusti (3 000, 4 000) „čtvercově“ 4 150 mm → 2 % = 83 mm.
  expect(before.highest - before.lowest).toBeCloseTo(83);
  await page.getByTestId('drainage-slope').fill('3');
  await page.getByTestId('drainage-slope').press('Enter');
  await expect.poll(async () => (await drainage(page)).drainage.slope).toBe(3);
  expect((await drainage(page)).highest - before.lowest).toBeCloseTo(124.5);
  await page.getByTestId('drainage-mode').selectOption('plane');
  await expect.poll(async () => (await drainage(page)).drainage.mode).toBe('plane');
  await expect(page.getByTestId('drainage-direction')).toBeVisible();
});

test(`${P} 8: Osadit vpusť… a klik do střechy přidá vpusť; Smazat v seznamu ji odebere`, async ({ page }) => {
  await openRoof(page);
  await clickAt(page, 6000, 1500);
  await page.getByTestId('drain-tool').click();
  await clickAt(page, 6000, 6500);
  await expect.poll(async () => (await drainage(page)).drains.length).toBe(3);
  // Klik mimo střechu: hláška, vpusť nepřibude.
  await clickAt(page, 6000, 10500);
  await expect(page.getByTestId('toast')).toContainText('Klikni do ploché střechy');
  await page.keyboard.press('Escape');
  await clickAt(page, 6000, 1500);
  await page.getByTestId('drain-delete-2').click();
  await expect.poll(async () => (await drainage(page)).drains.length).toBe(2);
});
