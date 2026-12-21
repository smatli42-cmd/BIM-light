// Menu skupiny a pracovní desky (maketa menu skupiny, varianta A; přepínač menu-skupiny): seznam Prvky skupiny,
// řádek ‹ Skupina a Esc zpět na skupinu, karta Úprava skupiny v liště, menu desky a značka spoje ve výkresu.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const clickModel = async (page: Page, x: number, y: number) => {
  const p = await page.evaluate(([px, py]) => window.__bim!.toPage(px!, py!), [x, y]);
  await page.mouse.click(p.x, p.y);
};
/** Klik do středu skříně se značkou `mark` (poloha = levý přední roh, šířka po ose x, hloubka po y). */
const clickCabinet = async (page: Page, mark: string) => {
  const p = await page.evaluate((mk) => {
    const k = Object.values(window.__bim!.model().cabinets).find((c) => c.mark === mk)!;
    const a = (k.angle * Math.PI) / 180;
    const [u, v] = [300, 280];
    const x = k.position.x + u * Math.cos(a) - v * Math.sin(a);
    const y = k.position.y + u * Math.sin(a) + v * Math.cos(a);
    return window.__bim!.toPage(x, y);
  }, mark);
  await page.mouse.click(p.x, p.y);
};
const picked = (page: Page) => page.evaluate(() => window.__bim!.selection().kinds);

test.beforeEach(async ({ page }) => {
  await openFlag(page, '&flags=menu-skupiny&ukazka=menu-skupiny');
  await page.evaluate(() => window.__bim!.setView(0.08, -50, 500));
});

test('maketa menu skupiny A1–A2: Prvky skupiny, klik na řádek vybere prvek, ‹ Skupina a Esc vrátí skupinu', async ({
  page,
}) => {
  await clickCabinet(page, 'K2');
  await page.getByTestId('group-members-more').click();
  const rows = page.getByTestId('group-member').filter({ hasText: 'Skříň' });
  await expect(rows.first()).toBeVisible();
  await rows.first().click();
  await expect.poll(async () => (await picked(page)).cabinetIds?.length).toBe(1);
  await expect(page.getByTestId('group-back')).toContainText('Kuchyň do L');
  // Kontrola rozdílu: Esc s rozdělaným nástrojem zruší nástroj, výběr prvku zůstane (pravidla-interakce).
  await page.getByRole('button', { name: 'Přesunout' }).click();
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await picked(page)).cabinetIds?.length).toBe(1);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await picked(page)).cabinetIds?.length).toBeGreaterThan(1);
});

test('maketa menu skupiny A2: karta Úprava skupiny v liště, Hotovo režim ukončí', async ({ page }) => {
  await clickCabinet(page, 'K2');
  await page.getByRole('button', { name: 'Upravit skupinu' }).click();
  await expect(page.getByTestId('group-edit-done')).toBeVisible();
  await expect(page.getByTestId('infobox-title')).toContainText('Kuchyň do L');
  await page.getByTestId('group-edit-done').click();
  await expect(page.getByTestId('group-edit-done')).toHaveCount(0);
});

test('maketa menu skupiny DeskaSpoj: značka spoje u desky, volba z nabídky je jeden krok Zpět', async ({
  page,
}) => {
  await page.goto('./?flags=menu-skupiny&ukazka=menu-skupiny');
  await page.waitForFunction(() => !!window.__bim);
  const kind = () =>
    page.evaluate(() => {
      const w = window.__bim!.query('worktop.list', {}) as {
        mark: string;
        junctionMarks: { kind: string }[];
      }[];
      return w.find((x) => x.mark === 'PD1')!.junctionMarks[0]!.kind;
    });
  await clickModel(page, 1800, 2370);
  await page.getByTestId('junction-mark').first().click();
  await page.getByTestId('junction-menu').getByRole('button', { name: 'Na tupo – končí tahle řada' }).click();
  await expect.poll(kind).toBe('butt');
  await page.getByTestId('undo').click();
  await expect.poll(kind).toBe('miter');
});
