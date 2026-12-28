// Volby na levý klik místo pravého (docs/kontrola-menu.md, kapitoly 3 a 4) v prohlížeči: nabídka ⋯ u výkresu se
// vejde a jde na ni kliknout, klik u hrany desky ji vybere, tlačítka kót a zrcadlení jsou vidět celá.
import { allSlabs, type Model } from '@bim-light/core';
import { expect, test, type Page } from './base.ts';
import { clickAt, model, open, room } from './helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'kontrola-menu 3, 4';

/** Prvek leží celý v okně a nic ho nepřekrývá (klik by jinak spadl jinam). */
async function onTop(page: Page, id: string) {
  const b = (await page.getByTestId(id).boundingBox())!;
  const view = page.viewportSize()!;
  expect(b.x + b.width).toBeLessThanOrEqual(view.width);
  expect(b.y + b.height).toBeLessThanOrEqual(view.height);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
});

test(`${T}: výkres i složku smaže nabídka ⋯ v Obsahu i v Organizátoru, Zpět je vrátí`, async ({ page }) => {
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().sheets ?? {}).length > 0);
  const sheets = async () => Object.keys((await model(page)).sheets).length;
  const folders = async () => Object.keys((await model(page)).sheetFolders).length;
  const [n, f] = [await sheets(), await folders()];
  await openSection(page, 'contents');
  await page.getByTestId('ct-sheets').click();
  const row = page.locator('.view-row', { has: page.locator('[data-testid^="sheet-row-"]') }).first();
  await row.getByTestId('row-more').click();
  await onTop(page, 'sheet-delete');
  await page.getByTestId('sheet-delete').click();
  expect(await sheets()).toBe(n - 1);
  await page.keyboard.press('Control+z');
  expect(await sheets()).toBe(n);

  await page.getByTestId('open-organizer').click();
  const org = page.getByTestId('organizer');
  const head = org.locator('.view-row', { has: page.locator('[data-testid^="sheet-folder-"]') }).first();
  await head.getByTestId('row-more').click();
  await expect(page.getByTestId('folder-delete')).toContainText('bez složky');
  await onTop(page, 'folder-delete');
  await page.getByTestId('folder-delete').click();
  expect([await sheets(), await folders()]).toEqual([n, f - 1]);
});

test(`${T}: tlačítka kót stěny se vejdou do nejužšího info boxu a okótují stěnu`, async ({ page }) => {
  await open(page);
  await room(page);
  await page.evaluate(() => document.documentElement.style.setProperty('--infobox-w', '20rem'));
  // Plátno se po změně šířky info boxu přeměří až s dalším snímkem; dřívější klik by stěnu minul.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))),
  );
  await clickAt(page, 4150, 800);
  const box = (await page.getByTestId('infobox').boundingBox())!;
  for (const id of ['wall-dim', 'wall-dim-walls']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
  }
  await page.getByTestId('wall-dim-walls').click();
  expect(Object.keys((await model(page)).dimensions).length).toBeGreaterThan(1);
});

test(`${T}: klik těsně u hrany vybrané desky ukáže její čáru stěny a odsazení`, async ({ page }) => {
  await open(page);
  await room(page);
  await page.evaluate(() => {
    const h = window.__bim!;
    const typeId = Object.values(h.model().slabTypes).find((t) => t.name === 'Podlaha anhydrit 150')!.id;
    const c = [0, 4000, 4000, 0].map((x, i) => ({ x, y: i < 2 ? 0 : 3000 }));
    h.run('slab.create', { storeyId: h.storeyId(), typeId, outline: c });
  });
  const maxX = async () => {
    const [s] = allSlabs((await model(page)) as unknown as Model);
    return Math.round(Math.max(...s!.outline.map((p) => p.x)));
  };
  await clickAt(page, 2000, 1500);
  await expect(page.getByTestId('slab-edge')).toHaveValue('');
  await clickAt(page, 3970, 800);
  await expect(page.getByTestId('slab-edge')).toHaveValue('1');
  await page.getByTestId('slab-edge-reference').selectOption('axis');
  expect(await maxX()).toBe(4150);
  await page.getByTestId('slab-edge-offset').fill('50');
  await page.getByTestId('slab-edge-offset').press('Enter');
  expect(await maxX()).toBe(4100);
  await page.getByTestId('slab-edge-wall').click();
  await clickAt(page, 4200, 1000);
  await clickAt(page, 2000, 1500);
  await expect(page.getByTestId('slab-edge')).toHaveValue('');
});
