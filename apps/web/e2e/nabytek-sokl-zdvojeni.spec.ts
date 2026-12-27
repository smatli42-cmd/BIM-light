// Připomínky uživatele k editoru skříně – sokl předsazený (6) a zdvojená deska (7): přepínač soklu ve
// vlastnostech korpusu, Zdvojit vybranou příčku (dělení dvojitou deskou z lišty zrušeno – po jedné) a mezera.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { addFn, frontPoint, openFlag, placeFn, tool } from './nabytek-helpers.ts';

type B = {
  id: string;
  role: string;
  name: string;
  gen?: string;
  x: number;
  y: number;
  length: number;
  thickness: number;
};

async function editor(page: Page, doors = 2) {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors },
  })) as string[];
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const boards = () =>
    page.evaluate(
      (cid) => (window.__bim!.query('cabinet.list', { cabinetId: cid }) as { boards: B[] }[])[0]!.boards,
      id,
    );
  return { id: id as string, boards };
}

test('připomínka uživatele (sokl 6): Lícující sokl přes celou šířku v líci dvířek, Ustoupený zpět', async ({
  page,
}) => {
  const { boards } = await editor(page);
  const sokl = async () => (await boards()).find((b) => b.role === 'plinth')!;
  expect((await sokl()).length).toBe(964);
  await addFn(page, 'sokl', 'soklP');
  await expect
    .poll(async () => [(await sokl()).x, (await sokl()).length, (await sokl()).y])
    .toEqual([0, 1000, 0]);
  await tool(page, 'cm-fn-soklZ');
  await expect.poll(async () => (await sokl()).length).toBe(964);
});

test('STAV-nabytek 83 (připomínka uživatele 2026-12-12): klik na sokl v editoru → Předsazený; líc v líci naložených dvířek, u vložených v líci boků', async ({
  page,
}) => {
  const { id, boards } = await editor(page);
  const plinth = await frontPoint(page, 400, 40);
  await page.mouse.click(plinth.x, plinth.y);
  await tool(page, 'cm-tab-nastavit');
  await tool(page, 'cm-board-role');
  await page.getByTestId('cabinet-board-plinth-style').getByText('Předsazený').click();
  const of = async (role: string, gen?: string) =>
    (await boards()).filter((b) => b.role === role && (!gen || b.gen === gen));
  await expect.poll(async () => (await of('plinth'))[0]?.length).toBe(1000);
  const doorY = Math.min(...(await of('door')).map((d) => d.y));
  expect((await of('plinth'))[0]!.y).toBe(doorY);
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'doors', overlay: 'inset' });
  const sideY = (await of('carcass', 'side-l'))[0]!.y;
  await expect.poll(async () => (await of('plinth'))[0]!.y).toBe(sideY);
});

test('připomínka uživatele (zdvojená deska 7, po jedné 2026-12-12): Rozdělit dá jednu příčku; Zdvojit na vybrané dá dvě a další klik vrátí jednu; mezera 10 mm', async ({
  page,
}) => {
  const { id, boards } = await editor(page, 0);
  const bars = async () =>
    (await boards()).filter((b) => b.gen?.startsWith('bar:')).sort((a, b) => a.x - b.x);
  await placeFn(page, 'vnitrek', 'pricka');
  const at = await frontPoint(page, 500, 1000);
  await page.mouse.move(at.x, at.y, { steps: 3 });
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await bars()).length).toBe(1);
  const [one] = (await bars()) as [B];
  // Vložená příčka je vybraná; Zdvojená příčka = dvě desky těsně vedle sebe, další klik vrátí jednu.
  expect(one.thickness).toBeGreaterThan(0);
  await tool(page, 'cm-tab-pridat');
  await tool(page, 'cm-fn-zdvojit');
  await expect.poll(async () => (await bars()).length).toBe(2);
  const [a, b] = (await bars()) as [B, B];
  expect(b.x - (a.x + a.thickness)).toBe(0);
  await tool(page, 'cm-tab-nastavit');
  await expect(page.getByTestId('board-double-gap')).toBeVisible();
  await tool(page, 'cm-tab-pridat');
  await tool(page, 'cm-fn-zdvojit');
  await expect.poll(async () => (await bars()).length).toBe(1);
  await tool(page, 'cm-fn-zdvojit');
  await expect.poll(async () => (await bars()).length).toBe(2);
  await run(page, 'cabinet.doubleBar', { cabinetId: id, path: [], double: true, gap: 10 });
  await expect
    .poll(async () => {
      const [p, q] = (await bars()) as [B, B];
      return q.x - (p.x + p.thickness);
    })
    .toBe(10);
});
