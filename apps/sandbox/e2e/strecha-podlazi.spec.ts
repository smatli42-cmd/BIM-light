// Prohlížečové testy: domovské podlaží střechy v info boxu (připomínka uživatele 2026-11-29; Archicad Home
// Story). Volba jen volá příkaz roof.setStorey; výchozí posune střechu s podlažím, „zachovat výšku“ ji nechá.
import { expect, test, type Page } from '@playwright/test';
import { clickAt } from './helpers.ts';

interface RoofRow {
  id: string;
  storeyName: string;
  refOffset: number;
  refLevel: number;
}
const roofRow = (page: Page) => page.evaluate(() => (window.__bim!.query('roof.list', {}) as RoofRow[])[0]!);

test('připomínka 2026-11-29 / podlaží střechy: Domovské podlaží v info boxu – posun s podlažím, volba zachovat výšku, Zpět vrátí', async ({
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
  // Výchozí (připomínka 2026-11-29, druhá): odsazení zůstane, střecha se přesune s podlažím.
  await page.getByTestId('roof-storey').selectOption(attic);
  await expect
    .poll(() => roofRow(page))
    .toMatchObject({ storeyName: 'Podkroví', refOffset: 3900, refLevel: 6900 });
  await page.getByRole('button', { name: 'Zpět' }).click();
  await expect.poll(() => roofRow(page)).toMatchObject({ storeyName: '1.NP', refLevel: 3900 });
  // Zachovat výšku: střecha zůstane, ref. čára nad podlahou se přepočte na 900.
  await page.getByTestId('roof-storey-keep-height').check();
  await page.getByTestId('roof-storey').selectOption(attic);
  await expect
    .poll(() => roofRow(page))
    .toMatchObject({ storeyName: 'Podkroví', refOffset: 900, refLevel: 3900 });
  await expect(page.getByTestId('roof-ref')).toHaveValue('900');
});

test('připomínka 2026-11-29 / vršek stěny: panel nástroje Stěna – názvy podlaží, Ke střeše připojí novou stěnu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=strecha-podlazi');
  await page.waitForFunction(() => !!window.__bim);
  await page.evaluate(() => window.__bim!.setView(0.05, 300, 300));
  await page.keyboard.press('w');
  const top = page.getByTestId('new-top-kind');
  expect(await top.locator('option').allTextContents()).toEqual([
    'Nepřipojeno (pevná výška)',
    'Podkroví',
    'Nad Podkroví (horní úroveň)',
    'K desce',
    'Ke střeše',
  ]);
  await expect(top).toHaveValue('storey:1');
  await top.selectOption({ label: 'Ke střeše' });
  const before = await page.evaluate(() => Object.keys(window.__bim!.model().elements));
  await clickAt(page, 2000, 3000);
  await clickAt(page, 8000, 3000);
  await page.keyboard.press('Escape');
  const added = await page.evaluate((old) => {
    const m = window.__bim!.model();
    return Object.values(m.elements)
      .filter((e) => !old.includes(e.id) && e.category === 'wall')
      .map((e) => (e as unknown as { roofAttach?: { roofId: string } }).roofAttach?.roofId ?? null);
  }, before);
  expect(added).toHaveLength(1);
  expect(added[0]).not.toBeNull();
});
