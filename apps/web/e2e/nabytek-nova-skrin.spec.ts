// Nabídka Nábytek a nová skříň v editoru (připomínky uživatele 2026-12-11 – 1–3): v prázdném projektu bez
// stěn Nábytek › Vytvořit novou skříň otevře editor s úvodním formulářem; knihovna po kategoriích
// s hledáním; smazaná dvířka se po rozdělení nevrátí, Obnovit smazané dílce je vrátí.
import { expect, test, type Page } from './base.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'připomínka uživatele (skříně 2026-12-11)';

const cabinets = (page: Page) =>
  page.evaluate(
    () =>
      Object.values(window.__bim!.model().cabinets ?? {}) as unknown as {
        boards: { role: string; thickness: number }[];
      }[],
  );

async function emptyProject(page: Page) {
  await openFlag(page);
  await page.getByTestId('project-menu').click();
  await page.getByTestId('project-new').click();
  await page.getByTestId('new-project-create').click();
  await expect.poll(() => page.evaluate(() => Object.keys(window.__bim!.model().elements).length)).toBe(0);
}

/** Nábytek › Vytvořit novou skříň › (pole formuláře) › Vytvořit. */
async function newCabinet(page: Page, fill: Record<string, string> = {}) {
  await page.getByTestId('furniture-menu').click();
  await page.getByTestId('furniture-new-cabinet').click();
  const intro = page.getByTestId('cab-intro');
  await expect(intro).toBeVisible();
  for (const [k, v] of Object.entries(fill)) {
    await intro.getByTestId(k).fill(v);
    await intro.getByTestId(k).press('Enter');
  }
  return intro;
}

test(`${P} 1–3: Nábytek › Vytvořit novou skříň – editor s úvodním formulářem, živá změna, jeden krok Zpět`, async ({
  page,
}) => {
  await emptyProject(page);
  await expect(page.getByTestId('furniture-menu')).toHaveText('Nábytek');
  const intro = await newCabinet(page, { 'new-cab-width': '1200', 'new-cab-thickness': '25' });
  await intro.getByTestId('new-cab-back').uncheck();
  await expect.poll(async () => (await cabinets(page))[0]!.boards.some((b) => b.role === 'back')).toBe(false);
  await intro.getByTestId('cab-intro-create').click();
  await expect(intro).toHaveCount(0);
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
  const [c] = await cabinets(page);
  expect(c!.boards.filter((b) => b.role === 'carcass').every((b) => b.thickness === 25)).toBe(true);
  expect(c!.boards.some((b) => b.role === 'door')).toBe(false);
  // Založení i úpravy formuláře = jeden krok Zpět.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await cabinets(page)).length).toBe(0);
});

test(`${P} 3: Zrušit v úvodním formuláři skříň zahodí`, async ({ page }) => {
  await emptyProject(page);
  const intro = await newCabinet(page);
  await intro.getByTestId('cab-intro-cancel').click();
  await expect.poll(async () => (await cabinets(page)).length).toBe(0);
});

test(`${P} 3: smazaná dvířka se po rozdělení nevrátí; Obnovit smazané dílce je vrátí`, async ({ page }) => {
  await emptyProject(page);
  await (await newCabinet(page)).getByTestId('cab-intro-create').click();
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().cabinets ?? {})[0]!);
  const doors = async () => (await cabinets(page))[0]!.boards.filter((b) => b.role === 'door').length;
  await page.evaluate((cabinetId) => {
    const h = window.__bim!;
    h.run('cabinet.setSpace', { cabinetId, path: [], front: 'door' });
    const c = h.model().cabinets![cabinetId]!;
    h.run('cabinet.deleteBoards', {
      cabinetId,
      boardIds: c.boards.filter((b) => b.role === 'door').map((b) => b.id),
    });
    h.run('cabinet.splitSpace', { cabinetId, path: [], dir: 'cols' });
  }, id);
  expect(await doors()).toBe(0);
  await page.getByTestId('tb-boards-restore').click();
  expect(await doors()).toBe(2);
});

test(`${P} 2: Uložit do knihovny s kategorií – v nabídce Nábytek v kategorii, hledání, vložení; šablona`, async ({
  page,
}) => {
  await emptyProject(page);
  await (await newCabinet(page, { 'new-cab-width': '1100' })).getByTestId('cab-intro-create').click();
  await page.getByTestId('cab-editor-save-type').click();
  await page.getByTestId('cab-save-type-name').fill('Botník 110');
  await page.getByTestId('cab-save-type-category').selectOption('chest');
  await page.getByTestId('cab-save-type-ok').click();
  await page.getByTestId('furniture-menu').click();
  await expect(page.getByTestId('furniture-cat-chest')).toContainText('Botník 110');
  await page.getByTestId('furniture-search').fill('botnik');
  const items = page.getByTestId('furniture-item');
  await expect(items).toHaveCount(1);
  await items.click();
  await expect(page.getByTestId('furniture-menu-list')).toHaveCount(0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  // Šablona z nabídky = nová skříň ze šablony (komoda se zásuvkami).
  await page.getByTestId('furniture-menu').click();
  await page.locator('[data-testid="furniture-item"][data-key="chest"]').click();
  await expect.poll(async () => (await cabinets(page)).length).toBe(3);
  const last = (await cabinets(page))[2]!;
  expect(last.boards.some((b) => b.role === 'drawerFront')).toBe(true);
});

test(`${P} 4: řetězová kóta – tah kótovací čáry daleko mimo skříň, jeden krok Zpět`, async ({ page }) => {
  await emptyProject(page);
  await (await newCabinet(page)).getByTestId('cab-intro-create').click();
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().cabinets ?? {})[0]!);
  const points = [
    { x: 0, y: 0 },
    { x: 300, y: 0 },
    { x: 800, y: 0 },
  ];
  await page.evaluate(
    ([cabinetId, pts]) =>
      window.__bim!.run('cabinet.addDim', { cabinetId, view: 'front', points: pts, offset: -200 }),
    [id, points] as const,
  );
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const offset = () =>
    page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]?.dims?.[0]?.offset, id);
  type L = [number, number, number];
  const labels = () => main.getAttribute('data-dims').then((t) => JSON.parse(t!) as L[]);
  await expect
    .poll(async () => (await labels()).map((l) => l[2]))
    .toEqual(expect.arrayContaining([300, 500]));
  const [x, y] = (await labels()).find((l) => l[2] === 500)!;
  // Na kótovací čáru vedle čísla (číslo leží nad čarou) a táhnout dolů.
  const from = { x: box.x + x + 40, y: box.y + y + 9 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 60, { steps: 4 });
  await page.mouse.up();
  await expect.poll(offset).toBeLessThan(-400);
  await page.keyboard.press('Control+z');
  await expect.poll(offset).toBe(-200);
});
