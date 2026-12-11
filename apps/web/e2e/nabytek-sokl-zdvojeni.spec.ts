// Připomínky uživatele k editoru skříně – sokl předsazený (6) a zdvojená deska (7): přepínač soklu ve
// vlastnostech korpusu, dělení dvojitou deskou, Zdvojit vybranou příčku a mezera mezi deskami.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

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

test('připomínka uživatele (sokl 6): přepínač Předsazený – sokl přes celou šířku v líci dvířek, Zapuštěný zpět', async ({
  page,
}) => {
  const { boards } = await editor(page);
  const sokl = async () => (await boards()).find((b) => b.role === 'plinth')!;
  expect((await sokl()).length).toBe(964);
  await page.getByTestId('cabinet-plinth-style').getByText('Předsazený').click();
  await expect
    .poll(async () => [(await sokl()).x, (await sokl()).length, (await sokl()).y])
    .toEqual([0, 1000, 0]);
  await page.getByTestId('cabinet-plinth-style').getByText('Sokl zapuštěný').click();
  await expect.poll(async () => (await sokl()).length).toBe(964);
});

test('připomínka uživatele (zdvojená deska 7): dělení dvojitou deskou dá dvě příčky; Zdvojit na vybrané vrátí jednu; mezera 10 mm', async ({
  page,
}) => {
  const { id, boards } = await editor(page, 0);
  const bars = async () =>
    (await boards()).filter((b) => b.gen?.startsWith('bar:')).sort((a, b) => a.x - b.x);
  await page.getByTestId('tb-double-split').click();
  await page.getByTestId('tb-split-cols').click();
  await expect.poll(async () => (await bars()).length).toBe(2);
  const [a, b] = (await bars()) as [B, B];
  expect(b.x - (a.x + a.thickness)).toBe(0);
  // Klik na desky uprostřed čela (mezi čísly kót sloupců) je vybere; Zdvojit = zpět jedna deska.
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const dims = JSON.parse((await main.getAttribute('data-dims'))!) as [number, number, number][];
  const top = dims.filter((d) => d[2] < 600).sort((p, q) => p[0] - q[0]);
  await page.mouse.click(box.x + (top[0]![0] + top[1]![0]) / 2, box.y + box.height / 2);
  await expect(page.getByTestId('board-double-gap')).toBeVisible();
  await page.getByTestId('tb-double').click();
  await expect.poll(async () => (await bars()).length).toBe(1);
  await page.getByTestId('tb-double').click();
  await expect.poll(async () => (await bars()).length).toBe(2);
  await run(page, 'cabinet.doubleBar', { cabinetId: id, path: [], double: true, gap: 10 });
  await expect
    .poll(async () => {
      const [p, q] = (await bars()) as [B, B];
      return q.x - (p.x + p.thickness);
    })
    .toBe(10);
  await page.getByTestId('tb-double-split').click();
  await expect(page.getByTestId('tb-double-split')).toHaveAttribute('aria-pressed', 'false');
});
