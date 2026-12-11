// Nová skříň od nuly a trvalé mazání dílců (připomínky uživatele 2026-12-11 – 1, 3): tlačítko „Nová skříň“
// v prázdném projektu bez stěn, dialog se základními parametry, rovnou otevřený editor; smazaná dvířka
// se po rozdělení nevrátí, Obnovit smazané dílce je vrátí.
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

test(`${P} 1: Nová skříň v prázdném projektu – dialog, prázdný korpus, otevřený editor`, async ({ page }) => {
  await emptyProject(page);
  await page.getByTestId('new-cabinet').click();
  const dlg = page.getByTestId('new-cabinet-dialog');
  await dlg.getByTestId('new-cab-width').fill('1200');
  await dlg.getByTestId('new-cab-thickness').fill('25');
  await dlg.getByTestId('new-cab-back').uncheck();
  await dlg.getByTestId('new-cab-create').click();
  await expect(dlg).toHaveCount(0);
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
  const [c] = await cabinets(page);
  expect(c!.boards.some((b) => b.role === 'back')).toBe(false);
  expect(c!.boards.filter((b) => b.role === 'carcass').every((b) => b.thickness === 25)).toBe(true);
  expect(c!.boards.some((b) => b.role === 'door')).toBe(false);
});

test(`${P} 3: smazaná dvířka se po rozdělení nevrátí; Obnovit smazané dílce je vrátí`, async ({ page }) => {
  await emptyProject(page);
  await page.getByTestId('new-cabinet').click();
  await page.getByTestId('new-cab-create').click();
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

test(`${P} 2: Uložit do knihovny skříní a vložit z knihovny v dialogu Nová skříň`, async ({ page }) => {
  await emptyProject(page);
  await page.getByTestId('new-cabinet').click();
  await page.getByTestId('new-cab-width').fill('1100');
  await page.getByTestId('new-cab-create').click();
  await page.getByTestId('cab-editor-save-type').click();
  await page.getByTestId('cab-save-type-name').fill('Botník 110');
  await page.getByTestId('cab-save-type-ok').click();
  await page.getByTestId('new-cabinet').click();
  const item = page.getByTestId('cabinet-type');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Botník 110');
  await expect(item).toContainText('1100');
  await item.getByTestId('cabinet-type-place').click();
  await expect(page.getByTestId('new-cabinet-dialog')).toHaveCount(0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  await expect(page.getByTestId('cab-editor-props')).toBeVisible();
});

test(`${P} 4: řetězová kóta – tah kótovací čáry daleko mimo skříň, jeden krok Zpět`, async ({ page }) => {
  await emptyProject(page);
  await page.getByTestId('new-cabinet').click();
  await page.getByTestId('new-cab-create').click();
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
