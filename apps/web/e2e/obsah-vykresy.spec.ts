// Prohlížečový test: výkresy v Organizátoru a v panelu s rozbalenými kresbami (docs/STAV-obsah.md, OB6; připomínka
// uživatele 1. 1. 2027). Scéna obsah-dlouhy, opravdové klikání, psaní a tažení v oknech 1024 × 768 a 1600 × 900.
import { expect, test, type Page } from './base.ts';
import { openSection, panelBeside } from './panel-helpers.ts';

const T = 'navrh-obsah / OB6';

async function open(page: Page, [width, height]: readonly [number, number]) {
  await page.setViewportSize({ width, height });
  await panelBeside(page);
  await page.goto('./?ukazka=obsah-dlouhy');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
}
/** Názvy výkresů s počtem kreseb. */
const sheets = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      Object.values(window.__bim!.model().sheets).map((x) => [
        x.name ?? '(podle pohledu)',
        x.drawings.length,
      ]),
    ),
  );

for (const size of [
  [1024, 768],
  [1600, 900],
] as const) {
  test(`${T}: nový výkres s názvem, pohledy na něj, kresba na jiný a do prázdna (${size[0]})`, async ({
    page,
  }) => {
    await open(page, size);
    await page.getByTestId('open-organizer').click();
    const org = page.getByTestId('organizer');
    const [views, col] = [org.getByTestId('org-col-views'), org.getByTestId('org-col-sheets')];

    // Aspoň deset řádků je celých vidět.
    const list = (await col.locator('.cl-scroll').boundingBox())!;
    const rows = await col
      .locator('.cl-row')
      .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().bottom));
    expect(rows.filter((y) => y <= list.y + list.height).length).toBeGreaterThanOrEqual(10);

    await col.getByTestId('sheet-folder-D.1.4  Elektro').click();
    await col.getByTestId('sheet-new').click();
    const name = col.getByTestId('sheet-rename');
    await expect(name).toBeFocused();
    await page.keyboard.type('Stavební úpravy');
    await page.keyboard.press('Enter');
    const row = col.getByTestId('sheet-row-D.1.4.03');
    await expect(row).toContainText('Stavební úpravy');
    await expect(row).toBeFocused();
    await expect(org.getByTestId('org-place')).toHaveText('Umístit na výkres');

    // Dva pohledy po jednom: na výkres a na řádek pod ním.
    await views.getByTestId('cl-toggle-Bourací práce').click();
    const view = (i: number) =>
      views
        .getByTestId('cl-group-folder:' + folderId)
        .locator('.cl-open')
        .nth(i);
    const folderId = await page.evaluate(
      () => Object.values(window.__bim!.model().viewFolders).find((f) => f.name === 'Bourací práce')!.id,
    );
    await view(0).dragTo(row);
    const block = col.locator('.st-sheet', { has: page.getByTestId('sheet-row-D.1.4.03') });
    await expect(block.getByTestId('placed-row')).toHaveCount(1);
    await view(1).dragTo(block.getByTestId('placed-row').first());
    await expect(block.getByTestId('placed-row')).toHaveCount(2);
    await expect(block.getByTestId('placed-row').last()).toContainText(/1:50$/);
    await expect(org.locator('[data-drop]')).toHaveCount(0);
    expect((await sheets(page))['Stavební úpravy']).toBe(2);

    // Kresba na výkres hned nad ním a pak na pruh pro nový výkres.
    await block.getByTestId('placed-row').first().dragTo(col.getByTestId('sheet-row-D.1.4.02'));
    expect(await sheets(page)).toMatchObject({ 'Stavební úpravy': 1, 'Elektro 2.NP': 2 });
    await block.getByTestId('placed-row').first().dragTo(col.getByTestId('sheet-zone'));
    await expect(name).toBeFocused();
    await expect(name).toHaveValue(/^Půdorys 2\.NP – bourané/);
    await page.keyboard.press('Escape');
    await expect(org).toBeVisible();
    expect(await sheets(page)).toMatchObject({ 'Stavební úpravy': 0, '(podle pohledu)': 1 });

    // Po odebrání kresby klávesou pokračuje fokus v seznamu.
    const first = col.getByTestId('placed-row').first();
    await first.focus();
    await page.keyboard.press('Delete');
    await expect(col.locator('.cl-open:focus')).toHaveCount(1);

    // Nic ve sloupci nepřetéká a název kresby je celý.
    const wide = await col
      .locator('.cl-name, .cl-open, .cl-scroll')
      .evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    expect(wide).toBe(0);
  });
}

