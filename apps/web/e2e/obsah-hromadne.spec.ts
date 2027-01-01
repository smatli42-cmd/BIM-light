// Prohlížečový test: výběr víc řádků, hromadné úpravy (OB4) a Organizátor se seznamy panelu Obsah (OB5) podle
// docs/navrh-obsah.md; scéna obsah-dlouhy, opravdové klikání a tažení v šířce 1600 i 1024.
import { expect, test, type Page } from './base.ts';
import { uiSize } from './rozhrani-helpers.ts';
import { panelBeside } from './panel-helpers.ts';

const T = 'navrh-obsah';
const cut = 'Řez A – schodištěm';

async function open(page: Page, width: number) {
  await page.setViewportSize({ width, height: width > 1200 ? 900 : 768 });
  // V šířce 1024 stojí panel vedle výkresu až po volbě uživatele; hromadné úpravy s ním jdou stejně jako na velkém.
  await panelBeside(page);
  await page.goto('./?ukazka=obsah-dlouhy');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
}
const counts = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const inViews = [m.sections, m.roomElevations, m.views3d].flatMap((x) =>
      Object.values<{ inViews?: boolean }>(x).filter((v) => v.inViews),
    ).length;
    return {
      sheets: Object.keys(m.sheets).length,
      drawings: Object.values(m.sheets).reduce((n, s) => n + s.drawings.length, 0),
      views: inViews + Object.values(m.views).filter((v) => v.saved).length,
    };
  });
