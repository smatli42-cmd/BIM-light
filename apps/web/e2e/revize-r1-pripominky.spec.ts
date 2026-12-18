// Etapa R1 revize rozhraní – připomínky uživatele 2026-12-17: Nastavení zobrazení jako tabulka v Excelu
// (pruhované řádky, zamrzlý první sloupec), Organizátor ve velkém okně, popisky razítka v jednom řádku.
import { expect, test, type Page } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { group, openFlag } from './nabytek-helpers.ts';
import { openGroup } from './rozhrani-helpers.ts';

const bg = (page: Page, sel: string) =>
  page
    .locator(sel)
    .first()
    .evaluate((e) => getComputedStyle(e).backgroundColor);

test('připomínka uživatele 2026-12-17 / 1: Nastavení zobrazení – pruhované řádky a první sloupec zůstane vlevo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?ukazka=nastaveni-zobrazeni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  const dlg = page.getByTestId('display-settings-dialog');
  await expect(dlg).toBeVisible();
  const odd = await bg(page, '.ds-table tbody tr:nth-child(odd) > td');
  const even = await bg(page, '.ds-table tbody tr:nth-child(even) > td');
  expect(odd).not.toBe(even);
  const head = page.locator('.ds-table tbody th[scope="row"]').first();
  const x0 = (await head.boundingBox())!.x;
  await page.locator('.ds-center').evaluate((e) => (e.scrollLeft = 400));
  await expect.poll(async () => Math.round((await head.boundingBox())!.x - x0)).toBe(0);
  const box = (await dlg.boundingBox())!;
  expect(box.width).toBeGreaterThan(1200);
});

test('připomínka uživatele 2026-12-17 / 4: Organizátor ve velkém okně, sloupce na výšku okna', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org).toBeVisible();
  expect((await org.boundingBox())!.height).toBeGreaterThan(640);
  expect((await page.getByTestId('org-project').locator('..').boundingBox())!.height).toBeGreaterThan(400);
});

test('připomínka uživatele 2026-12-17 / 3: razítko – popisky polí v jednom řádku, Smazat razítko nebezpečné', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await openGroup(page, 'raz');
  await page.getByTestId('sheet-title-block-edit').click();
  const props = page.getByTestId('title-block-props');
  await expect(props).toBeVisible();
  const heights = await props
    .locator(':is(.ib5-row, .pi-row) > span')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(Math.max(...heights)).toBeLessThan(30);
  // R7 A: Smazat razítko je v nabídce Další ▾ záhlaví, pořád nebezpečná (červená).
  await page.getByTestId('editor-more').click();
  await expect(page.getByTestId('title-block-delete')).toHaveClass(/\bdanger\b/);
});

test('připomínka uživatele 2026-12-17 / 9: editor skříně – sekce bez rámečku, pole na jedné mřížce, tlačítko R1', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1000, height: 2000, depth: 600, plinth: 80, doors: 2 },
  });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  const props = page.getByTestId('cab-editor-props');
  await expect(props).toBeVisible();
  // R7 A: řádky skupin panelu skříně bez rámečku, pole na jedné mřížce, Dorovnat jako tlačítko.
  const row = page.getByTestId('cp-row-rozmery');
  expect(await row.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('0px');
  // Pole s popiskem vlevo (Výška soklu) končí na pravé hraně mřížky rozměrů (Hloubka).
  const right = async (id: string) => {
    const b = (await page.getByTestId(id).boundingBox())!;
    return Math.round(b.x + b.width);
  };
  const depth = await right('cp-depth');
  await group(page, 'sokl');
  expect(await right('cp-plinth-h')).toBe(depth);
  await group(page, 'listy');
  await expect(page.getByTestId('cp-fillers-fit')).toHaveClass(/\bbtn\b/);
});

test('připomínka uživatele 2026-12-17 / 10: výkres – výběr razítka přes celou šířku, popisky okrajů v jednom řádku', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  // Vlastnosti výkresu jsou v info boxu (revize rozhraní R5): popisek vlevo, výběr razítka vyplní celý zbytek
  // řádku od popisku až k pravé hraně skupiny Razítko; popisky skupin Razítko i Okraje v jednom řádku.
  await openGroup(page, 'raz');
  const g = (await page.getByTestId('ib-group-raz').boundingBox())!;
  const pick = (await page.getByTestId('sheet-title-block').boundingBox())!;
  const label = (await page.getByTestId('ib-group-raz').locator('.ib5-row > span').first().boundingBox())!;
  expect(pick.x - (label.x + label.width)).toBeLessThan(16);
  expect(g.x + g.width - (pick.x + pick.width)).toBeLessThan(24);
  await expect(page.getByTestId('ib-group-okr')).toHaveClass(/\bopen\b/);
  const labels = await page
    .getByTestId('infobox')
    .locator(':is(.ib5-row, .pi-row) > span')
    .evaluateAll((els) =>
      els.map((e) => [Math.round(e.getBoundingClientRect().height), e.scrollWidth - e.clientWidth]),
    );
  expect(labels.length).toBeGreaterThan(5);
  for (const [h, over] of labels) {
    expect(h).toBeLessThan(30);
    expect(over).toBeLessThanOrEqual(1);
  }
});
