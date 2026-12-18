// Prohlížečové testy kroku 4 (katalog pohledů, „První pískoviště“: testy; jednoduché ovládání).
import { expect, test, type Page } from './base.ts';
import { clickAt, dims, model, open, selection, wall } from './helpers.ts';
import { openGroup, pickSet } from './rozhrani-helpers.ts';

test.beforeEach(async ({ page }) => {
  await open(page);
});

/** Kóta mezi dvěma rovnoběžnými stěnami nástrojem Kóta (jde do aktivní skupiny pohledu). */
async function dimension(page: Page) {
  await wall(page, { x: 0, y: 0 }, { x: 0, y: 3000 });
  await wall(page, { x: 2000, y: 0 }, { x: 2000, y: 3000 });
  await page.keyboard.press('d');
  await clickAt(page, 0, 1500);
  await clickAt(page, 2000, 1500);
  await clickAt(page, 1000, 3600);
  await page.keyboard.press('Escape');
}

const visibleDims = (page: Page) => page.evaluate(() => window.__bim!.perms().length);

test.describe('katalog-pohledy / krok 4: zobrazení v aplikaci', () => {
  test('přepínač stylu jedním klikem; přepnutí nemění model ani kóty', async ({ page }) => {
    await dimension(page);
    const before = JSON.stringify({ e: (await model(page)).elements, d: await dims(page) });
    await expect(page.getByTestId('style-state')).toHaveText('styl: Studie');
    await pickSet(page, 'Projekt');
    await expect(page.getByTestId('style-state')).toHaveText('styl: Projekt');
    const after = JSON.stringify({ e: (await model(page)).elements, d: await dims(page) });
    expect(after).toBe(before);
  });

  test('kóta vytvořená ve Studii je v Projektu skrytá a po návratu beze změny', async ({ page }) => {
    await dimension(page);
    expect(await visibleDims(page)).toBe(1);
    const d0 = await dims(page);
    await pickSet(page, 'Projekt');
    expect(await visibleDims(page)).toBe(0);
    await pickSet(page, 'Studie');
    expect(await visibleDims(page)).toBe(1);
    expect(await dims(page)).toEqual(d0);
  });

  test('panel Vrstvy: oko skryje stěny, styl je „upraveno“, Vrátit úpravy zruší', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await page.getByTestId('tab-layers').click();
    await page.getByTestId('layer-Stěny a sloupy').getByTestId('layer-eye').click();
    await page.getByTestId('layer-Stěny a sloupy').getByTestId('layer-mode-hidden').click();
    await expect(page.getByTestId('style-state')).toHaveText('styl: Studie (upraveno)');
    await clickAt(page, 2000, 150);
    expect((await selection(page)).walls).toEqual([]);
    await pickSet(page, 'reset');
    await expect(page.getByTestId('style-state')).toHaveText('styl: Studie');
  });

  test('pokyn uživatele 2026-11-30 / H1b: co je vidět u oken a dveří (Vrstvy › Nastavení zobrazení), změna = upraveno, × zruší', async ({
    page,
  }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await page.getByTestId('tab-layers').click();
    await page.getByTestId('layers-display-settings').click();
    await page.getByTestId('ds-group-Okna').click();
    await page.getByTestId('ds-mode-view').check();
    await page.getByTestId('ds-cell-window.planHardware-Tento pohled').click();
    await page.getByTestId('ds-visible').check();
    await expect(page.getByTestId('style-state')).toHaveText('styl: Studie (upraveno)');
    const view = Object.values((await model(page)).views)[0]!;
    expect(view.local.items).toEqual({ 'window.planHardware': { visible: true } });
    await page.getByTestId('display-settings-close').click();
    await pickSet(page, 'reset');
    expect(Object.values((await model(page)).views)[0]!.local.items).toBeUndefined();
  });

  test('zamčená vrstva nejde vybrat', async ({ page }) => {
    await wall(page, { x: 0, y: 0 }, { x: 4000, y: 0 });
    await page.getByTestId('tab-layers').click();
    await page.getByTestId('layer-Stěny a sloupy').getByTestId('layer-lock').click();
    await clickAt(page, 2000, 150);
    expect((await selection(page)).walls).toEqual([]);
  });

  test('Uložit jako styl: nový styl v přepínači, pohled ho používá a není „upraveno“', async ({ page }) => {
    await page.getByTestId('tab-layers').click();
    await page.getByTestId('layer-Stěny a sloupy').getByTestId('layer-lock').click();
    // H1b: z panelu Vrstvy se ukládá kombinace; nový styl z pohledu v Nastavení zobrazení › Tento pohled.
    await page.getByTestId('layers-display-settings').click();
    await page.getByTestId('ds-group-Okna').click();
    await page.getByTestId('ds-mode-view').check();
    page.once('dialog', (d) => d.accept('Studie zamčená'));
    await page.getByTestId('ds-col-more-Tento pohled').click();
    await page.getByTestId('ds-col-action-save-as').click();
    await page.getByTestId('display-settings-close').click();
    await page.getByTestId('set-open').click();
    await expect(page.getByTestId('style-Studie zamčená')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('style-state')).toHaveText('styl: Studie zamčená');
  });

  test('nový pohled: podlaží + styl + měřítko (výchozí ze stylu), přepne se na něj', async ({ page }) => {
    // Obsah › Pohledy › Nový prázdný půdorys… (ikona v hlavičce okna dělá kopii okna, návrh ovládání pohledů 1).
    await page.getByTestId('ct-views').click();
    await page.getByTestId('view-new-blank').click();
    await page.getByTestId('new-view-style').selectOption({ label: 'Projekt' });
    await expect(page.getByTestId('new-view-scale')).toHaveValue('50');
    await page.getByTestId('new-view-create').click();
    // Nový pohled je uložený pohled (koncepce rozhraní, část 4): stav ukáže jeho název a styl.
    await expect(page.getByTestId('style-state')).toContainText('styl: Projekt');
    // Pruh záložek (revize R2): otevřená záložka je nový uložený pohled.
    expect(await page.evaluate(() => window.__bim!.model().views[window.__bim!.viewId()]!.saved)).toBe(true);
    await expect(page.getByTestId('view-scale')).toHaveValue('50');
  });

  test('připomínka uživatele 2026-12-12: vlastní měřítko 1 : 15 a 1:25 v nabídce; Zpět vrátí původní', async ({
    page,
  }) => {
    const scale = async () => Object.values((await model(page)).views)[0]?.scale;
    await page.getByTestId('view-scale').selectOption('25');
    expect(await scale()).toBe(25);
    await page.getByTestId('view-scale').selectOption('custom');
    await page.getByTestId('view-scale-custom').fill('15');
    await page.getByTestId('view-scale-custom').press('Enter');
    await expect(page.getByTestId('view-scale')).toHaveValue('15');
    expect(await scale()).toBe(15);
    await page.getByTestId('undo').click();
    await expect(page.getByTestId('view-scale')).toHaveValue('25');
  });

  test('změna měřítka a aktivní skupina anotací: nová kóta jde do zvolené skupiny', async ({ page }) => {
    await page.getByTestId('view-scale').selectOption('200');
    const m = await model(page);
    expect(Object.values(m.views)[0]?.scale).toBe(200);
    const dsp = Object.values(m.display.layers).find((l) => l.name === 'Kóty a popisky – DSP a PPS')!;
    // „Kóty do“ je v info boxu, skupina Vrstvy a kóty (revize rozhraní R5).
    await openGroup(page, 'vrst');
    await page.getByTestId('ib-annotation-group').selectOption(dsp.id);
    await dimension(page);
    expect((await dims(page))[0]?.annotationLayerId).toBe(dsp.id);
  });
});
