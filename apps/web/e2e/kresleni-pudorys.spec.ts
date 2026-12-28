// RK7 (docs/standard-rucni-kresleni.md 2.6, 2.8; přepínač kresleni-pudorys): skutečná myš – přepis modrého čísla
// u 2D čáry a Rozmístit rovnoměrně z nabídky Pole.
import { expect, test, type Page } from './base.ts';
import { clickAt, temps } from './helpers.ts';

const drafts = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.__bim!.model().drafts).flatMap((d) => {
      const s = d.shape;
      if (s.kind === 'line') return [{ kind: 'line', x: s.a.x, y: s.a.y }];
      if (s.kind === 'polyline') return [{ kind: 'ring', x: s.path.points[0]!.x, y: s.path.points[0]!.y }];
      return [];
    }),
  );

test('standard-rucni-kresleni 2.6: čára 850 od stěny – číslo přepsané na 1000 ji posune o 150', async ({
  page,
}) => {
  await page.goto('?flags=kresleni-pudorys&ukazka=kresleni-pudorys');
  await clickAt(page, 5000, 850);
  const front = (await temps(page)).find((t) => t.key.endsWith('-front'))!;
  expect(front.value).toBeCloseTo(850, 3);
  await page.mouse.click(front.text.x, front.text.y);
  await expect(page.getByTestId('value-edit')).toBeVisible();
  await page.keyboard.type('1000');
  await page.keyboard.press('Enter');
  expect((await drafts(page)).find((d) => d.kind === 'line' && d.x === 3000)?.y).toBeCloseTo(1000, 3);
});

test('standard-rucni-kresleni 2.8: Pole › Rozmístit rovnoměrně dá pěti dlaždicím stejné mezery', async ({
  page,
}) => {
  await page.goto('?flags=kresleni-pudorys&ukazka=kresleni-pudorys');
  for (const [i, x] of [0, 700, 2400, 3300, 5400].entries()) {
    if (i) await page.keyboard.down('Shift');
    await clickAt(page, x + 300, -3000);
    if (i) await page.keyboard.up('Shift');
  }
  await page.getByTestId('cmd-array').click();
  await page.getByTestId('cmd-item-distribute').click();
  const xs = (await drafts(page))
    .filter((d) => d.kind === 'ring' && d.y === -3000)
    .map((d) => Math.round(d.x));
  expect(xs).toEqual([0, 1350, 2700, 4050, 5400]);
});
