// Prohlížečové testy skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08): upozornění v info boxu
// místnosti (omítka a dlažba zadané dvakrát), kód odstínu v okně typů úprav, výpis povrchových úprav.
import { expect, test, type Page } from './base.ts';
import { clickAt, selection, typeRow, typeSection } from './helpers.ts';

async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=skladba-uprava');
  await page.waitForFunction(() => !!window.__bim && Object.keys(window.__bim.model().rooms).length === 2);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  const [dx, dy] = [Math.round(c.x) - c.x, Math.round(c.y) - c.y];
  await page.evaluate(([x, y]) => window.__bim!.setView(0.1, 300 + x, 500 + y), [dx, dy] as const);
}

/** Odstín povrchu typu Malba bílá (Rozhodl Code 24: odstín nese povrch). */
const shade = (page: Page) =>
  page.evaluate(() => {
    const list = window.__bim!.query('coveringType.list', {}) as { id: string; shade?: string | null }[];
    return list.find((t) => t.id === 'cov-paint-white')?.shade ?? '';
  });

test('STAV-povrchy / skladba × úprava 2, 3: upozornění v info boxu koupelny, pokoj bez upozornění', async ({
  page,
}) => {
  await openScene(page);
  await clickAt(page, 1500, 1500);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
  const warn = page.getByTestId('covering-warnings');
  await expect(warn).toContainText('Omítka zadaná dvakrát');
  await expect(warn).toContainText('nemá nášlapnou vrstvu');
  // Oprava v info boxu: stěny nad obkladem malba místo štukové omítky → upozornění na omítku zmizí.
  await page.evaluate(() => {
    const bath = Object.values(window.__bim!.model().rooms).find((r) => r.name === 'Koupelna')!;
    window.__bim!.run('covering.setZone', { roomId: bath.id, index: 1, typeId: 'cov-paint-white' });
  });
  await expect(warn).not.toContainText('Omítka zadaná dvakrát');
  await page.keyboard.press('Escape');
  await clickAt(page, 5000, 1500);
  await expect(page.getByTestId('covering')).toBeVisible();
  await expect(page.getByTestId('covering-warnings')).toHaveCount(0);
});

test('STAV-povrchy / skladba × úprava 4, 5: kód odstínu v okně typů a výpis povrchových úprav', async ({
  page,
}) => {
  await openScene(page);
  await clickAt(page, 5000, 1500);
  await expect.poll(async () => (await selection(page)).rooms.length).toBe(1);
  await page.getByTestId('covering-types-open').click();
  const dialog = page.getByTestId('type-editor-dialog');
  await typeRow(page, 'Malba bílá').click();
  await typeSection(page, 'look');
  await dialog.getByTestId('covering-look-edit').click();
  await typeSection(page, 'col');
  await expect(dialog.getByTestId('look-shade')).toHaveValue('NCS S 0502-Y');
  await dialog.getByTestId('look-shade').fill('ral 9010');
  await dialog.getByTestId('look-shade').press('Tab');
  await expect.poll(() => shade(page)).toBe('RAL 9010');
  await dialog.getByTestId('type-editor-close').click();
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-schedule-Výpis povrchových úprav').click();
  const table = page.getByTestId('schedule-dialog');
  await expect(table).toContainText('Nášlapná vrstva');
  await expect(table).toContainText('Vinyl dub 5 mm');
  await expect(table).toContainText('Malba bílá: RAL 9010');
  await expect(table).toContainText('omítka dvakrát');
});
