// Prohlížečové testy úprav povrchů ve výkresu obkladu (návrh pohled-steny-edit): tažení hranice zóny
// s přichycením na celou řadu (celá místnost) = jeden krok Zpět, Ctrl = jen stěna, klik vybere zónu do info
// boxu, štětec a přetažení typu z palety obarví pás.
import { expect, test, type Page } from './base.ts';

interface Panel {
  mark: string;
  wallId: string;
  side: string;
  x0: number;
}
interface Elevation {
  id: string;
  name: string;
  roomId: string;
  face: string | null;
  panels: Panel[];
}
interface RoomCov {
  wallZones: { typeId: string | null; top: number | null }[];
  faces: { wallId: string; side: string; override: unknown }[];
}

const q = <T>(page: Page, name: string, params: unknown) =>
  page.evaluate(([n, p]) => window.__bim!.query(n, p) as unknown, [name, params] as const) as Promise<T>;

/** Bod výkresu (mm) na stránce podle data-view plátna. */
async function at(page: Page, x: number, y: number) {
  const c = page.getByTestId('elevation-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s, s: v.s };
}

async function openFull(page: Page) {
  await page.getByTestId('ct-project').click();
  const full = (await q<Elevation[]>(page, 'roomElevation.list', {})).find((e) => e.face === null)!;
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const a = full.panels.find((p) => p.mark === 'A')!;
  const room = () => q<RoomCov>(page, 'covering.room', { roomId: full.roomId });
  return { full, a, room };
}

/** Tažení hranice zóny ve výšce `from` na `to` (mm) v panelu A. */
async function dragEdge(page: Page, a: Panel, from: number, to: number, ctrl = false) {
  const p = await at(page, a.x0 + 300, from);
  if (ctrl) await page.keyboard.down('Control');
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x, p.y - 10, { steps: 3 });
  await page.mouse.move(p.x, p.y - (to - from) * p.s, { steps: 5 });
  await page.mouse.up();
  if (ctrl) await page.keyboard.up('Control');
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=pohled-steny-edit');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 2,
  );
});

test('navrh-pohled-steny-edit 2: tažení hranice = výška obkladu celé místnosti na celou řadu, Ctrl = jen stěna', async ({
  page,
}) => {
  const { a, room } = await openFull(page);
  await expect(page.getByTestId('elevation-zone-palette')).toBeVisible();
  // 1302 → asi 1900: přichytí se k celé řadě 3 (1904), mění zóny místnosti.
  await dragEdge(page, a, 1302, 1900);
  await expect.poll(async () => (await room()).wallZones[1]?.top).toBe(1904);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await room()).wallZones[1]?.top).toBe(1302);
  // S Ctrl jen stěna A: založí vlastní zóny, místnost zůstane.
  await dragEdge(page, a, 1302, 700, true);
  await expect
    .poll(async () => (await room()).faces.find((f) => f.wallId === a.wallId)?.override)
    .toMatchObject([{}, { top: 700 }, {}]);
  expect((await room()).wallZones[1]?.top).toBe(1302);
});

test('navrh-pohled-steny-edit 2: klik vybere zónu do info boxu, štětec a přetažení typu obarví pás', async ({
  page,
}) => {
  const { a, room } = await openFull(page);
  const p = await at(page, a.x0 + 300, 600);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('covering-zone-pick')).toContainText('Zóna 2');
  await expect(page.getByTestId('covering-zone-pick')).toContainText('celá místnost');
  // Štětec: malba do pásu obkladu (celá místnost), Esc štětec vypne, Ctrl+Z vrátí.
  await page.getByTestId('elevation-brush-cov-paint-white').click();
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await room()).wallZones[1]?.typeId).toBe('cov-paint-white');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await room()).wallZones[1]?.typeId).toBe('cov-tiling-300x600');
  // Přepínač Stěna + přetažení „bez úpravy“ na sokl stěny A: jen ta stěna.
  await page.getByTestId('elevation-scope-wall').click();
  const s = await at(page, a.x0 + 300, 50);
  await page.getByTestId('elevation-brush-none').dragTo(page.getByTestId('elevation-canvas'), {
    targetPosition: await (async () => {
      const box = (await page.getByTestId('elevation-canvas').boundingBox())!;
      return { x: s.x - box.x, y: s.y - box.y };
    })(),
  });
  await expect
    .poll(async () => (await room()).faces.find((f) => f.wallId === a.wallId)?.override)
    .toMatchObject([{ typeId: null }, {}, {}]);
  await page.getByTestId('elevation-scope-room').click();
  await page.getByTestId('covering-clear-overrides').click();
  await expect.poll(async () => (await room()).faces.every((f) => !f.override)).toBe(true);
});
