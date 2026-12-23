// Prohlížečové testy etapy K4a (navrh-schodiste-ai-2 tabulka etap K4 – oblouky): nástroj Schodiště › Předvolba ›
// Točité (vnitřní poloměr, středový úhel), výběr klikem do stupně, Kontrola nejužšího stupně u zrcadla, úchop
// konce oblouku mění středový úhel, Ctrl+Z; ukázka schodiste-tocite se načte. K4b: předvolba Vřetenové
// (typ se skladbou s vřetenem), ukázky vřetenových a dílů po oblouku.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

const N = 'navrh-schodiste-ai-2 K4';

interface Zone {
  kind: string;
  arc?: { sweep: number; center: { x: number; y: number } } | null;
}

const zones = (page: Page) =>
  page.evaluate(
    () => Object.values(window.__bim!.model().stairs).map((s) => s.footprint) as unknown as Zone[][],
  );

test(`${N}: předvolba Točité – oblouk ve stopě, kontrola u zrcadla, výběr, Ctrl+Z`, async ({ page }) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  await palTool(page, 'stair');
  await page.getByTestId('stair-method-preset').click();
  await page.getByTestId('stair-preset').selectOption('curved');
  await page.getByTestId('stair-radius').fill('300');
  await page.getByTestId('stair-radius').press('Enter');
  await page.getByTestId('stair-sweep').fill('270');
  await page.getByTestId('stair-sweep').press('Enter');
  // Nástup v (2000, 0), výstup směrem +y; točí se doleva (střed na −x).
  await clickAt(page, 2000, 0);
  await clickAt(page, 2000, 1000);
  await expect.poll(async () => (await zones(page))[0]?.[0]?.arc?.sweep).toBe(270);
  const z = (await zones(page))[0]![0]!;
  expect(z.arc!.center.x).toBeCloseTo(2000 - 300 - 500, 0);
  await page.keyboard.press('Escape');
  // Klik do stupně: poloměr 1000 od středu, 0,3 rad za nástupem.
  const c = z.arc!.center;
  await clickAt(page, c.x + 1000 * Math.cos(0.3), c.y + 1000 * Math.sin(0.3));
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs.length)).toBe(1);
  await expect(page.getByTestId('stair-check-winders')).toContainText('u vnitřního okraje');
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await zones(page)).length).toBe(0);
});

test(`${N}: ukázka schodiste-tocite – změna úhlu příkazem, jeden krok Zpět`, async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-tocite');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
  await page.evaluate(() => window.__bim!.setView(0.12, 300, 800));
  const id = await page.evaluate(() => Object.keys(window.__bim!.model().stairs)[0]!);
  const before = (await zones(page))[0]![0]!.arc!.sweep;
  await run(page, 'stair.setFootprint', { stairId: id, zone: 1, sweep: 300 });
  await expect.poll(async () => (await zones(page))[0]?.[0]?.arc?.sweep).toBe(300);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await zones(page))[0]?.[0]?.arc?.sweep).toBe(before);
});

test(`${N}: předvolba Vřetenové – typ se skladbou s vřetenem, úhel ze stupňů`, async ({ page }) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  await palTool(page, 'stair');
  await page.getByTestId('stair-method-preset').click();
  await page.getByTestId('stair-preset').selectOption('spiral');
  await expect(page.getByTestId('stair-radius')).toHaveCount(0);
  await clickAt(page, 2000, 0);
  await clickAt(page, 2000, 1000);
  await expect.poll(async () => (await zones(page))[0]?.[0]?.arc?.sweep ?? 0).toBeGreaterThan(200);
  const asm = await page.evaluate(() => {
    const m = window.__bim!.model();
    const s = Object.values(m.stairs)[0]!;
    return m.stairTypes[s.typeId]?.assembly?.key;
  });
  expect(asm).toBe('vretenove');
});

test(`${N}: ukázky vřetenových a dílů po oblouku se načtou bez chyby`, async ({ page }) => {
  for (const key of ['schodiste-vretenove', 'schodiste-vretenove-450', 'schodiste-oblouk-skladba']) {
    await page.goto(`./?ukazka=${key}`);
    await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length > 0);
    await expect(page.getByTestId('guard-error')).toHaveCount(0);
  }
});
