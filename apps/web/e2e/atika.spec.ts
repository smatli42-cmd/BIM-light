// Plochá střecha P2 (STAV-plocha-strecha, za přepínačem ?flags=atika): klikem jako uživatel – výběr atiky na
// podlaží Střecha, sekce Oplechování koruny (přesah, zrušení) a varování nízké atiky po změně výšky.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

const P = 'STAV-plocha-strecha P2';

const coping = (page: Page) =>
  page.evaluate(() => {
    const h = window.__bim!;
    return h.query('wall.coping', { wallId: h.selection().walls[0] }) as {
      coping: { outside: number } | null;
      parapet: { aboveSurface: number }[];
    };
  });

async function openRoof(page: Page) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('./?flags=atika&ukazka=atika');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-storey-Střecha').click();
  await page.evaluate(() => window.__bim!.setView(0.05, 200, 700));
}

test(`${P} 3: klik na atiku – sekce Oplechování; přesah vně 80 a zrušení jako příkaz`, async ({ page }) => {
  await openRoof(page);
  // Západní atika: vnitřní líc x = 0, tloušťka 300 ven.
  await clickAt(page, -150, 2000);
  await expect(page.getByTestId('wall-coping')).toBeVisible();
  await expect(page.getByTestId('coping-on')).toBeChecked();
  expect((await coping(page)).parapet[0]?.aboveSurface).toBeCloseTo(500);
  await page.getByTestId('coping-outside').fill('80');
  await page.getByTestId('coping-outside').press('Enter');
  await expect.poll(async () => (await coping(page)).coping?.outside).toBe(80);
  await page.getByTestId('coping-on').uncheck();
  await expect.poll(async () => (await coping(page)).coping).toBeNull();
});