const undo = (page: Page) => page.keyboard.press('Control+z');
/** Co v seznamu přetéká vodorovně. */
const overflow = (page: Page, root: string) =>
  page
    .locator(root)
    .evaluateAll((lists) =>
      lists.flatMap((list) =>
        [list, ...list.querySelectorAll('.cl-name, .cl-meta, .cl-open, .cl-bulk, .cl-bar, .cl-scroll')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
          .map((e) => e.className),
      ),
    );

for (const width of [1600, 1024]) {
  test(`${T} 2.7 / OB4: v Projektu Vybrat, zařadit a na nový výkres; vrátí Zpět (${width})`, async ({
    page,
  }) => {
    await open(page, width);
    const start = await counts(page);
    await page.getByTestId('cl-pick-mode').click();
    await page.getByTestId('open-storey-1.NP').click();
    await page.getByTestId('open-storey-2.NP').click();
    await expect(page.getByTestId('cl-bulk')).toContainText('Vybráno 2');
    expect(await overflow(page, '.cl-list')).toEqual([]);
    await page.getByTestId('bulk-sheet').click();
    await page.getByTestId('cl-to-new').click();
    expect(await counts(page)).toEqual({
      sheets: start.sheets + 1,
      drawings: start.drawings + 2,
      views: start.views + 2,
    });
    await undo(page);
    expect(await counts(page)).toEqual(start);
    await page.getByTestId('bulk-in-views').click();
    expect((await counts(page)).views).toBe(start.views + 2);
    await expect(page.getByTestId('cl-footer')).toBeVisible();
  });

  test(`${T} 2.9 / OB5: Organizátor – klik vybere jeden, zaškrtnutí víc, tlačítko umístí (${width})`, async ({
    page,
  }) => {
    await open(page, width);
    await page.getByTestId('ct-sheets').click();
    await page.getByTestId('open-organizer').click();
    const org = page.getByTestId('organizer');
    const views = org.getByTestId('org-col-views');
    await views.getByTestId('cl-toggle-Řezy').click();
    await views.locator(`[data-name="${cut}"]`).click();
    await expect(org.getByTestId('org-place')).toHaveText('Umístit 1 pohled na nový výkres');
    await org.getByTestId('org-col-project').getByTestId('open-storey-1.NP').click();
    await expect(org.locator('.cl-row.picked')).toHaveCount(1);
    await views.locator('.cl-row', { hasText: cut }).getByTestId('view-check').click();
    await expect(org.getByTestId('org-place')).toHaveText('Umístit 2 pohledy na nový výkres');
    expect(await overflow(page, '.organizer .cl-list')).toEqual([]);
    // Názvy se nelámou po písmenech a tlačítko exportu je vidět bez posouvání.
    const narrow = await org
      .locator('.cl-head .cl-name')
      .evaluateAll((els) => els.map((e) => e.parentElement!.clientWidth).filter((w) => w < 100));
    expect(narrow).toEqual([]);
    if (width < 1440) await org.getByTestId('org-export-toggle').click();
    await expect(org.getByRole('button', { name: /^Exportovat/ })).toBeInViewport({ ratio: 1 });
    const start = await counts(page);
    await org.getByTestId('org-place').click();
    expect(await counts(page)).toEqual({
      sheets: start.sheets + 1,
      drawings: start.drawings + 2,
      views: start.views + 1,
    });
    // × jsou pod sebou v jednom sloupci.
    const xs = await views
      .getByTestId('cl-remove')
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().right)));
    expect(xs.length).toBeGreaterThan(2);
    expect(new Set(xs).size).toBe(1);
    // Nový výkres nabízí název k přepsání (OB6): první Esc nechá výchozí, druhý zavře okno.
    await expect(org.getByTestId('sheet-rename')).toBeFocused();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(org).toHaveCount(0);
  });

  test(`${T} 2.9 / OB5: tažení na výkres, do složky Pohledů a celý kus (${width})`, async ({ page }) => {
    await open(page, width);
    await page.getByTestId('ct-sheets').click();
    await page.getByTestId('open-organizer').click();
    const org = page.getByTestId('organizer');
    const [project, views] = [org.getByTestId('org-col-project'), org.getByTestId('org-col-views')];
    const start = await counts(page);
    // Podlaží do složky Pohledů.
    await project.getByTestId('open-storey-2.NP').dragTo(views.getByTestId('cl-toggle-Situace'));
    expect((await counts(page)).views).toBe(start.views + 1);
    const items = () =>
      page.evaluate(
        () =>
          Object.values(window.__bim!.model().viewFolders).find((f) => f.name === 'Situace')?.items.length,
      );
    expect(await items()).toBe(3);
    // Celý kus za hlavičku na existující výkres.
    const before = await counts(page);
    await project
      .getByTestId('piece-group-N03 Jídelní lavice')
      .dragTo(org.getByTestId('sheet-tree').locator('[data-testid^="sheet-row-"]').first());
    const after = await counts(page);
    expect(after.sheets).toBe(before.sheets);
    expect(after.drawings).toBeGreaterThan(before.drawings + 1);
    // Dva vybrané pohledy do prázdna = jeden nový výkres.
    await views.getByTestId('cl-toggle-Řezy').click();
    const rows = views.getByTestId('cl-toggle-Řezy').locator('xpath=ancestor::section[1]').locator('.cl-row');
    await rows.nth(0).getByTestId('view-check').click();
    await rows.nth(1).getByTestId('view-check').click();
    await rows
      .nth(1)
      .locator('.cl-open')
      .dragTo(org.getByTestId('sheet-tree').locator('[data-testid^="sheet-folder-"]').first());
    const end = await counts(page);
    expect([end.sheets, end.drawings]).toEqual([after.sheets + 1, after.drawings + 2]);
    await expect(org.locator('[data-drop]')).toHaveCount(0);
    // Zkušební stavby 5-13: prázdná plocha pod seznamem tažení nepřijala, ač ji slibuje nápověda v hlavičce.
    // Od OB6 je pod seznamem stálý pruh, i když je seznam delší než sloupec.
    const column = org.getByTestId('org-col-sheets');
    const box = (await column.boundingBox())!;
    await rows
      .nth(1)
      .locator('.cl-open')
      .dragTo(column, { targetPosition: { x: 100, y: box.height - 16 } });
    expect((await counts(page)).sheets).toBe(end.sheets + 1);
  });
}

