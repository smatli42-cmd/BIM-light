// Návrat chování sestavy a nového kusu, které zmizelo s novým levým menu (pokyn uživatele 2026-12-27): proklikání myší.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag, openNew } from './nabytek-helpers.ts';

const N = (n: string) => `pokyn uživatele 2026-12-27 / návrat chování ${n}`;
const tap = async (page: Page, ...testids: string[]) => {
  for (const t of testids) await page.getByTestId(t).click();
};
const state = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const all = Object.values(m.cabinets ?? {}) as unknown as { shared?: { kind: string; to?: string } }[];
    const tops = Object.values(m.worktops ?? {}) as unknown as { cutouts?: { x: number }[] }[];
    return {
      count: all.length,
      shared: all.flatMap((c) => (c.shared ? [c.shared] : [])),
      cuts: tops.reduce((n, w) => n + (w.cutouts?.length ?? 0), 0),
    };
  });
const shot = (page: Page, name: string) =>
  process.env.SNIMKY ? page.screenshot({ path: `${process.env.SNIMKY}/${name}.png` }) : null;

async function openLine(page: Page) {
  await openFlag(page, '&ukazka=linka');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 150, 550));
  await clickAt(page, 2200, 3500);
  await page.getByTestId('assembly-editor-open').click();
  await expect(page.getByTestId('assembly-menu')).toBeVisible();
}

test(`${N('1, 2')}: víc kusů ze seznamu klávesou i zaškrtnutím, společný díl hned přes ně a přes celou sestavu`, async ({
  page,
}) => {
  await openLine(page);
  await tap(page, 'cm-group-kusy');
  const rows = page.locator('[data-testid^="asm-row-"]:not([data-testid$="-x"])');
  const checks = page.locator('[data-testid^="asm-check-"]');
  await rows.nth(0).click();
  await rows.nth(1).click({ modifiers: ['Control'] });
  await expect(checks.nth(1)).toBeChecked();
  await checks.nth(2).click();
  await expect(page.locator('[data-testid^="asm-check-"]:checked')).toHaveCount(3);
  await shot(page, 'n1-vyber');
  const was = (await state(page)).shared.length;
  await tap(page, 'cm-fn-sKryci');
  await expect.poll(async () => (await state(page)).shared.length).toBe(was + 1);
  expect((await state(page)).shared.find((x) => x.kind === 'topCover')?.to).toBeTruthy();
  await page.keyboard.press('Escape');
  await tap(page, 'cm-pal-spolecne');
  await shot(page, 'n2-spolecne');
  await tap(page, 'cm-fn-sLista');
  await expect.poll(async () => (await state(page)).shared.length).toBe(was + 2);
  expect((await state(page)).shared.find((x) => x.kind === 'strip')?.to).toBeUndefined();
});

test(`${N('1')}: Esc hned po zaškrtnutí zruší výběr a seznam nechá`, async ({ page }) => {
  await openLine(page);
  await tap(page, 'cm-group-kusy');
  const checks = page.locator('[data-testid^="asm-check-"]');
  await checks.nth(0).click();
  await checks.nth(1).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-testid^="asm-check-"]:checked')).toHaveCount(0);
  await expect(checks.first()).toBeVisible();
});

test(`${N('1')}: dvojklik na kus v seznamu ho pořád otevře`, async ({ page }) => {
  await openLine(page);
  await tap(page, 'cm-group-kusy');
  await page.locator('[data-testid^="asm-row-"]').first().dblclick();
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
});

test(`${N('3')}: výřez má u kurzoru náhled, mimo desku ne; klik ho položí`, async ({ page }) => {
  await openLine(page);
  await tap(page, 'cm-group-pracdeska');
  await page.locator('[data-testid^="asm-worktop-"]').first().click();
  await tap(page, 'asm-small-plan', 'cm-set-vyrezy', 'cm-fn-vyrez');
  const was = (await state(page)).cuts;
  const deck = (await page.locator('[data-testid="asm-worktop-plan"]').first().boundingBox())!;
  const at = [deck.x + deck.width * 0.9, deck.y + deck.height / 2] as const;
  const ghost = page.getByTestId('asm-cutout-ghost');
  await page.mouse.move(at[0] - 6, at[1]);
  await page.mouse.move(...at);
  await expect(ghost).toBeVisible();
  await shot(page, 'n3-nahled');
  await page.mouse.move(at[0], deck.y - 60);
  await expect(ghost).toHaveCount(0);
  await page.mouse.click(at[0], deck.y - 60);
  expect((await state(page)).cuts).toBe(was);
  await page.mouse.move(...at);
  await page.mouse.click(...at);
  await expect.poll(async () => (await state(page)).cuts).toBe(was + 1);
});

test(`${N('4')}: Skříň z půdorysu z lišty začne přidávat na jeden klik, Esc skončí`, async ({ page }) => {
  await openLine(page);
  const button = page.getByTestId('cm-pal-existS');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'n4-pridavani');
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test(`${N('5')}: Vkládat dál vloží levým klikem víc skříní s policemi, míry se pamatují`, async ({
  page,
}) => {
  await openFlag(page);
  await openNew(page);
  await tap(page, 'cm-new-d_prazdny', 'cm-new-shelves-plus', 'cm-new-doors-2');
  await page.getByTestId('cm-new-width').fill('700');
  await page.getByTestId('cm-new-width').press('Enter');
  await page.getByText('Vkládat dál (editor se neotevře)').click();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('cm-new-again')).toBeChecked();
  await shot(page, 'n5-korpus');
  const was = (await state(page)).count;
  await page.evaluate(() => window.__bim!.setView(0.05, 500, 500));
  await clickAt(page, 0, -3000);
  await clickAt(page, 2000, -3000);
  await expect.poll(async () => (await state(page)).count).toBe(was + 2);
  await page.keyboard.press('Escape');
  await tap(page, 'cm-new-d_prazdny');
  await expect(page.getByTestId('cm-new-width')).toHaveValue('700');
  await expect(page.getByTestId('cm-new-shelves')).toHaveText('1');
});
