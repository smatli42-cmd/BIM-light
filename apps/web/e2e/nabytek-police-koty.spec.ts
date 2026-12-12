// Připomínky uživatele k editoru skříně – police a automatické kóty: Police klik přidá / Shift + klik ubere,
// pevná police zvlášť, tah nastavitelné police po 32 mm bez kót, úpravy automatických kót (jen hlavní –
// hloubka v řezu: výběr, Delete, Obnovit, přepsání čísla = změna rozměru), záložky velkého okna.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

type Auto = [number, number, number, string];

async function editor(page: Page, params: Record<string, unknown>) {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors: 0 },
    ...params,
  })) as string[];
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  const auto = async () => JSON.parse((await main.getAttribute('data-auto')) ?? '[]') as Auto[];
  const boards = () =>
    page.evaluate(
      (cid) =>
        (
          window.__bim!.query('cabinet.list', { cabinetId: cid }) as {
            boards: { role: string; z: number }[];
          }[]
        )[0]!.boards,
      id,
    );
  // Čelo má jen hlavní kóty – šířku a výšku (rozhodnutí uživatele 2026-12-11 – 5).
  await expect.poll(async () => JSON.parse((await main.getAttribute('data-dims')) ?? '[]').length).toBe(2);
  return { id: id as string, main, auto, boards };
}

test('připomínka uživatele (nábytek 2026-12-12, po jedné): prázdná skříň – klik na Nastavitelnou polici vloží právě jednu, další klik druhou, Shift + klik jednu ubere', async ({
  page,
}) => {
  const { boards } = await editor(page, {});
  const count = async () => (await boards()).filter((b) => b.role === 'shelfAdjustable').length;
  expect(await count()).toBe(0);
  await page.getByTestId('tb-shelves').click();
  await expect.poll(count).toBe(1);
  await page.getByTestId('tb-shelves').click();
  await expect.poll(count).toBe(2);
  await page.getByTestId('tb-shelves').click({ modifiers: ['Shift'] });
  await expect.poll(count).toBe(1);
  await expect(page.getByTestId('tb-count')).toHaveCount(0);
});

test('připomínka uživatele (police 1, 2): Police klik přidá, Shift + klik ubere; Pevná police přidá konstrukční polici a Shift + klik ji ubere', async ({
  page,
}) => {
  const { boards } = await editor(page, { shelves: 1 });
  const count = async (role: string) => (await boards()).filter((b) => b.role === role).length;
  await expect(page.getByTestId('tb-shelves')).toHaveAttribute('aria-label', /Shift \+ klik jednu ubere/);
  await page.getByTestId('tb-shelves').click();
  await expect.poll(() => count('shelfAdjustable')).toBe(2);
  await page.getByTestId('tb-shelves').click({ modifiers: ['Shift'] });
  await expect.poll(() => count('shelfAdjustable')).toBe(1);
  // Pevná: z nastavitelné police se stane pevná (konstrukční), přihrádka se rozdělí.
  await page.getByTestId('tb-shelf-fixed').click();
  await expect.poll(() => count('shelfFixed')).toBe(1);
  expect(await count('shelfAdjustable')).toBe(0);
  await page.getByTestId('tb-shelf-fixed').click({ modifiers: ['Shift'] });
  await expect.poll(() => count('shelfFixed')).toBe(0);
});

test('připomínka uživatele (police 3): tah nastavitelné police skáče po 32 mm a během tahu nejsou kóty', async ({
  page,
}) => {
  const { main, boards } = await editor(page, { shelves: 1 });
  const z0 = (await boards()).find((b) => b.role === 'shelfAdjustable')!.z;
  const p = await frontPoint(page, 500, z0 + 9);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let dy = 0; dy <= 60; dy += 6) await page.mouse.move(p.x, p.y - dy);
  await expect(main).toHaveAttribute('data-dims', '[]');
  await page.mouse.up();
  await expect.poll(async () => JSON.parse((await main.getAttribute('data-dims')) ?? '[]').length).toBe(2);
  const z = (await boards()).find((b) => b.role === 'shelfAdjustable')!.z;
  expect(z).toBeGreaterThan(z0);
  // Od dna přihrádky (sokl 80 + dno 18) po 32 mm.
  expect((z - 98) % 32).toBe(0);
});

test('připomínka uživatele (kóty 5) / rozhodnutí 2026-12-11 – 5: automatická kóta hloubky v řezu – výběr, Delete, Obnovit; přepsání změní hloubku; záložka Řez dá řez do velkého okna', async ({
  page,
}) => {
  const { id, main, auto } = await editor(page, { shelves: 0 });
  // Připomínka uživatele 2026-12-11 – 6: záložky velkého okna.
  await page.getByTestId('cab-editor-tab-section').click();
  await expect(page.getByTestId('cab-editor-tab-section')).toHaveAttribute('aria-selected', 'true');
  const box = (await main.boundingBox())!;
  const at = (d: Auto) => ({ x: box.x + d[0], y: box.y + d[1] });
  const depth = async () => (await auto()).filter((d) => d[3].startsWith('bok:celková-š/'));
  await expect.poll(async () => (await depth()).length).toBe(1);
  expect((await auto()).length).toBe(1);
  const [d] = (await depth()) as [Auto];
  await page.mouse.click(at(d).x, at(d).y);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await depth()).length).toBe(0);
  await page.getByTestId('tb-dims-reset').click();
  await expect.poll(async () => (await depth()).length).toBe(1);
  // Klik vybere, druhý klik na vybranou otevře políčko čísla; 650 = hloubka skříně.
  const [d2] = (await depth()) as [Auto];
  await page.mouse.click(at(d2).x, at(d2).y);
  await page.mouse.click(at(d2).x, at(d2).y);
  await page.getByTestId('cab-dim-input').fill('650');
  await page.getByTestId('cab-dim-input').press('Enter');
  const corpus = () =>
    page.evaluate((cid) => window.__bim!.model().cabinets[cid as string]?.corpus?.depth, id);
  await expect.poll(corpus).toBe(650);
  // 3D do velkého okna záložkou.
  await page.getByTestId('cab-editor-tab-3d').click();
  await expect(page.getByTestId('cab-editor-tab-3d')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('cab-editor-small-front')).toBeVisible();
});
