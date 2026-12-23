// Prohlížečové testy nástroje Schodiště – kreslení stopy čárou se šířkou (navrh-schodiste-2 část 2.3,
// rozhodnutí C1, C4, doplňky E1, E2; etapa K1b): klik = konec ramene, podesta za ním sama, čára na okraji
// (Mezerník), u kurzoru „stupně 10 / 18“, šedě zbylé stupně, přichycení na líc stěny, Backspace, uloží zóny.
import { expect, test, type Page } from './base.ts';
import { clickAt, moveTo, open, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

const P = 'navrh-schodiste-2';

async function storeyAbove(page: Page) {
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  return storeyId as string;
}

const stairs = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.__bim!.model().stairs).map((s) => ({
      from: s.footprintFrom,
      kinds: s.footprint.map((z) => z.kind),
    })),
  );
const risers = (page: Page) =>
  page.evaluate(() =>
    (window.__bim!.query('stair.list', {}) as { runs: { risers: number }[] }[]).map((s) =>
      s.runs.map((r) => r.risers),
    ),
  );

test(`${P} / C1 nástroj: U čárou na levém okraji, tracker 10 / 18, šedý zbytek, uloží zóny, Ctrl+Z`, async ({
  page,
}) => {
  await open(page);
  await storeyAbove(page);
  await palTool(page, 'stair');
  await clickAt(page, 0, 0);
  // Mezerník: osa → pravý okraj → levý okraj (jako strana stěny); první bod zůstane na čáře.
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('stair-new-line-at-left')).toHaveAttribute('aria-pressed', 'true');
  await moveTo(page, 2700, 0);
  await expect(page.getByTestId('tracker-Stupně')).toContainText('10 / 18');
  await expect(page.getByTestId('tracker-2h + b')).toContainText('629');
  expect(await page.evaluate(() => window.__bim!.overlay().pending?.length)).toBe(8);
  await clickAt(page, 2700, 0);
  // Zpět a doprava = U: druhé rameno vedle prvního, podesta přes obě ramena.
  await clickAt(page, 500, -2000);
  await expect.poll(() => stairs(page)).toEqual([{ from: 'zones', kinds: ['flight', 'landing', 'flight'] }]);
  expect(await risers(page)).toEqual([[10, 8]]);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stairs(page)).length).toBe(0);
});

test(`${P} / E2 konec ramene na líci stěny, Backspace ubere rameno, Enter vytvoří dřív`, async ({ page }) => {
  await open(page);
  const storeyId = await storeyAbove(page);
  const typeId = await page.evaluate(() => window.__bim!.typeId('Zdivo 300'));
  await run(page, 'wall.create', {
    storeyId,
    typeId,
    referenceLine: 'axis',
    path: { kind: 'line', start: { x: 3000, y: -3000 }, end: { x: 3000, y: 3000 } },
  });
  await palTool(page, 'stair');
  await clickAt(page, 0, 0);
  // Kurzor kousek před lícem stěny (osa v x = 3000): konec ramene se chytí na líc, ne na celé stupně.
  await moveTo(page, 2840, 0);
  const text = (await page.getByTestId('tracker-Délka').textContent()) ?? '';
  const L = Number(text.replace(/[^0-9,]/g, '').replace(',', '.'));
  expect(L).toBeGreaterThan(2780);
  expect(L).toBeLessThan(2900);
  expect(L % 296).not.toBe(0);
  expect(await page.evaluate(() => window.__bim!.overlay().snap?.label)).toBe('líc stěny');
  await clickAt(page, 1500, 0);
  await page.keyboard.press('Backspace');
  await moveTo(page, 1500, 0);
  await expect(page.getByTestId('tracker-Stupně')).toContainText('6 / 18');
  await page.keyboard.press('Enter');
  await expect.poll(() => stairs(page)).toEqual([{ from: 'zones', kinds: ['flight'] }]);
  expect(await risers(page)).toEqual([[18]]);
});
