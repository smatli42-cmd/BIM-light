// Prohlížečový test rychlého skládání skříně (pokyn uživatele 2026-12-27): klik na ikonu přidá jednu věc doprostřed,
// další klik další a řada je vždy souměrná; Ctrl, Shift a malé − ubírá. Skutečná myš.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup, frontPoint, openFlag } from './nabytek-helpers.ts';

const T = 'pokyn uživatele 2026-12-27 / rychlé skládání';

/** Prázdná skříň 2 000 × 2 200 otevřená v editoru, skupina Vnitřek. */
async function openEditor(page: Page) {
  await openFlag(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.evaluate(() => window.__bim!.setView(0.1, 200, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const size = { width: 2000, height: 2200, depth: 600, shelves: 0, doors: 0 };
  const [id] = (await run(page, 'cabinet.create', { storeyId, point: { x: 0, y: 0 }, ...size })) as string[];
  await clickAt(page, 1000, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await addGroup(page, 'vnitrek');
  type Sp = { spaces: { width: number; height: number }[] };
  const spaces = async () =>
    ((await page.evaluate((cid) => window.__bim!.query('cabinet.spaces', { cabinetId: cid }), id)) as Sp)
      .spaces;
  const same = async (key: 'width' | 'height') => {
    const all = (await spaces()).map((s) => s[key]);
    // Počet dílů a největší rozdíl mezi nimi (dotaz zaokrouhluje na mm).
    return [all.length, Math.max(...all) - Math.min(...all) <= 1];
  };
  /** Světlé mezery mezi nastavitelnými policemi. */
  const shelves = () =>
    page.evaluate((cid) => {
      const c = window.__bim!.model().cabinets[cid as string]!;
      const z = c.boards.filter((b) => b.role === 'shelfAdjustable').map((b) => b.z);
      z.sort((a, b) => a - b);
      const gaps = z.slice(1).map((v, i) => v - z[i]!);
      return [z.length, gaps.length ? Math.max(...gaps) - Math.min(...gaps) <= 1 : true];
    }, id);
  return { same, shelves };
}

/** Klik myší do středu prvku (skutečný pohyb a stisk). */
async function click(page: Page, testid: string, key?: 'Control' | 'Shift') {
  const box = (await page.getByTestId(testid).boundingBox())!;
  if (key) await page.keyboard.down(key);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}

test(`${T} 1, 2, 4: tři kliky na Příčku = čtyři stejné přihrádky; Ctrl, Shift a − ubírají, na nule nic; každý klik jeden krok Zpět`, async ({
  page,
}) => {
  const { same } = await openEditor(page);
  for (const n of [2, 3, 4]) {
    await click(page, 'cm-fn-pricka');
    await expect.poll(() => same('width')).toEqual([n, true]);
  }
  await click(page, 'cm-fn-pricka', 'Control');
  await expect.poll(() => same('width')).toEqual([3, true]);
  await page.keyboard.press('Control+z');
  await expect.poll(() => same('width')).toEqual([4, true]);
  await click(page, 'cm-fn-pricka', 'Shift');
  await expect.poll(() => same('width')).toEqual([3, true]);
  await click(page, 'cm-less-pricka');
  await expect.poll(() => same('width')).toEqual([2, true]);
  await click(page, 'cm-fn-pricka', 'Control');
  await expect.poll(() => same('width')).toEqual([1, true]);
  await click(page, 'cm-fn-pricka', 'Control');
  await expect(page.getByTestId('toast').last()).toContainText('ubrat');
  expect(await same('width')).toEqual([1, true]);
});

test(`${T} 1: úzká paleta vkládá stejně jako obrázek a neposouvá se`, async ({ page }) => {
  const { same } = await openEditor(page);
  await click(page, 'cm-pal-pricka');
  await click(page, 'cm-pal-pricka');
  await expect.poll(() => same('width')).toEqual([3, true]);
  const palette = page.getByTestId('cab-palette');
  expect(await palette.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
  await click(page, 'cm-pal-pricka', 'Control');
  await expect.poll(() => same('width')).toEqual([2, true]);
  await click(page, 'cm-pal-less-pricka');
  await expect.poll(() => same('width')).toEqual([1, true]);
});

test(`${T} 3: pevné a nastavitelné police rovnoměrně; ve vybrané přihrádce jen v ní`, async ({ page }) => {
  const { same, shelves } = await openEditor(page);
  await click(page, 'cm-fn-policeP');
  await click(page, 'cm-fn-policeP');
  await expect.poll(() => same('height')).toEqual([3, true]);
  await click(page, 'cm-fn-policeP', 'Control');
  await click(page, 'cm-fn-policeP', 'Control');
  await expect.poll(() => same('height')).toEqual([1, true]);

  await click(page, 'cm-fn-pricka');
  const p = await frontPoint(page, 500, 1000);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('cab-editor-pic')).toHaveAttribute('data-picked', '[[0]]');
  for (const n of [1, 2, 3]) {
    await click(page, 'cm-fn-policeN');
    await expect.poll(shelves).toEqual([n, true]);
  }
  await click(page, 'cm-fn-policeN', 'Shift');
  await expect.poll(shelves).toEqual([2, true]);
  expect(await same('width')).toEqual([2, true]);
});

test('průchod nábytkem 4: hláška o průhybu police ani karta nástroje neposune dlaždice pod myší', async ({
  page,
}) => {
  await openEditor(page);
  const y = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  const was = await y('cm-fn-policeP');
  await click(page, 'cm-fn-policeP');
  const warn = page.getByTestId('span-warnings');
  await expect(warn).toBeVisible();
  expect(await y('cm-fn-policeP')).toBe(was);
  expect((await warn.boundingBox())!.y).toBeGreaterThan(was);
  await page.getByTestId('cm-place-pricka').click();
  await expect(page.getByTestId('cm-tool')).toBeVisible();
  expect(await y('cm-fn-policeP')).toBe(was);
});
