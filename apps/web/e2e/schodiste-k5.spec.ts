// Prohlížečové testy etapy K5a (navrh-schodiste-ai-2 tabulka etap K5 – výkres schodiště): info box › Výkres –
// „Okótovat schodiště“ (stair.dimension) a „Řez schodištěm“ (stair.section, otevře řez), jeden krok Zpět.
// Data vymyšlená (scéna schodiste-vykres).
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';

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
