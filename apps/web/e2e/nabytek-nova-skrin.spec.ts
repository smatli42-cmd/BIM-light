// Nabídka Nábytek a nová skříň v editoru (připomínky uživatele 2026-12-11 – 1–3): v prázdném projektu bez
// stěn přehled Nový kus nábytku vloží prázdný korpus s mírami předem a otevře editor; uložené kusy
// s hledáním; smazaná dvířka se po rozdělení nevrátí, Obnovit smazané dílce je vrátí.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { more, openFlag, openNew } from './nabytek-helpers.ts';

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

/** Paleta Nábytek › Prázdný korpus › (míry předem) › klik do půdorysu; otevře se editor. */
async function newCabinet(page: Page, fill: Record<string, string> = {}, back = true) {
  await openNew(page);
  await page.getByTestId('cm-new-d_prazdny').click();
  for (const [k, v] of Object.entries(fill)) {
    await page.getByTestId(k).fill(v);
    await page.getByTestId(k).press('Enter');
  }
  if (!back) await page.getByTestId('cm-new-back').click();
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await clickAt(page, 0, 0);
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
}

test(`${P} 1–3: Nábytek › Prázdný korpus – míry předem, klik do půdorysu otevře editor, jeden krok Zpět`, async ({
  page,
}) => {
  await emptyProject(page);
  await newCabinet(page, { 'cm-new-width': '1200', 'cm-new-thickness': '25' }, false);
  const [c] = await cabinets(page);
  expect(c!.boards.some((b) => b.role === 'back')).toBe(false);
  expect(c!.boards.filter((b) => b.role === 'carcass').every((b) => b.thickness === 25)).toBe(true);
  expect(c!.boards.some((b) => b.role === 'door')).toBe(false);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await cabinets(page)).length).toBe(0);
});

test(`${P} 3: Esc před kliknutím do půdorysu skříň nezaloží`, async ({ page }) => {
  await emptyProject(page);
  await openNew(page);
  await page.getByTestId('cm-new-d_prazdny').click();
  await expect(page.getByTestId('cm-new-width')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cm-new-width')).toHaveCount(0);
  await clickAt(page, 0, 0);
  expect(await cabinets(page)).toHaveLength(0);
});

test(`${P} 3: smazaná dvířka se po rozdělení nevrátí; Obnovit smazané dílce je vrátí`, async ({ page }) => {
  await emptyProject(page);
  await newCabinet(page);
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
  await more(page, 'cab-editor-restore');
  await expect.poll(doors).toBe(2);
});

test(`${P} 2: Uložit do knihovny s kategorií – v Moje atypy, hledání, vložení; šablona`, async ({ page }) => {
  await emptyProject(page);
  await newCabinet(page, { 'cm-new-width': '1100' });
  await more(page, 'cab-editor-more-save');
  await page.getByTestId('cab-save-type-name').fill('Botník 110');
  await page.getByTestId('cab-save-type-category').selectOption('chest');
  await page.getByTestId('cab-save-type-ok').click();
  await openNew(page);
  await page.getByTestId('cm-new-tab-sestavy').click();
  await page.getByTestId('cm-new-d_atyp').click();
  await expect(page.getByTestId('cm-page')).toContainText('Botník 110');
  await page.getByTestId('cm-back').click();
  await page.getByTestId('cm-new-search').fill('botnik');
  const items = page.getByTestId('cm-page').getByRole('button');
  await expect(items).toHaveCount(1);
  await items.click();
  await clickAt(page, 2000, 0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  // Šablona z nabídky = nová skříň ze šablony (komoda se zásuvkami).
  await openNew(page);
  await page.getByTestId('cm-new-tab-skrine').click();
  await page.getByTestId('cm-new-d_komoda').click();
  await clickAt(page, 4000, 0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(3);
  const last = (await cabinets(page))[2]!;
  expect(last.boards.some((b) => b.role === 'drawerFront')).toBe(true);
});

test(`${P} 4: řetězová kóta – tah kótovací čáry daleko mimo skříň, jeden krok Zpět`, async ({ page }) => {
  await emptyProject(page);
  await newCabinet(page);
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
  await page.mouse.move(from.x, from.y + 120, { steps: 4 });
  await page.mouse.up();
  await expect.poll(offset).toBeLessThan(-400);
  await page.keyboard.press('Control+z');
  await expect.poll(offset).toBe(-200);
});
