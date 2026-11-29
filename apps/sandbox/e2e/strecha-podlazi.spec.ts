// Prohlížečové testy: domovské podlaží střechy v info boxu (připomínka uživatele 2026-11-29; Archicad Home
// Story). Volba jen volá příkaz roof.setStorey; výchozí drží absolutní výšku, „zachovat odsazení“ ji posune.
import { expect, test, type Page } from '@playwright/test';
import { clickAt } from './helpers.ts';

interface RoofRow {
  id: string;
  storeyName: string;
  refOffset: number;
  refLevel: number;
}
const roofRow = (page: Page) => page.evaluate(() => (window.__bim!.query('roof.list', {}) as RoofRow[])[0]!);

test('připomínka 2026-11-29 / podlaží střechy: Domovské podlaží v info boxu, výška zůstane, Zpět vrátí', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strecha-podlazi');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.05, 300, 300));
  await clickAt(page, 2500, 4000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().roofs.length)).toBe(1);
  expect(await roofRow(page)).toMatchObject({ storeyName: '1.NP', refOffset: 3900, refLevel: 3900 });
  const attic = await page.evaluate(
    () => Object.values(window.__bim!.model().storeys).find((s) => s.name === 'Podkroví')!.id,
  );
  await page.getByTestId('roof-storey').selectOption(attic);
  await expect
    .poll(() => roofRow(page))
    .toMatchObject({ storeyName: 'Podkroví', refOffset: 900, refLevel: 3900 });
  await expect(page.getByTestId('roof-ref')).toHaveValue('900');
  // Zachovat odsazení: zpět do 1.NP s odsazením 900 = střecha klesne o výšku podlaží.
  const first = await page.evaluate(() => window.__bim!.storeyId());
  await page.getByTestId('roof-storey-keep-offset').check();
  await page.getByTestId('roof-storey').selectOption(first);
  await expect.poll(() => roofRow(page)).toMatchObject({ storeyName: '1.NP', refOffset: 900, refLevel: 900 });
  await page.getByRole('button', { name: 'Zpět' }).click();
  await expect.poll(() => roofRow(page)).toMatchObject({ storeyName: 'Podkroví', refLevel: 3900 });
});
