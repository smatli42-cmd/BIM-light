// Prohlížečové testy střech S3 (zadání koordinátora 2026-11-28): vršek stěny ke střeše z info boxu stěny
// i střechy (štítová zeď dostane tvar štítu, Ctrl+Z) a podkroví – plocha místnosti bez části pod 1,30 m.
import { expect, test, type Page } from '@playwright/test';
import { clickAt, open } from './helpers.ts';

interface TopRow {
  wallId: string;
  attachedRoofId: string | null;
  minTop: number;
  maxTop: number;
}

const tops = (page: Page) =>
  page.evaluate(() => window.__bim!.query('wall.roofTop', {})) as Promise<TopRow[]>;

test.beforeEach(async ({ page }) => {
  await open(page);
  // Dům 6000 × 4000 (Zdivo 300), nadezdívka 1000, sedlová střecha 40°, ref. čára na vnějším líci zdí
  // ve výšce 1000 (štíty vlevo a vpravo).
  await page.evaluate(() => {
    const h = window.__bim!;
    const ids = h.run('wall.rectangle', {
      storeyId: h.storeyId(),
      typeId: h.typeId('Zdivo 300'),
      a: { x: 0, y: 0 },
      b: { x: 6000, y: 4000 },
    });
    h.run('wall.setHeight', {
      wallIds: ids,
      height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
    });
    const typeId = Object.values(h.model().roofTypes).find((t) => t.mark === 'R1')!.id;
    h.run('roof.create', {
      storeyId: h.storeyId(),
      typeId,
      rect: { a: { x: -300, y: -300 }, b: { x: 6300, y: 4300 } },
      shape: 'gable',
      slope: 40,
      refOffset: 1000,
    });
  });
});

/** Id levé (štítové) stěny; obdélník má vnitřní líc x = 0, tloušťka 300 jde ven (osa x = −150). */
const leftWall = (page: Page) =>
  page.evaluate(
    () =>
      Object.values(window.__bim!.model().elements).find(
        (e) => e.category === 'wall' && e.path.start.x === 0 && e.path.end.x === 0,
      )!.id,
  );

test('S3 / stěna: info box stěny – Připojit vršek ke střeše, štít, Odpojit, Ctrl+Z', async ({ page }) => {
  const id = await leftWall(page);
  // Mimo hřeben (y = 2000), na ose stěny.
  await clickAt(page, -150, 1000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().walls)).toEqual([id]);
  await page.getByTestId('wall-roof-attach').click();
  const row = async () => (await tops(page)).find((t) => t.wallId === id)!;
  await expect.poll(async () => (await row()).attachedRoofId).not.toBeNull();
  // Štít: vrchol pod hřebenem (2000 mm od okapu × tg 40° nad nadezdívkou).
  expect((await row()).maxTop - (await row()).minTop).toBeGreaterThan(1500);
  await expect(page.getByTestId('wall-roof-result')).toContainText('Vršek ke střeše');
  await page.getByTestId('wall-roof-detach').click();
  await expect.poll(async () => (await row()).attachedRoofId).toBeNull();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await row()).attachedRoofId).not.toBeNull();
});

test('S3 / střecha: info box střechy – Připojit stěny pod střechou, podkroví bez části pod 1,30 m', async ({
  page,
}) => {
  // Výběr střechy klikem do plochy uvnitř domu.
  await clickAt(page, 3000, 1000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs.length)).toBe(1);
  await expect(page.getByTestId('roof-walls')).toContainText('0 z 4');
  await page.getByTestId('roof-walls-attach').click();
  await expect(page.getByTestId('roof-walls')).toContainText('4 z 4');
  await expect.poll(async () => (await tops(page)).every((t) => t.attachedRoofId)).toBe(true);
  const area = await page.evaluate(() => {
    const h = window.__bim!;
    const [id] = h.run('room.create', { storeyId: h.storeyId(), point: { x: 3000, y: 2000 } });
    const r = (h.query('room.list', {}) as { id: string; area: number; floorArea: number }[]).find(
      (x) => x.id === id,
    )!;
    return [r.area, r.floorArea];
  });
  expect(area[1]).toBeGreaterThan(area[0]!);
  await page.getByTestId('roof-walls-detach').click();
  await expect.poll(async () => (await tops(page)).some((t) => t.attachedRoofId)).toBe(false);
});
