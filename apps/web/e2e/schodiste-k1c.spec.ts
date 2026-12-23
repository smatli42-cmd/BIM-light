// Prohlížečové testy etapy K1c (navrh-schodiste-2 část 2.4 bod 3, doplněk E8): nástroj Schodiště se zalomením
// „zabíhavé stupně“ nakreslí U jako jednu zabíhavou zónu; u hotového schodiště přepne Lom 1 na podestu a zpět
// (stair.setFootprint › turn), Ctrl+Z vrátí jedním krokem. Úchop začátku druhého ramene U posune rameno přes
// podestu (podesta dostane zub, první rameno stojí); volba stylu Číslování stupňů v info boxu.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, open, px, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

const P = 'navrh-schodiste-2 / K1c';

const kinds = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().stairs).map((s) => s.footprint.map((z) => z.kind)));
const narrowest = (page: Page) =>
  page.evaluate(() =>
    (window.__bim!.query('stair.list', {}) as { runs: { narrowest: number | null }[] }[]).flatMap((s) =>
      s.runs.map((r) => r.narrowest),
    ),
  );

test(`${P}: U čárou se zalomením „zabíhavé“ = jedna zóna; Lom 1 přepnutý na podestu a Ctrl+Z`, async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  await palTool(page, 'stair');
  await page.getByTestId('stair-new-corner').selectOption('winders');
  await clickAt(page, 0, 0);
  await clickAt(page, 2700, 0);
  await clickAt(page, 500, -2000);
  // Čára v ose: 16 / 18 – Enter vytvoří schodiště dřív (stupně se rozdělí do celé zóny).
  await page.keyboard.press('Enter');
  await expect.poll(() => kinds(page)).toEqual([['flight']]);
  expect((await narrowest(page))[0]).toBeGreaterThanOrEqual(130);
  await page.keyboard.press('Escape');
  await clickAt(page, 1000, 0);
  await expect(page.getByTestId('stair-turn-1')).toHaveValue('winders');
  await page.getByTestId('stair-turn-1').selectOption('landing');
  await expect.poll(() => kinds(page)).toEqual([['flight', 'landing', 'flight']]);
  await page.keyboard.press('Control+z');
  await expect.poll(() => kinds(page)).toEqual([['flight']]);
});

const pt = (x: number, y: number) => ({ x, y });
const Z1 = [
  { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
  { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, 2100), pt(2200, 2100)] },
  { kind: 'flight', left: [pt(2200, 1100), pt(0, 1100)], right: [pt(2200, 2100), pt(0, 2100)] },
];
type Zone = { left?: { x: number; y: number }[]; outline?: { x: number; y: number }[] };
const zones = (page: Page, id: string) =>
  page.evaluate((sid) => window.__bim!.model().stairs[sid]!.footprint as unknown as Zone[], id);

test(`${P}: úchop začátku druhého ramene U přes podestu; Číslování stupňů ve stylu`, async ({ page }) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = await run(page, 'stair.create', { storeyId, footprint: Z1, railings: 'none' });
  await clickAt(page, 1000, 500);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await dragPx(page, await px(page, 2200, 1600), await px(page, 2500, 1600));
  await expect.poll(async () => (await zones(page, id))[2]?.left?.[0]?.x).toBeGreaterThan(2400);
  const z = await zones(page, id);
  expect(z[0]?.left?.[1]).toEqual(pt(2200, 1000));
  expect(z[1]?.outline?.some((p) => p.x > 2400 && p.y === 1100)).toBe(true);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await zones(page, id))[2]?.left?.[0]?.x).toBe(2200);
  await page.getByTestId('stair-symbol-numbering').selectOption('stair');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.values(window.__bim!.model().display.styles).find((s) => s.items?.['stair.numbers'])
            ?.items?.['stair.numbers'],
      ),
    )
    .toEqual({ options: { numbering: 'stair' } });
});
