// Prohlížečové testy krovu S4c (plné vazby, 2026-11-30): stávající krov podle zaměření – klik ve 3D na
// sloupek plné vazby → info box Plná vazba → poloha od začátku hřebene posune celou vazbu a zamkne ji;
// okno Nastavení krovu → předvolba Ležatá stolice → šikmé sloupky.
import { expect, test, type Page } from './base.ts';
import { beamSection } from './krov-helpers.ts';
import { clickAt } from './helpers.ts';

interface Truss {
  truss: string;
  along: number;
  beamIds: string[];
  locked: boolean;
}
interface BeamRow {
  id: string;
  role: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
}

const roofId = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('roof.list', {}) as { id: string }[])[0]!.id);
const trusses = (page: Page, id: string) =>
  page.evaluate((r) => window.__bim!.query('roofFrame.trusses', { roofId: r }), id) as Promise<Truss[]>;
const beams = (page: Page) => page.evaluate(() => window.__bim!.query('beam.list', {})) as Promise<BeamRow[]>;

async function click3d(page: Page, id: string) {
  const at = await page.evaluate((x) => window.__bim3d!.hitOf(x), id);
  await page.mouse.click(at!.x, at!.y);
}

async function open(page: Page, key: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?ukazka=${key}&3d`);
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
}

test('S4c: stávající krov – sloupek plné vazby → Plná vazba → poloha od začátku hřebene posune celou vazbu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=krov-vazby');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.07, 120, 680));
  const rid = await roofId(page);
  const [t0, t] = await trusses(page, rid);
  expect(t0!.along).toBe(2400);
  // Druhá vazba (první protíná čára řezu V1 – klik by vybral řez).
  const all = await beams(page);
  const post = all.find((b) => t!.beamIds.includes(b.id) && b.role === 'post')!;
  // Klik do průřezu sloupku v půdorysu vybere trám vazby (sloupek, Tab další).
  await clickAt(page, post.start.x, post.start.y);
  await expect
    .poll(async () => t!.beamIds.includes((await page.evaluate(() => window.__bim!.selection().beams))[0]!))
    .toBe(true);
  await beamSection(page, 'truss');
  const box = page.getByTestId('fp-sec-truss');
  await expect(box).toBeVisible();
  const along = async () =>
    Number((await page.getByTestId('truss-along').inputValue()).replace(/\s/g, '').replace(',', '.'));
  await expect.poll(along).toBe(t!.along);
  await page.getByTestId('truss-along').fill('6000');
  await page.getByTestId('truss-along').press('Enter');
  await expect.poll(async () => (await trusses(page, rid))[1]?.along).toBe(6000);
  expect((await trusses(page, rid))[1]?.locked).toBe(true);
});

test('S4c: Nastavení krovu → Vaznice → předvolba Ležatá stolice → šikmé sloupky', async ({ page }) => {
  await open(page, 'krov-vazby');
  const rid = await roofId(page);
  await click3d(page, rid);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs)).toEqual([rid]);
  await page.getByTestId('roof-frame-restore').click();
  await page.getByTestId('roof-frame-settings').click();
  const dlg = page.getByTestId('frame-dialog');
  await dlg.getByTestId('frame-tab-purlins').click();
  await dlg.getByTestId('frame-preset-lying2').click();
  await expect(dlg.getByTestId('frame-trussKind')).toHaveValue('lying');
  await dlg.getByTestId('frame-ok').click();
  await expect(dlg).toBeHidden();
  await expect
    .poll(async () =>
      (await beams(page))
        .filter((b) => b.role === 'post')
        .every((b) => Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y) > 300),
    )
    .toBe(true);
});