test(`${T} 2.9 / OB5: dvojklik přejmenuje, × odebere, hledání platí pro oba sloupce, Otevřít okno zavře`, async ({
  page,
}) => {
  await open(page, 1600);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const views = org.getByTestId('org-col-views');
  await views.getByTestId('cl-search').fill('schodištěm');
  await expect(org.getByTestId('org-col-project').getByTestId('cl-search')).toHaveValue('schodištěm');
  await views.locator(`[data-name="${cut}"]`).dblclick();
  await views.getByTestId('cl-rename-input').fill('Řez A – schodištěm a halou');
  await page.keyboard.press('Enter');
  const row = views.locator('.cl-row', { hasText: 'Řez A – schodištěm a halou' });
  // Celý kus: klik ho vybere, dvojklik přejmenuje.
  await views.getByTestId('cl-search').fill('');
  const piece = org.getByTestId('org-col-project').getByTestId('piece-group-N03 Jídelní lavice');
  await piece.click();
  await expect(org.getByTestId('org-place')).toHaveText('Umístit 5 pohledů na nový výkres');
  await piece.dblclick();
  await org.getByTestId('cl-rename-group').fill('N03 Lavice u stolu');
  await page.keyboard.press('Enter');
  await expect(
    org.getByTestId('org-col-project').getByTestId('piece-group-N03 Lavice u stolu'),
  ).toBeVisible();
  await views.getByTestId('cl-search').fill('schodištěm');
  const n = (await counts(page)).views;
  await row.getByTestId('cl-remove').click();
  expect((await counts(page)).views).toBe(n - 1);
  await undo(page);
  await row.getByTestId('row-more').click();
  await page.getByTestId('cl-open').click();
  await expect(org).toHaveCount(0);
  await expect(page.getByTestId('cl-footer').or(page.getByTestId('content-sheets'))).toBeVisible();
});

test(`${T} 2.9 / OB5: Pohledy jsou nejširší a údaje vpravo mají jen názvy do dvou řádků (nález koordinátora 27. 12.)`, async ({
  page,
}) => {
  await open(page, 1600);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('open-organizer').click();
  const views = page.getByTestId('organizer').getByTestId('org-col-views');
  await views.getByTestId('cl-toggle-Řezy').click();
  const row = views.locator('.cl-open', { hasText: 'Řez C – přístavbou a terasou' });
  const [name, meta] = [row.locator('.cl-name'), row.locator('.cl-meta')];
  for (const [width, beside] of [
    [1600, true],
    [1366, true],
    [1024, false],
  ] as const) {
    await page.setViewportSize({ width, height: 768 });
    const cols = await page
      .locator('.organizer .org-col')
      .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
    expect(cols[1], `${width}: Pohledy proti ostatním sloupcům`).toBe(Math.max(...cols));
    const [n, m] = [(await name.boundingBox())!, (await meta.boundingBox())!];
    expect(n.height, `${width}: nejvýš dva řádky`).toBeLessThan(50);
    expect(m.x > n.x + n.width - 1, `${width}: měřítko vpravo`).toBe(beside);
  }
});

for (const size of ['medium', 'xlarge'] as const)
  test(`${T} 2.9 / OB5: tlačítko exportu je v Organizátoru celé vidět i s největším písmem (${size})`, async ({
    page,
  }) => {
    await open(page, 1600);
    await uiSize(page, size);
    // Širší písmo než ve Windows, jako na Linuxu v CI.
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em }' });
    await page.getByTestId('ct-sheets').click();
    await page.getByTestId('open-organizer').click();
    const org = page.getByTestId('organizer');
    for (const [width, height] of [
      [1600, 900],
      [1366, 768],
      [1024, 768],
    ] as const) {
      await page.setViewportSize({ width, height });
      // Pod 1440 px je Export sbalený pod nadpisem (OB6).
      const closed = org.locator('[data-testid="org-export-toggle"][aria-expanded="false"]');
      if (await closed.count()) await closed.click();
      await expect(org.getByTestId('pdf-run'), `${width}`).toBeInViewport({ ratio: 1 });
      // Výkresy nad ním mají pořád místo aspoň na dva řádky.
      const tree = await org.getByTestId('org-col-sheets').boundingBox();
      expect(tree!.height, `${width}: Výkresy`).toBeGreaterThan(80);
    }
  });
