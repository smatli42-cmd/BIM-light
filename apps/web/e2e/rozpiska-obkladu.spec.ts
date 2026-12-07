// Prohlížečové testy připomínek k výkresu obkladu (2026-12-07): A rozpiska úprav se vzorky pod výkresem.
import { expect, test, type Page } from './base.ts';

interface LegendRow {
  mark: string;
  name: string;
  format: string | null;
  whole: number | null;
}
interface Elevation {
  id: string;
  name: string;
  face: string | null;
  legend: LegendRow[];
}

const list = (page: Page) =>
  page.evaluate(() => window.__bim!.query('roomElevation.list', {}) as unknown) as Promise<Elevation[]>;

test('připomínky výkres obkladu A: rozpiska se vzorky v okně, velikost vzorku příkazem', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=rozpiska-obkladu');
  await page.waitForFunction(
    () => !!window.__bim && Object.keys(window.__bim.model().roomElevations).length > 0,
  );
  const full = (await list(page)).find((e) => e.face === null)!;
  expect(full.legend.map((r) => r.mark)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  expect(full.legend.find((r) => r.name === 'Mozaika 50×50 modrá')!.format).toBe('50×50');
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-elevation-${full.name}`).click();
  const canvas = page.getByTestId('elevation-canvas');
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(200);
  const before = Number(await canvas.getAttribute('data-primitives'));
  await page.evaluate(() => window.__bim!.run('display.setPaperSizes', { paperSizes: { legendSwatch: 12 } }));
  // Větší čtvereček = víc spár ve vzorku; kresba se přepočítá bez chyby.
  await expect.poll(async () => Number(await canvas.getAttribute('data-primitives'))).toBeGreaterThan(before);
});
