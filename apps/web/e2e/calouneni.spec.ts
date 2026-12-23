// Čalounění desky nábytku (docs/STAV-calouneni.md 1–4, 8): vzor, strana, pole a potah v editoru skříně, vzor na
// společném sedáku sestavy, „čalounění desky“ a měkký povrch v editoru šablon; každá volba je jeden krok Zpět.
import { expect, test, type Page } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const P = 'STAV-calouneni';
const t = (page: Page, id: string) => page.getByTestId(id);
const snap = async (page: Page, name: string) => {
  const dir = process.env['SNIMKY'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
};

interface Fit {
  readonly id: string;
  readonly typeId?: string;
  readonly side?: string;
  readonly cols?: number;
  readonly thickness?: number;
  readonly host: string;
}
interface Cab {
  readonly id: string;
  readonly boards: readonly { readonly id: string; readonly orientation: string }[];
  readonly fittings?: readonly Fit[];
}
const cabinet = (page: Page, mark: string) =>
  page.evaluate(
    (mk) => Object.values(window.__bim!.model().cabinets).find((c) => c.mark === mk)! as never as Cab,
    mark,
  );
const templateId = (page: Page, name: string) =>
  page.evaluate(
    (n) => Object.values(window.__bim!.model().itemTemplates!).find((x) => x.name === n)!.id as string,
    name,
  );

async function openEditor(page: Page, mark: string) {
  await openFlag(page, '&ukazka=calouneni&flags=calouneni');
  const c = await cabinet(page, mark);
  await page.evaluate((id) => window.__bim!.pickCabinets([id]), c.id);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await t(page, 'cabinet-open-editor').click();
  await expect(t(page, 'cab-editor-main')).toBeVisible();
  return c;
}

test(`${P} 2–3: klik na opěrák ukáže čalounění; vzor, pole, tloušťka a potah, Zpět po jednom kroku`, async ({
  page,
}) => {
  const c = await openEditor(page, 'L1');
  const [seat, back] = c.fittings!;
  const now = async () => (await cabinet(page, 'L1')).fittings!.find((f) => f.id === back!.id)!;
  const at = await frontPoint(page, 800, 700);
  await page.mouse.click(at.x, at.y);
  const f = `fitting-${back!.id}`;
  await expect(t(page, `${f}-side`)).toHaveValue('front');
  // U vybraného čalounění se nenabízí dekor desek.
  await expect(t(page, 'tb-palette')).toHaveCount(0);
  await snap(page, 'panel-operak');
  const diamonds = await templateId(page, 'Kosočtverce s knoflíky');
  const before = await now();
  await t(page, `${f}-pattern-tpl:${diamonds}`).click();
  await expect.poll(async () => (await now()).typeId).not.toBe(before.typeId);
  await snap(page, 'panel-kosoctverce');
  await t(page, 'undo').click();
  await expect.poll(now).toEqual(before);
  await t(page, `${f}-cols`).getByRole('button').last().click();
  await expect.poll(async () => (await now()).cols).toBe(2);
  await expect(t(page, `${f}-gap`)).toBeVisible();
  await t(page, `${f}-thickness`).fill('55');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await now()).thickness).toBe(55);
  await t(page, 'undo').click();
  await expect.poll(async () => (await now()).thickness).toBe(before.thickness);
  expect((await cabinet(page, 'L1')).fittings!.find((x) => x.id === seat!.id)).toEqual(seat);
});

test(`${P} 2: čalounění se k dílci přidá z nabídky Přidat na volnou stranu a křížek ho odebere`, async ({
  page,
}) => {
  const c = await openEditor(page, 'L1');
  const n = c.fittings?.length ?? 0;
  const count = async () => (await cabinet(page, 'L1')).fittings?.length ?? 0;
  // Hrana desky sedáku je v čele vidět pod čalouněním.
  const at = await frontPoint(page, 800, 409);
  await page.mouse.click(at.x, at.y);
  await t(page, 'fitting-add').click();
  await t(page, 'fitting-add-upholstery').click();
  await expect.poll(count).toBe(n + 1);
  const added = (await cabinet(page, 'L1')).fittings!.at(-1)!;
  expect(added.side).toBe('bottom');
  await t(page, `fitting-${added.id}-remove`).click();
  await expect.poll(count).toBe(n);
});

test(`${P} 8: společný sedák sestavy – vzor z obrázků a zpátky hladká pěna`, async ({ page }) => {
  await openFlag(page, '&ukazka=calouneni&flags=calouneni');
  const pattern = () =>
    page.evaluate(() => {
      const all = Object.values(window.__bim!.model().cabinets) as never as (Cab & { shared?: object })[];
      return all.find((c) => c.shared)!.fittings?.[0]?.cols;
    });
  await page.evaluate(() => window.__bim!.setView(0.1, -200, 500));
  const at = await page.evaluate(() => window.__bim!.toPage(3911, 1717));
  await page.mouse.click(at.x, at.y);
  // Společný díl je v seznamu členů poslední.
  await t(page, 'group-member').last().click();
  await expect(t(page, 'shared-upholstery')).toBeVisible();
  await t(page, 'shared-upholstery').scrollIntoViewIfNeeded();
  await snap(page, 'spolecny-sedak');
  await t(page, 'shared-cols').getByRole('button').last().click();
  await expect.poll(pattern).toBe(4);
  await t(page, 'shared-pattern-plain').click();
  await expect.poll(pattern).toBeUndefined();
  await t(page, 'undo').click();
  await expect.poll(pattern).toBe(4);
});

test(`${P} 1, 4: nová šablona z měkkého povrchu a „čalounění desky“ v editoru šablon`, async ({ page }) => {
  await openFlag(page, '&ukazka=calouneni&flags=calouneni');
  await t(page, 'tab-library').click();
  await t(page, 'lib-tab-furniture').click();
  await t(page, 'lib-furn-own').getByRole('button').first().click();
  await t(page, 'lib-furn-own-new').click();
  await expect(t(page, 'tpl-title')).toContainText('Nová šablona');
  const def = () =>
    page.evaluate(() => Object.values(window.__bim!.model().itemTemplates!).at(-1)! as never as Tpl);
  await page.getByRole('button', { name: 'Přidat díl' }).first().click();
  await page.getByRole('button', { name: 'Měkký povrch' }).last().click();
  await expect.poll(async () => (await def()).parts[0]?.shape.kind).toBe('cushion');
  await t(page, 'tpl-cushion-pattern').selectOption('diamonds');
  await expect.poll(async () => (await def()).parts[0]?.shape.pattern).toBe('diamonds');
  await snap(page, 'editor-sablon-mekky-povrch');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Escape');
  await t(page, 'tpl-sec-item-row').click();
  await t(page, 'tpl-purpose').selectOption('upholstery');
  await expect.poll(async () => (await def()).mounts).toEqual(['upholstery']);
  await expect(t(page, 'tpl-take-width')).toBeVisible();
  await snap(page, 'editor-sablon-calouneni');
});
interface Tpl {
  readonly mounts: readonly string[];
  readonly parts: readonly { readonly shape: { readonly kind: string; readonly pattern?: string } }[];
}
