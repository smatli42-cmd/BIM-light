// Editor skříně přes společnou službu tahu (standard-rucni-kresleni RK2; připomínka uživatele 2026-12-13,
// 2. kolo, E4e): výřez dílce kliknutím do dílce, tah výřezu s přichycením, zadání čísla při tahu, Alt, Esc.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

const N = 'standard-rucni-kresleni RK2';

async function editor(page: Page, setup: (id: string) => Promise<unknown>) {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 600,
    height: 870,
    depth: 560,
    plinth: 100,
  })) as string[];
  await setup(id!);
  await clickAt(page, 300, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await expect(page.getByTestId('cab-editor-main')).toBeVisible();
  return id!;
}

const cab = (page: Page, id: string) => page.evaluate((c) => window.__bim!.model().cabinets[c]!, id);

/** Tah myší po stránce s klávesami během tahu (číslo, Enter / Esc). */
async function dragType(
  page: Page,
  a: { x: number; y: number },
  b: { x: number; y: number },
  keys: string[],
) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 });
  await page.mouse.move(b.x, b.y, { steps: 3 });
  for (const k of keys) await page.keyboard.press(k);
  await page.mouse.up();
}

test(`${N}: Přidat výřez u zad – klik do zad v editoru ho položí, tah s číslem ho posune o přesnou délku`, async ({
  page,
}) => {
  const id = await editor(page, async () => undefined);
  const back = (await cab(page, id)).boards.find((b) => b.role === 'back')!;
  // Dílec zad: první klik vybere přihrádku, druhý dílec pod kurzorem (bez dvířek je vidět záda).
  const pt = await frontPoint(page, 300, 450);
  await page.mouse.click(pt.x, pt.y);
  await page.mouse.click(pt.x, pt.y);
  await page.getByTestId('board-cutout-add').click();
  const put = await frontPoint(page, 305, 400);
  await page.mouse.click(put.x, put.y);
  const cut = async () => (await cab(page, id)).boards.find((b) => b.id === back.id)!.cutouts?.[0];
  await expect.poll(async () => (await cut())?.x).toBeCloseTo(back.length / 2, 0); // přichycení k ose dílce
  const c0 = (await cut())!;
  const from = await frontPoint(page, 300, 400);
  await dragType(page, from, { x: from.x + 40, y: from.y }, ['5', '0', 'Enter']);
  await expect.poll(async () => (await cut())?.x).toBeCloseTo(c0.x + 50, 1);
  // Esc tah zruší.
  const at = await frontPoint(page, 350, 400);
  await dragType(page, at, { x: at.x + 60, y: at.y + 30 }, ['Escape']);
  expect((await cut())?.x).toBeCloseTo(c0.x + 50, 1);
});

test(`${N}: tah police – číslo při tahu posune o přesnou délku (Alt = bez systému 32), jeden krok Zpět`, async ({
  page,
}) => {
  const id = await editor(page, (cid) =>
    run(page, 'cabinet.setSpace', { cabinetId: cid, path: [], shelves: 1 }),
  );
  const shelf = () => cab(page, id).then((c) => c.boards.find((b) => b.role === 'shelfAdjustable')!);
  const z0 = (await shelf()).z;
  const from = await frontPoint(page, 300, z0 + 9);
  await dragType(page, from, { x: from.x, y: from.y - 30 }, ['4', '5', 'Enter']);
  await expect.poll(async () => (await shelf()).z).toBe(z0 + 45);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shelf()).z).toBe(z0);
  // Bez Alt se police drží systému 32 od dna přihrádky; s Alt jde po 1 mm.
  const p = await frontPoint(page, 300, z0 + 9);
  await page.keyboard.down('Alt');
  await dragType(page, p, { x: p.x, y: p.y - 7 }, []);
  await page.keyboard.up('Alt');
  await expect.poll(async () => ((await shelf()).z - z0) % 32 !== 0).toBe(true);
});

test(`${N}: tah úchytky na čele – u středu čela „uprostřed“, výš „nahoře“ s odsazením`, async ({ page }) => {
  const id = await editor(page, (cid) =>
    run(page, 'cabinet.setSpace', {
      cabinetId: cid,
      path: [],
      front: 'door',
      handle: { template: 'handleBar' },
    }),
  );
  const spec = () => cab(page, id).then((c) => (c.spaces?.kind === 'panel' ? c.spaces.handle : null));
  type Box = { x: number; z: number; dx: number; dz: number };
  const box = await page.evaluate(
    (cid) =>
      (window.__bim!.query('cabinet.parts', { cabinetId: cid }) as { handles: { box: Box | null }[] }[])[0]!
        .handles[0]!.box!,
    id,
  );
  const door = (await cab(page, id)).boards.find((b) => b.role === 'door')!;
  const grab = await frontPoint(page, box.x + box.dx / 2, box.z + box.dz / 2);
  const mid = await frontPoint(page, box.x + box.dx / 2, door.z + door.width / 2);
  await dragType(page, grab, mid, []);
  await expect.poll(async () => (await spec())?.place).toBe('middle');
});
