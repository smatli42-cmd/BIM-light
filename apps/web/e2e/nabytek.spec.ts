// Prohlížečové testy nábytku N1a (navrh-nabytek-na-miru 4, N1; pokyn uživatele 2026-12-10): prázdný korpus
// z přehledu Nový kus nábytku, výběr klikem, info box skříně a dílce, Zpět; scéna nabytek.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, px, run } from './helpers.ts';
import { openFlag, openNew, tool } from './nabytek-helpers.ts';

interface CabinetRow {
  id: string;
  mark: string;
  position: { x: number; y: number };
  size: { width: number; height: number; depth: number };
  boards: { id: string; role: string; name: string; x: number; y: number; length: number; width: number }[];
}

const cabinets = (page: Page) =>
  page.evaluate(() => window.__bim!.query('cabinet.list', {})) as Promise<CabinetRow[]>;

test('navrh-nabytek-na-miru 4 / N1: Prázdný korpus z přehledu – klik vloží korpus, výběr klikem, označení, Ctrl+Z', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await openNew(page);
  await tool(page, 'cm-new-d_prazdny');
  await clickAt(page, 0, 0);
  await expect.poll(async () => (await cabinets(page)).length).toBe(1);
  const [c] = await cabinets(page);
  expect(c?.size).toEqual({ width: 800, height: 2000, depth: 600 });
  // Připomínka uživatele 2026-12-11 / 3: výchozí prázdný korpus – dvířka, police a zásuvky přidá editor.
  expect(c?.boards.filter((b) => b.role === 'door')).toHaveLength(0);
  // Vložený kus otevře svůj editor; vlastnosti v projektu ukáže klik v půdorysu.
  await expect(page.getByTestId('cabinet-menu')).toBeVisible();
  await page.getByRole('tab', { name: '1.NP' }).click();
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  await clickAt(page, c!.position.x + 400, c!.position.y + 300);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().kinds['cabinetIds']))
    .toEqual([c?.id]);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await page.getByTestId('cabinet-mark').fill('A7');
  await page.getByTestId('cabinet-mark').press('Enter');
  await expect.poll(async () => (await cabinets(page))[0]?.mark).toBe('A7');
  await page.getByTestId(`cabinet-board-${c!.boards[0]!.id}`).click();
  await expect(page.getByTestId('cabinet-board')).toBeVisible();
  // Klávesy výkresu platí, když fokus není v poli info boxu.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  // I1c (STAV-interier, Rozhodl Code 1): nová skříň dostane automatické označení A01, Zpět vrátí to.
  await expect.poll(async () => (await cabinets(page))[0]?.mark).toBe('A01');
});

test('navrh-nabytek-na-miru 4 / N1: scéna nabytek – skříň 820 × 1500 × 280 u štítu a skříň pod šikminou', async ({
  page,
}) => {
  await openFlag(page, '&ukazka=nabytek');
  await expect.poll(async () => (await cabinets(page)).length).toBe(2);
  const a14 = (await cabinets(page)).find((c) => c.mark === 'A14');
  expect(a14?.size).toEqual({ width: 820, height: 1500, depth: 280 });
});

test('navrh-nabytek-na-miru 4 / N1b: dílec – zvýraznění, tažení hrany úchopem, přidání, smazání, seznam dílců', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
    shelves: 1,
  });
  let [c] = await cabinets(page);
  // Bez stěny je bod příkazu levý přední roh skříně.
  await clickAt(page, 400, 300);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await expect(page.getByTestId('cabinet-parts')).toContainText('korpus');
  // Police (vodorovná): úchop pravé hrany (lokální x = x + délka, natočení 0) táhnout o 100 mm doleva.
  const shelf = c!.boards.find((b) => b.name === 'police 1')!;
  await page.getByTestId(`cabinet-board-${shelf.id}`).click();
  const g = { x: c!.position.x + shelf.x + shelf.length, y: c!.position.y + shelf.y + shelf.width / 2 };
  await dragPx(page, await px(page, g.x, g.y), await px(page, g.x - 100, g.y));
  // Bod se přichytává (krok 10 mm), délka se změní o ~100 mm; levá hrana stojí.
  await expect
    .poll(async () => {
      const b = (await cabinets(page))[0]!.boards.find((x) => x.id === shelf.id)!;
      return b.x === shelf.x && Math.abs(b.length - (shelf.length - 100)) <= 10;
    })
    .toBe(true);
  await page.getByTestId('cabinet-board-add').click();
  await expect.poll(async () => (await cabinets(page))[0]!.boards.length).toBe(c!.boards.length + 1);
  [c] = await cabinets(page);
  await page.getByTestId('cabinet-board-delete').click();
  await expect.poll(async () => (await cabinets(page))[0]!.boards.length).toBe(c!.boards.length - 1);
});

test('nábytek – šikmina (připomínka 2026-12-11): zámek ruční šikminy, zaklopení v seznamu dílců, odemknutí', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 800,
    height: 2000,
    depth: 600,
  });
  await clickAt(page, 400, 300);
  await expect(page.getByTestId('cabinet-sel')).toBeVisible();
  await expect(page.getByTestId('cabinet-slope-angle')).toHaveCount(0);
  await page.getByTestId('cabinet-slope-lock').check();
  await expect(page.getByTestId('cabinet-slope-angle')).toBeVisible();
  await page.getByTestId('cabinet-slope-height').fill('1200');
  await page.getByTestId('cabinet-slope-height').press('Enter');
  await expect(page.getByTestId('cabinet-parts')).toContainText('zaklopení');
  await page.getByTestId('cabinet-slope-lock').uncheck();
  await expect(page.getByTestId('cabinet-parts')).not.toContainText('zaklopení');
  // Zpět jde z výkresu, ne ze zaškrtávátka (fokus v poli klávesy výkresu nebere).
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('cabinet-parts')).toContainText('zaklopení');
});
