// Etapa R1 revize rozhraní – připomínky uživatele 2026-12-17: Nastavení zobrazení jako tabulka v Excelu
// (pruhované řádky, zamrzlý první sloupec), Organizátor ve velkém okně, popisky razítka v jednom řádku.
import { expect, test, type Page } from './base.ts';
import { organizer } from './contents-helpers.ts';
import { clickAt, run } from './helpers.ts';
import { addGroup, openFlag } from './nabytek-helpers.ts';
import { openGroup } from './rozhrani-helpers.ts';
import { openSection } from './panel-helpers.ts';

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
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org).toBeVisible();
  expect((await org.boundingBox())!.height).toBeGreaterThan(640);
  expect((await page.getByTestId('org-col-project').boundingBox())!.height).toBeGreaterThan(400);
});

test('připomínka uživatele 2026-12-27: Organizátor přes celý program, vysoké sloupce a patička v jednom řádku', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto('./?ukazka=vykres-kusu');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  await page.getByTestId('ct-sheets').click();
  const { org, project, row } = await organizer(page);
  const box = async (l: ReturnType<typeof page.locator>) => (await l.boundingBox())!;
  for (const [width, height, min] of [
    [1920, 1000, 840],
    [1366, 768, 610],
    [1024, 768, 610],
  ] as const) {
    await page.setViewportSize({ width, height });
    const win = await box(org);
    expect([win.x, win.y, win.width, win.height]).toEqual([8, 8, width - 16, height - 16]);
    const cols = org.locator('.org-col');
    // Pod 1440 px je Export pod Výkresy (navrh-obsah OB5), dohromady mají výšku ostatních sloupců.
    const beside = width >= 1440;
    for (const i of beside ? [0, 1, 2, 3] : [0, 1])
      expect((await box(cols.nth(i))).height).toBeGreaterThanOrEqual(min);
    const [sheets, pdf] = [await box(cols.nth(2)), await box(cols.nth(3))];
    if (beside) expect(pdf.width).toBeLessThan(340);
    else expect(pdf.y + pdf.height - sheets.y).toBeGreaterThanOrEqual(min);
    // Jeden řádek patičky: výběr, tlačítka i Hotovo mají společný střed a pod sloupci není prázdný pruh.
    const mid = async (id: string) => {
      const b = await box(org.getByTestId(id));
      return Math.round(b.y + b.height / 2);
    };
    const mids = await Promise.all(['org-new-folder', 'org-new-sheet', 'org-place', 'org-done'].map(mid));
    expect(Math.max(...mids) - Math.min(...mids)).toBeLessThanOrEqual(2);
    const col = await box(cols.first());
    expect((await box(org.locator('.dlg-foot'))).y - col.y - col.height).toBeLessThan(10);
    // Měřítko je u pravého okraje svého řádku, nic nepřetéká do strany.
    const line = row(project, 'V1 Výdejní pult – čelo');
    const [r, note] = [await box(line), await box(line.locator('.cl-meta'))];
    expect(r.x + r.width - note.x - note.width).toBeLessThan(16);
    for (const i of [0, 1, 2, 3])
      expect(await cols.nth(i).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
  }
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

test('připomínka uživatele 2026-12-17 / 9: editor skříně – sekce bez rámečku, pole na jedné mřížce', async ({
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
  // Oddíly panelu bez rámečku, pole Nastavit i skupin končí na téže pravé hraně mřížky.
  await page.getByTestId('cm-tab-nastavit').click();
  const section = props.locator('section').first();
  expect(await section.evaluate((e) => getComputedStyle(e).borderLeftWidth)).toBe('0px');
  const right = async (id: string) => {
    const b = (await page.getByTestId(id).boundingBox())!;
    return Math.round(b.x + b.width);
  };
  const depth = await right('cm-depth');
  await addGroup(page, 'listy');
  expect(await right('cm-filler-top')).toBe(depth);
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
