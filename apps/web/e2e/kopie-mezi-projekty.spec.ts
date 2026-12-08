// Prohlížečové testy: kopie prvků mezi projekty (docs/STAV-kopie-mezi-projekty.md). Dvě karty téhož prohlížeče
// (sdílené úložiště): v kartě A ukázka kopie-mezi-projekty, v kartě B ukázka dum. Ctrl+C v A, Ctrl+V v B;
// a totéž přes soubor .bimmod (souborové API prohlížeče vypnuté – stažení a výběr souboru). Data vymyšlená.
import { expect, test, type Page } from './base.ts';
import { clickAt, selection } from './helpers.ts';

const T = 'kopie mezi projekty';

async function load(page: Page, sample: string, ready: string) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w['showOpenFilePicker'];
    delete w['showSaveFilePicker'];
  });
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?ukazka=${sample}`);
  await page.waitForFunction(
    (part) => !!window.__bim && Object.keys(window.__bim.model()[part as 'rooms']).length > 0,
    ready,
  );
  await page.evaluate(() => window.__bim!.setView(0.04, 100, 700));
}

/** Počty v modelu: [schodiště, zábradlí, stěny, okna, místnosti]. */
const counts = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    return [m.stairs, m.railings, m.elements, m.openings, m.rooms].map((r) => Object.keys(r).length);
  });

const clean = (page: Page) =>
  page.evaluate(() => (window.__bim!.query('model.integrity', {}) as { issues: unknown[] }).issues);

/** Klik na schodiště ukázky (rameno x 9000–14032, y ±500). */
async function selectStair(page: Page) {
  await clickAt(page, 11000, 0);
  expect((await selection(page)).stairs).toHaveLength(1);
}

test(`${T}: Ctrl+C v jedné kartě a Ctrl+V v druhé přenese schodiště se zábradlím a typy; jedno Ctrl+Z vrátí`, async ({
  page,
  context,
}) => {
  await load(page, 'kopie-mezi-projekty', 'stairs');
  const b = await context.newPage();
  await load(b, 'dum', 'rooms');
  const before = await counts(b);
  await page.bringToFront();
  await selectStair(page);
  await page.keyboard.press('Control+c');
  await b.bringToFront();
  await b.keyboard.press('Control+v');
  await clickAt(b, 16000, 0);
  await expect(b.getByTestId('toast').last()).toContainText('Vloženo z projektu');
  const after = await counts(b);
  expect(after[0]).toBe(before[0]! + 1);
  expect(after[1]).toBe(before[1]! + 1);
  expect(await clean(b)).toEqual([]);
  const types = await b.evaluate(() => {
    const m = window.__bim!.model();
    return Object.values(m.stairs).map((s) => m.stairTypes[s.typeId]?.assembly?.parts.length ?? 0);
  });
  expect(Math.max(...types)).toBeGreaterThan(0);
  await b.keyboard.press('Control+z');
  expect(await counts(b)).toEqual(before);
});

test(`${T}: místnost se stěnami přes soubor .bimmod – okna, povrchy a typ „Zdivo 300 (2)“`, async ({
  page,
  context,
}) => {
  await load(page, 'kopie-mezi-projekty', 'stairs');
  // Celý výběr (místnost se stěnami a okny, schodiště se zábradlím).
  await clickAt(page, 11000, 0);
  await page.keyboard.press('Control+a');
  const download = page.waitForEvent('download');
  await page.getByTestId('project-menu').click();
  await page.getByTestId('clip-save').click();
  const d = await download;
  expect(d.suggestedFilename()).toMatch(/\.bimmod$/);
  const file = test.info().outputPath(d.suggestedFilename());
  await d.saveAs(file);

  const b = await context.newPage();
  await load(b, 'dum', 'rooms');
  const before = await counts(b);
  const chooser = b.waitForEvent('filechooser');
  await b.getByTestId('project-menu').click();
  await b.getByTestId('clip-open').click();
  await (await chooser).setFiles(file);
  await clickAt(b, 16000, 0);
  await expect(b.getByTestId('toast').last()).toContainText('Zdivo 300 (2)');
  const after = await counts(b);
  expect(after.slice(2)).toEqual([before[2]! + 4, before[3]! + 2, before[4]! + 1]);
  // Obklad stěny vložené místnosti míří na vloženou stěnu (klíč „stěna:strana“ s novým id).
  const faces = await b.evaluate(() => {
    const m = window.__bim!.model();
    const keys = Object.values(m.rooms).flatMap((r) => Object.keys(r.coverings?.wallOverrides ?? {}));
    return keys.map((k) => !!m.elements[k.split(':')[0]!]);
  });
  expect(faces).toContain(true);
  expect(faces).not.toContain(false);
  expect(await clean(b)).toEqual([]);
});

test(`${T}: samotné okno se do jiného projektu nevloží – hláška, model beze změny`, async ({
  page,
  context,
}) => {
  await load(page, 'kopie-mezi-projekty', 'stairs');
  const b = await context.newPage();
  await load(b, 'dum', 'rooms');
  const before = await counts(b);
  // Nejdřív platný výběr (schodiště), pak samotné okno: druhá karta nesmí vložit starší schodiště.
  await page.bringToFront();
  await selectStair(page);
  await page.keyboard.press('Control+c');
  const mid = await page.evaluate(() => {
    const m = window.__bim!.model();
    const o = Object.values(m.openings)[0]!;
    const w = m.elements[o.hostId]!;
    if (w.category !== 'wall') return null;
    const { start, end } = w.path;
    const len = Math.hypot(end.x - start.x, end.y - start.y);
    const t = (o.offset + o.width / 2) / len;
    return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t, id: o.id };
  });
  expect(mid).not.toBeNull();
  await page.keyboard.press('Escape');
  await clickAt(page, mid!.x, mid!.y);
  expect((await selection(page)).openings).toEqual([mid!.id]);
  await page.keyboard.press('Control+c');
  await b.bringToFront();
  await b.keyboard.press('Control+v');
  await clickAt(b, 16000, 0);
  await expect(b.getByTestId('toast').last()).toContainText('jen se stěnou');
  expect(await counts(b)).toEqual(before);
});
