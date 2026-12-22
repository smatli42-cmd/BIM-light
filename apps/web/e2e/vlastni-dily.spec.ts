// Vlastní díly nábytku (docs/STAV-tvary-3d.md D 1–5): k čemu předmět slouží se volí v editoru šablon, podnož
// u stolu a tvar konzole u police dlaždicí; každá volba je jeden krok Zpět.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'STAV-tvary-3d';
const t = (page: Page, id: string) => page.getByTestId(id);
const snap = async (page: Page, name: string) => {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

const cabinet = (page: Page, mark: string) =>
  page.evaluate(
    (mk) => Object.values(window.__bim!.model().cabinets).find((c) => c.mark === mk)! as never as Cab,
    mark,
  );
interface Cab {
  readonly id: string;
  readonly table?: { readonly base: string; readonly baseTypeId?: string; readonly baseCount?: number };
  readonly fittings?: readonly { readonly id: string; readonly typeId?: string; readonly count?: number }[];
}

async function openEditor(page: Page, mark: string) {
  await openFlag(page, '&ukazka=vlastni-dily');
  const c = await cabinet(page, mark);
  await page.evaluate((id) => window.__bim!.pickCabinets([id]), c.id);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await t(page, 'cabinet-open-editor').click();
  return c;
}
const templateId = (page: Page, name: string) =>
  page.evaluate(
    (n) => Object.values(window.__bim!.model().itemTemplates!).find((x) => x.name === n)!.id as string,
    name,
  );

test(`${P} D 1: „Slouží jako“ a převzaté rozměry v editoru šablon`, async ({ page }) => {
  await openFlag(page, '&ukazka=vlastni-dily');
  await t(page, 'tab-library').click();
  await t(page, 'lib-tab-furniture').click();
  await t(page, 'lib-furn-own').getByRole('button').first().click();
  const id = await templateId(page, 'Trubková podnož');
  // Díl se do půdorysu nevkládá: klik na dlaždici ho otevře k úpravě.
  await t(page, `lib-furn-own-${id}`).locator('.lib-prev').click();
  await expect(t(page, 'tpl-title')).toContainText('Trubková podnož');
  await expect(t(page, 'tpl-sub')).toContainText('1 kus v projektu');
  if (!(await t(page, 'tpl-purpose').isVisible())) await t(page, 'tpl-sec-item-row').click();
  await expect(t(page, 'tpl-purpose')).toBeVisible();
  await snap(page, 'editor-sablon');
  const takes = () =>
    page.evaluate((x) => (window.__bim!.model().itemTemplates![x] as { takes?: object }).takes, id);
  await expect.poll(takes).toEqual({ width: 'šířka', depth: 'hloubka', height: 'výška' });
  await t(page, 'tpl-take-width').selectOption('');
  await expect.poll(takes).toEqual({ depth: 'hloubka', height: 'výška' });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(takes).toEqual({ width: 'šířka', depth: 'hloubka', height: 'výška' });
});

test(`${P} D 2–3: podnož stolu dlaždicí, počet podnoží, Zpět jedním krokem`, async ({ page }) => {
  await openEditor(page, 'J1');
  const table = async () => (await cabinet(page, 'J1')).table!;
  await expect(t(page, 'table-base')).toBeVisible();
  const [x, trapezoid] = [await templateId(page, 'Rám X'), await templateId(page, 'Rám lichoběžník')];
  await expect(t(page, `table-base-tpl:${x}`)).toHaveAttribute('aria-pressed', 'true');
  const before = await table();
  await t(page, `table-base-tpl:${trapezoid}`).click();
  await expect.poll(async () => (await table()).baseTypeId).not.toBe(before.baseTypeId);
  await snap(page, 'stul-podnoz');
  await page.keyboard.press('Control+z');
  await expect.poll(table).toEqual(before);
  await t(page, 'table-base-count').selectOption('1');
  await expect.poll(async () => (await table()).baseCount ?? 1).toBe(1);
  await t(page, 'table-base-legs').click();
  await expect.poll(async () => (await table()).base).toBe('legs');
  await expect.poll(async () => (await table()).baseTypeId).toBeUndefined();
});

test(`${P} D 5: konzole police – klik v pohledu, tvar dlaždicí a počet`, async ({ page }) => {
  const c = await openEditor(page, 'P1');
  const fit = async () => (await cabinet(page, 'P1')).fittings![0]!;
  const id = c.fittings![0]!.id;
  await expect(t(page, 'cab-editor-main')).toBeVisible();
  const box = (await t(page, 'cab-editor-main').boundingBox())!;
  // Konzole je v pohledu na čelo pod policí: hledej ji v okolí středu, ne pevným bodem.
  const tile = t(page, `fitting-${id}-shape-plain`);
  for (let i = 0; i < 24 && !(await tile.isVisible()); i++)
    await page.mouse.click(
      box.x + box.width * (0.1 + (i % 12) * 0.018),
      box.y + box.height * (i < 12 ? 0.5 : 0.54),
    );
  await expect(tile).toBeVisible();
  await snap(page, 'police-konzole');
  await tile.click();
  await expect.poll(async () => (await fit()).typeId).toBeUndefined();
  await t(page, 'undo').click();
  await expect.poll(async () => (await fit()).typeId).toBeTruthy();
  await t(page, `fitting-${id}-count`).fill('3');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await fit()).count).toBe(3);
});
