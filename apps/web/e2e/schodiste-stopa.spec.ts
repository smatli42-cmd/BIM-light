// Prohlížečové testy: schodiště se stopou po zónách v info boxu (navrh-schodiste-2 část 2.3 a 2.4, etapa K1a) –
// počty výšek po ramenech, špendlík výšky podesty a počtu výšek ramene (pole generovaná z popisu parametrů),
// nálezy kontroly s tlačítky oprav. Data vymyšlená (zkušební schodiště Z1).
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';

const P = 'navrh-schodiste-2';
const pt = (x: number, y: number) => ({ x, y });

/** Z1: rameno 2200 × 1000, podesta 1100 × 2100, rameno zpět; výška 3100, 18 výšek. */
const Z1 = [
  { kind: 'flight', left: [pt(0, 1000), pt(2200, 1000)], right: [pt(0, 0), pt(2200, 0)] },
  { kind: 'landing', outline: [pt(2200, 0), pt(3300, 0), pt(3300, 2100), pt(2200, 2100)] },
  { kind: 'flight', left: [pt(2200, 1100), pt(0, 1100)], right: [pt(2200, 2100), pt(0, 2100)] },
];

const warns = (page: Page) =>
  page.locator('.stair-checks li.warn').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));

test(`${P} / 2.3 špendlíky: info box – počty po ramenech, špendlík podesty, opravy z kontroly, Zpět`, async ({
  page,
}) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = await run(page, 'stair.create', {
    storeyId,
    footprint: Z1,
    height: 3100,
    division: { risers: 18 },
  });
  await clickAt(page, 500, 500);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  // Stopa po zónách: pole čáry a šířky nejsou, počty výšek po ramenech ano.
  await expect(page.getByTestId('stair-sel-zones')).toBeVisible();
  await expect(page.getByTestId('stair-sel-width')).toHaveCount(0);
  await expect(page.getByTestId('stair-per-flight')).toHaveText('Výšek: 9 + 9 = 18');
  await expect(page.getByTestId('stair-flight-1')).toContainText('9 × 172,2/275');

  // Špendlík výšky podesty: stopa se nepohne, kontrola řekne, co nevyšlo, a nabídne opravy.
  const level = page.getByTestId('stair-landing-1').getByTestId('field-level');
  await expect(level).toHaveAttribute('placeholder', '1550');
  await level.fill('1400');
  await level.press('Enter');
  await expect(page.getByTestId('stair-per-flight')).toHaveText('Výšek: 8 + 10 = 18');
  await expect(page.getByTestId('stair-check-rise')).toContainText('výška stupňů se liší');
  // Oprava = hotové volání příkazu z jádra; táž oprava se nenabízí dvakrát.
  await expect(page.getByText('rameno 1 zkrátit o 240 mm (7 × 280)')).toHaveCount(1);
  await page.getByTestId('stair-fix-rise-1').click();
  await expect(level).toHaveValue('1377.8');
  await expect(page.getByTestId('stair-check-rise')).toHaveCount(0);
  await page.getByText('rameno 1 zkrátit o', { exact: false }).click();
  await page.getByText('rameno 2 prodloužit o', { exact: false }).click();
  expect((await warns(page)).filter((k) => k !== 'stair-check-railing')).toEqual([]);
  await expect(page.getByTestId('stair-flight-2')).toContainText('10 × 172,2/285');

  // Prázdné pole = špendlík zrušit; špendlík počtu výšek ramene.
  await level.fill('');
  await level.press('Enter');
  await expect
    .poll(() => page.evaluate((sid) => window.__bim!.model().stairs[sid]!.footprint[1], id!))
    .toMatchObject({ kind: 'landing', level: null });
  const risers = page.getByTestId('stair-flight-1').getByTestId('field-risers');
  await risers.fill('10');
  await risers.press('Enter');
  await expect(page.getByTestId('stair-per-flight')).toHaveText('Výšek: 10 + 8 = 18');
  // Zpět vrátí celý špendlík jedním krokem (fokus mimo pole, jinak by Ctrl+Z vracel text v poli).
  await risers.blur();
  await page.keyboard.press('Control+z');
  // Zóny mají po opravách délky 7 × 285 a 9 × 285 – bez špendlíků vyjde 8 + 10 výšek.
  await expect(page.getByTestId('stair-per-flight')).toHaveText('Výšek: 8 + 10 = 18');
});

test(`${P} / rozhodnutí C2: scéna schodiste-stavajici – tichá sada nehlásí nic, běžná upozorní`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=schodiste-stavajici');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().stairs).length === 2);
  const rows = (await page.evaluate(() => window.__bim!.query('stair.check', {}))) as {
    ok: boolean;
    findings: unknown[];
  }[];
  expect(rows.map((r) => r.findings.length === 0)).toEqual([true, false]);
});