test(`${T}: při tažení je orámovaný celý výkres, i nad řádkem pod ním`, async ({ page }) => {
  await open(page, [1600, 900]);
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const from = (await org.getByTestId('open-storey-2.NP').boundingBox())!;
  const to = (await org.getByTestId('placed-row').nth(1).boundingBox())!;
  await page.mouse.move(from.x + 30, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + 8, { steps: 5 });
  await page.mouse.move(to.x + 44, to.y + 10);
  await expect(org.locator('.st-sheet[data-drop="into"]')).toContainText('C.02');
  const zone = (await org.getByTestId('sheet-zone').boundingBox())!;
  await page.mouse.move(zone.x + 40, zone.y + 8, { steps: 3 });
  await page.mouse.move(zone.x + 44, zone.y + 9);
  await expect(org.getByTestId('sheet-zone')).toHaveAttribute('data-drop', 'into');
  await page.keyboard.press('Escape');
  await page.mouse.up();
});

test(`${T}: Export je v užším okně jedním klikem, v širokém vedle výkresů`, async ({ page }) => {
  await open(page, [1024, 768]);
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  await expect(org.getByTestId('pdf-run')).toHaveCount(0);
  await org.getByTestId('org-export-toggle').click();
  await expect(org.getByTestId('pdf-run')).toBeInViewport({ ratio: 1 });
  for (const id of ['pdf-one', 'pdf-each', 'pdf-color', 'pdf-mono', 'pdf-all'])
    await expect(org.getByTestId(id)).toBeVisible();
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(org.getByTestId('org-export-toggle')).toHaveCount(0);
  await expect(org.getByTestId('pdf-run')).toBeInViewport({ ratio: 1 });
});

test(`${T}: panel – výkres sbalený, klik na kresbu ji na výkresu označí, dvojklik otevře pohled, stav zůstane`, async ({
  page,
}) => {
  await open(page, [1600, 900]);
  const tab = page.getByTestId('content-sheets');
  await expect(tab.getByTestId('placed-row')).toHaveCount(0);
  const block = tab.locator('.st-sheet', { has: page.getByTestId('sheet-row-D.1.1.06') });
  await block.getByTestId('sheet-toggle').click();
  await block.getByTestId('placed-row').nth(1).click();
  await expect(page.getByTestId('sheet-label')).toContainText('D.1.1.06');
  await expect(block.locator('.cl-row.on')).toHaveCount(2);
  await block.getByTestId('placed-more').first().click();
  await page.getByTestId('placed-show').click();
  await expect(block.locator('.cl-row.on').last()).toContainText('Řez A');
  await block.getByTestId('placed-row').first().dblclick();
  await expect(page.getByTestId('sheet-canvas')).toHaveCount(0);
  // Sbalení zůstane i po odchodu ze záložky (id ukázky jsou po načtení jiná, proto bez obnovení stránky).
  await page.getByTestId('ct-project').click();
  await page.getByTestId('ct-sheets').click();
  await expect(page.getByTestId('placed-row')).toHaveCount(2);
  // Nový výkres v panelu se otevře a název čeká v poli.
  await page.getByTestId('sheets-new-sheet').click();
  await expect(page.getByTestId('sheet-rename')).toBeFocused();
  await page.keyboard.type('Detaily');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('sheet-label')).toContainText('Detaily');
});
