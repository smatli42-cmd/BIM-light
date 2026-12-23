// Prohlížečové testy etapy K5a (navrh-schodiste-ai-2 tabulka etap K5 – výkres schodiště): info box › Výkres –
// „Okótovat schodiště“ (stair.dimension) a „Řez schodištěm“ (stair.section, otevře řez), jeden krok Zpět.
// Data vymyšlená (scéna schodiste-vykres).
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx } from './helpers.ts';

const N = 'navrh-schodiste-ai-2 K5';

const counts = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const id = Object.keys(m.stairs)[0]!;
    return {
      dims: Object.values(m.dimensions).filter((d) => d.generatorId === id).length,
      levels: Object.values(m.planLevelDims).filter((d) => d.generatorId === id).length,
      sections: Object.keys(m.sections).length,
    };
  });

test(`${N}: ukázka schodiste-vykres – Okótovat obnoví kóty, Řez schodištěm otevře řez, Ctrl+Z`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-vykres');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.12, 300, 800));
  const start = await counts(page);
  expect(start.dims).toBeGreaterThan(3);
  expect(start.levels).toBe(1);
  // Klik do nástupního ramene (Z1 posunuté o 1200, 900) mimo osu – v ose leží čára řezu.
  await clickAt(page, 2200, 1100);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs.length)).toBe(1);
  await expect(page.getByTestId('stair-drawing')).toBeVisible();
  // Okótovat znovu: generované kóty se nahradí, nepřibudou.
  await page.getByTestId('stair-dimension').click();
  await expect.poll(() => counts(page)).toEqual(start);
  await page.getByTestId('stair-section').click();
  await expect.poll(async () => (await counts(page)).sections).toBe(start.sections + 1);
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-primitives', /.+/);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await counts(page)).sections).toBe(start.sections);
});

// K5b (E11, E12): tažení popisu ramene u vybraného schodiště, zámek, Obnovit výchozí, Zpět; podlaží nad.
const mark = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().stairs)[0]!.planMark ?? null);

test(`${N}b E11: popis ramene jde táhnout, zámek zakáže úpravy, Obnovit výchozí a Ctrl+Z`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-znacka-uprava');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.12, 300, 800));
  await clickAt(page, 2200, 1100);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs.length)).toBe(1);
  const at = await page.evaluate(() => {
    const b = window.__bim!;
    const id = Object.keys(b.model().stairs)[0]!;
    const d = b.query('stair.drawing', { stairId: id, viewId: b.viewId() }) as {
      handles: { labels: { run: number; at: { x: number; y: number } }[] };
    };
    const l = d.handles.labels.find((x) => x.run === 0)!;
    return b.toPage(l.at.x, l.at.y);
  });
  await dragPx(page, at, { x: at.x, y: at.y - 40 });
  await expect.poll(async () => (await mark(page))?.labels?.['0']?.across ?? 0).toBeGreaterThan(100);
  await page.getByTestId('stair-mark-lock').check();
  await expect(page.getByTestId('stair-mark-reset')).toBeDisabled();
  await page.getByTestId('stair-mark-lock').uncheck();
  await page.getByTestId('stair-mark-reset').click();
  await expect.poll(() => mark(page)).toBeNull();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await mark(page))?.breakStep).toBe(5);
  // E12: podlaží nad je volba stylu (ukázka má „jen od zlomu výš“).
  await expect(page.getByTestId('stair-symbol-upper')).toHaveValue('fromBreak');
  await page.getByTestId('stair-symbol-upper').selectOption('whole');
  const upper = () =>
    page.evaluate(() => {
      const b = window.__bim!;
      const { items } = b.query('display.items', { viewId: b.viewId() }) as {
        items: { key: string; options: Record<string, { value: unknown }> }[];
      };
      return items.find((i) => i.key === 'stair.upper')?.options.extent?.value;
    });
  await expect.poll(upper).toBe('whole');
});

test(`${N}b: Detaily nástupu a výstupu otevřou řez, Výpis schodišť založí výkaz`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-vykres');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.12, 300, 800));
  const start = await counts(page);
  await clickAt(page, 2200, 1100);
  await page.getByTestId('stair-details').click();
  await expect.poll(async () => (await counts(page)).sections).toBe(start.sections + 2);
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-primitives', /.+/);
  const sources = () =>
    page.evaluate(() => Object.values(window.__bim!.model().schedules).map((x) => x.source));
  await page.getByTestId('stair-schedule').click();
  await expect.poll(sources).toContain('stairs');
});
