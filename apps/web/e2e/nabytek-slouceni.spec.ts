// Prohlížečový test slučování přihrádek (připomínka uživatele 2026-12-27) na skříni R1 z ukázky: skutečná myš a
// klávesnice, výběr s Ctrl, Delete příčky a volba jen desky.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'připomínka 2026-12-27 / sloučit přihrádky';

/** Skříň R1 v editoru se dvěma příčkami z ikony: 643 / 643 / 643. */
async function openR1(page: Page) {
  await openFlag(page, '&ukazka=rychle-skladani');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 600));
  await clickAt(page, 2500, 4500);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('cm-pal-pricka').click();
  await page.getByTestId('cm-pal-pricka').click();
  const widths = () =>
    page.evaluate(() => {
      const c = Object.values(window.__bim!.model().cabinets).find((q) => q.mark === 'R1')!;
      const r = window.__bim!.query('cabinet.spaces', { cabinetId: c.id }) as { spaces: { width: number }[] };
      return r.spaces.map((s) => Math.round(s.width));
    });
  await expect.poll(widths).toEqual([643, 643, 643]);
  const click = async (x: number, key?: 'Control') => {
    const p = await frontPoint(page, x, 1100);
    if (key) await page.keyboard.down(key);
    await page.mouse.click(p.x, p.y);
    if (key) await page.keyboard.up(key);
  };
  await page.keyboard.press('Escape');
  return { widths, click };
}
/** Středy přihrádek a první příčky (mm zleva). */
const [LEFT, MID, RIGHT, WALL] = [340, 1000, 1660, 670];

test(`${T} 1, 3: levá a prostřední se sloučí z Přidat i z Nastavit, třetí zůstane; nesousední hláška`, async ({
  page,
}) => {
  const { widths, click } = await openR1(page);
  await click(LEFT);
  await click(MID, 'Control');
  await page.getByTestId('cm-tab-pridat').click();
  await expect(page.getByTestId('cm-fn-sloucit')).toContainText('jen vybrané');
  if (process.env.SNIMKY) await page.screenshot({ path: `${process.env.SNIMKY}/slouceni-pridat.png` });
  await page.getByTestId('cm-fn-sloucit').click();
  await expect.poll(widths).toEqual([1303, 643]);
  await page.keyboard.press('Control+z');
  await expect.poll(widths).toEqual([643, 643, 643]);
  await page.keyboard.press('Escape');
  await click(LEFT);
  await page.getByTestId('cm-tab-nastavit').click();
  await expect(page.getByTestId('cm-join')).toHaveText('Zrušit celé dělení (3 přihrádky)');
  await click(RIGHT, 'Control');
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId('cm-join').click();
  await expect(page.getByTestId('toast').last()).toContainText('nesousedí');
  expect(await widths()).toEqual([643, 643, 643]);
});

test(`${T} 2: příčka a Delete sloučí dvě přihrádky, koš stejně; Odebrat jen desku dělení nechá`, async ({
  page,
}) => {
  const { widths, click } = await openR1(page);
  await click(WALL);
  await page.keyboard.press('Delete');
  await expect.poll(widths).toEqual([1303, 643]);
  await page.keyboard.press('Control+z');
  await click(WALL);
  await page.getByTestId('cm-delete').click();
  await expect.poll(widths).toEqual([1303, 643]);
  await page.keyboard.press('Control+z');
  await click(WALL);
  await page.getByTestId('cm-tab-nastavit').click();
  if (process.env.SNIMKY) await page.screenshot({ path: `${process.env.SNIMKY}/slouceni-pricka.png` });
  await page.getByTestId('cm-bar-bare').click();
  expect(await widths()).toEqual([643, 643, 643]);
  await click(LEFT);
  await click(MID, 'Control');
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId('cm-join').click();
  await expect.poll(widths).toEqual([1303, 643]);
});
