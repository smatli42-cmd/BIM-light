// Prohlížečový test etapy 4 menu nábytku (docs/maketa-menu-nabytku.md 5): nový kus obrázkem do půdorysu s mírami předem,
// stůl a lavice v panelu, židle vybraná v půdorysu. Skutečnou myší, model jen čteme.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const T = 'maketa-menu-nabytku 5 / etapa 4';

async function start(page: Page) {
  await openFlag(page, '&flags=nabytek-menu');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 350));
}
const tap = (page: Page, ...ids: string[]) =>
  ids.reduce(async (p, id) => (await p, page.getByTestId(id).click()), Promise.resolve());
async function put(page: Page, id: string, value: string) {
  await page.getByTestId(id).fill(value);
  await page.getByTestId(id).press('Enter');
}
const cabinet = (page: Page) =>
  page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets)[0]!;
    const legs = (c.profileParts ?? []).map((p) => ({ gen: p.gen, x: p.path[0]!.x }));
    return { table: c.table, width: c.corpus?.width, roles: c.roles, legs };
  });

/** Otevře přehled Nový kus nábytku z hlavní palety (v nižším okně je celá rodina pod jedním tlačítkem). */
async function overview(page: Page) {
  await page
    .getByTestId('palette')
    .getByTestId(/^pal-(tool-newFurniture|furniture)$/)
    .click();
  await expect(page.getByTestId('cabinet-new-menu')).toBeVisible();
}

test(`${T}: jídelní stůl z obrázku s délkou předem, v panelu ovál a rám X`, async ({ page }) => {
  await start(page);
  await overview(page);
  await tap(page, 'cm-new-tab-stoly', 'cm-new-d_stulJ');
  await put(page, 'cm-new-width', '1700');
  await moveTo(page, 1000, 1000);
  await clickAt(page, 1000, 1000);
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  expect((await cabinet(page)).table).toMatchObject({ width: 1700, base: 'legs' });
  // Paleta zkratek je stolová.
  await expect(page.getByTestId('cm-pal-pruchodka')).toBeVisible();
  await expect(page.getByTestId('cm-pal-pricka')).toHaveCount(0);
  await tap(page, 'cm-group-deskaSt', 'cm-fn-top_oval');
  await put(page, 'table-thickness', '30');
  await tap(page, 'cm-back', 'cm-group-podnoz', 'cm-fn-pod_x');
  await expect(page.getByTestId('cm-fn-pod_x')).toHaveAttribute('aria-pressed', 'true');
  expect((await cabinet(page)).table?.base).toBe('custom');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await cabinet(page)).table?.base).toBe('legs');
});

test(`${T}: lavice z obrázku, výška sedu a zásuvky v Nastavit`, async ({ page }) => {
  await start(page);
  await overview(page);
  await tap(page, 'cm-new-tab-sezeni', 'cm-new-d_lavice');
  await clickAt(page, 1000, 1000);
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  await tap(page, 'cm-tab-nastavit', 'cm-kit-storage-drawers');
  await put(page, 'cm-kit-width', '1800');
  await expect(page.getByTestId('cm-kit-storage-drawers')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await cabinet(page)).width).toBe(1800);
  await expect(page.getByTestId('cm-kit-seatHeight')).toHaveValue('450');
});

test(`${T}: vybraná židle má v půdorysu panel s mírami a natočením`, async ({ page }) => {
  await start(page);
  await overview(page);
  await tap(page, 'cm-new-tab-sezeni', 'cm-new-d_zidle', 'cm-new-item-chair');
  await clickAt(page, 1000, 1000);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await clickAt(page, 1000, 850);
  await expect(page.getByTestId('cabinet-item-menu')).toBeVisible();
  await tap(page, 'cm-item-poloha');
  await put(page, 'cm-item-rotation', '90');
  const rotation = () => page.evaluate(() => Object.values(window.__bim!.model().items)[0]!.rotation);
  await expect.poll(rotation).toBe(90);
});

test('nohy stolu 1–4: přidat pátou nohu klikem, posunout myší, nastavit profil a smazat', async ({
  page,
}) => {
  await start(page);
  await overview(page);
  await tap(page, 'cm-new-tab-stoly', 'cm-new-d_stulJ');
  await put(page, 'cm-new-width', '2400');
  await moveTo(page, 1000, 1000);
  await clickAt(page, 1000, 1000);
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  const legs = async () => (await cabinet(page)).legs;
  await tap(page, 'cm-group-podnoz', 'cm-fn-nohaPl');
  // Nástroj přepne velký pohled na půdorys; střed kresby je střed desky.
  const main = page.getByTestId('cab-editor-main');
  await expect(page.locator('.cab-r7-main')).toContainText('Půdorys');
  await page.waitForTimeout(300);
  const box = (await main.boundingBox())!;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(cx - 3, cy);
  await page.mouse.click(cx, cy);
  await expect.poll(legs).toHaveLength(5);
  expect((await legs())[4]).toEqual({ gen: 'table:leg:a1', x: 1200 });
  await expect(page.getByTestId('cm-leg-scope-vsechny')).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 40, cy, { steps: 4 });
  await page.mouse.move(cx + 80, cy, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await legs())[4]!.x).toBeGreaterThan(1300);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await legs())[4]!.x).toBe(1200);
  await tap(page, 'cm-profile-hranol-60x60');
  await put(page, 'cm-leg-inset', '200');
  await expect.poll(async () => (await legs())[0]!.x).toBe(230);
  await tap(page, 'cm-delete');
  await expect.poll(legs).toHaveLength(4);
});
