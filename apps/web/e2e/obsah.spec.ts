import { expect, test } from './base.ts';
import { model, open, selection, wall } from './helpers.ts';
import { pickSet } from './rozhrani-helpers.ts';
import { filterSet, newView, viewGroup } from './contents-helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('koncepce-rozhrani / 4: Obsah, uložené pohledy a sady', () => {
  test('koncepce-rozhrani / 4: Nový pohled z pracovního okna, přepnutí sady ho nezmění, filtr sady ho skryje', async ({
    page,
  }) => {
    await page.getByTestId('ct-views').click();
    await newView(page, 'from-window');
    await page.getByTestId('cl-rename-input').press('Enter');
    await expect(page.getByTestId('saved-view')).toHaveCount(1);
    const views = Object.values((await model(page)).views);
    const saved = views.find((v) => v.saved)!;
    expect(saved.name).toBe('Půdorys 1.NP');
    // Lišta patří oknu (2027-01-01), proto nejdřív zpět do pracovního okna. Přepnutí sady: pracovní okno dostane
    // sadu Projekt, uložený pohled (Studie) zůstane; ve „Všech sadách“ je
    // vidět dál (návrh ovládání pohledů, PO2), filtr sady Projekt ho skryje.
    await page.getByTestId('back-to-working').click();
    await pickSet(page, 'Projekt');
    const after = (await model(page)).views;
    expect(after[saved.id]!.styleId).toBe(saved.styleId);
    expect(Object.values(after).find((v) => !v.saved)!.styleId).not.toBe(saved.styleId);
    await expect(page.getByTestId('saved-view')).toHaveCount(1);
    await filterSet(page, 'Projekt');
    await expect(page.getByTestId('saved-view')).toHaveCount(0);
    await filterSet(page, 'Studie');
    await expect(page.getByTestId('saved-view')).toHaveCount(1);
  });

  test('koncepce-rozhrani / 4: nastavení pohledu – přejmenovat, měřítko, smazat', async ({ page }) => {
    await page.getByTestId('ct-views').click();
    await newView(page, 'from-window');
    await page.getByTestId('cl-rename-input').press('Enter');
    await viewGroup(page, 'Nastavení pohledu');
    const name = page.getByTestId('vs-name');
    await name.fill('DSP půdorys');
    await name.press('Enter');
    await page.getByTestId('view-scale').selectOption('50');
    const v = Object.values((await model(page)).views).find((x) => x.saved)!;
    expect([v.name, v.scale]).toEqual(['DSP půdorys', 50]);
    await page.getByTestId('vs-delete').click();
    expect(Object.values((await model(page)).views).filter((x) => x.saved)).toHaveLength(0);
  });

  test('koncepce-rozhrani / 2 B: Najít a vybrat – stěny podle typu přidá do výběru', async ({ page }) => {
    const a = await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await wall(page, { x: 0, y: 2000 }, { x: 4000, y: 2000 });
    await page.getByTestId('find-open').click();
    await page.getByTestId('find-cat-wall').click();
    await expect(page.getByTestId('find-count')).toContainText('2');
    await page.getByTestId('find-thickness-min').fill('1000');
    await expect(page.getByTestId('find-count')).toContainText('0');
    await page.getByTestId('find-clear').click();
    await page.getByTestId('find-idContains').fill(a.slice(0, 10));
    await page.getByTestId('find-replace').click();
    expect((await selection(page)).walls).toEqual([a]);
  });
});
