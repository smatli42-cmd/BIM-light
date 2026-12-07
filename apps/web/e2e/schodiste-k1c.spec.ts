// Prohlížečové testy etapy K1c (navrh-schodiste-2 část 2.4 bod 3, doplněk E8): nástroj Schodiště se zalomením
// „zabíhavé stupně“ nakreslí U jako jednu zabíhavou zónu; u hotového schodiště přepne Lom 1 na podestu a zpět
// (stair.setFootprint › turn), Ctrl+Z vrátí jedním krokem.
import { expect, test, type Page } from './base.ts';
import { clickAt, open, run } from './helpers.ts';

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
  await page.getByTestId('tool-stair').click();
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
