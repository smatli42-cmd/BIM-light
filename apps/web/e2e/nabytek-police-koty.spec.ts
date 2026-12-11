// Připomínky uživatele k editoru skříně – police a automatické kóty: Police klik přidá / Shift + klik ubere,
// pevná police zvlášť, tah nastavitelné police po 32 mm bez kót, úpravy automatických kót (výběr, Delete,
// Obnovit, přepsání čísla = změna rozměru dílu).
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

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
  await expect.poll(async () => (await auto()).length).toBeGreaterThan(0);
  return { id: id as string, main, auto, boards };
}

test('připomínka uživatele (police 1, 2): Police klik přidá, Shift + klik ubere; Pevná police přidá konstrukční polici a Shift + klik ji ubere', async ({
  page,
}) => {
  const { boards } = await editor(page, { shelves: 1 });
  const count = async (role: string) => (await boards()).filter((b) => b.role === role).length;
  await expect(page.getByTestId('tb-shelves')).toHaveAttribute('aria-label', /Shift \+ klik ubere/);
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
  const { main, auto, boards } = await editor(page, { shelves: 1 });
  const box = (await main.boundingBox())!;
  // Svislý řetěz světlostí: sokl, světlost pod policí, světlost nad ní – z nich poloha police na plátně.
  const v = (await auto()).filter((d) => d[3].startsWith('čelo:dílce-v/')).sort((a, b) => b[1] - a[1]);
  const [, below, above] = v as [Auto, Auto, Auto];
  const k = (below[1] - above[1]) / (below[2] / 2 + 18 + above[2] / 2);
  const y = below[1] - (below[2] / 2 + 9) * k;
  const x = (await auto()).find((d) => d[3].startsWith('čelo:dílce-š/'))![0];
  const z0 = (await boards()).find((b) => b.role === 'shelfAdjustable')!.z;
  await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.down();
  for (let dy = 0; dy <= 60; dy += 6) await page.mouse.move(box.x + x, box.y + y - dy);
  await expect(main).toHaveAttribute('data-auto', '[]');
  await expect(main).toHaveAttribute('data-dims', '[]');
  await page.mouse.up();
  await expect.poll(async () => (await auto()).length).toBeGreaterThan(0);
  const z = (await boards()).find((b) => b.role === 'shelfAdjustable')!.z;
  expect(z).toBeGreaterThan(z0);
  // Od dna přihrádky (sokl 80 + dno 18) po 32 mm.
  expect((z - 98) % 32).toBe(0);
});

test('připomínka uživatele (kóty 5): automatická kóta – výběr, Ctrl + klik další, Delete smaže obě, Obnovit je vrátí; přepsání světlosti změní přihrádku', async ({
  page,
}) => {
  const { id, main, auto } = await editor(page, { shelves: 0 });
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  const box = (await main.boundingBox())!;
  const at = (d: Auto) => ({ x: box.x + d[0], y: box.y + d[1] });
  const lights = async () =>
    (await auto()).filter((d) => d[3].startsWith('čelo:dílce-š/')).sort((a, b) => a[0] - b[0]);
  await expect.poll(async () => (await lights()).length).toBe(2);
  const [l, r] = (await lights()) as [Auto, Auto];
  await page.mouse.click(at(l).x, at(l).y);
  await page.keyboard.down('Control');
  await page.mouse.click(at(r).x, at(r).y);
  await page.keyboard.up('Control');
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await lights()).length).toBe(0);
  await page.getByTestId('tb-dims-reset').click();
  await expect.poll(async () => (await lights()).length).toBe(2);
  // Klik vybere, druhý klik na vybranou otevře políčko čísla; 400 = světlost levého sloupce.
  const [l2] = (await lights()) as [Auto];
  await page.mouse.click(at(l2).x, at(l2).y);
  await page.mouse.click(at(l2).x, at(l2).y);
  await page.getByTestId('cab-dim-input').fill('400');
  await page.getByTestId('cab-dim-input').press('Enter');
  await expect.poll(async () => (await lights())[0]![2]).toBe(400);
});
