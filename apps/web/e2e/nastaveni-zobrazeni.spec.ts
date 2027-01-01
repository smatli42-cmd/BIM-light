// Prohlížečové testy: okno Nastavení zobrazení – první podoba (návrh nastavení zobrazení 4, etapa NZ1; scéna
// ?ukazka=nastaveni-zobrazeni). Okno se generuje z katalogu jádra; změna je příkaz display.setItems nebo
// display.setLineMeanings, Ctrl+Z ji vrátí a výkres se hned překreslí.
import { expect, test, type Page } from './base.ts';
import { comboMenu, openSection } from './panel-helpers.ts';

interface Row {
  key: string;
  visible: boolean;
  pen?: number | string;
  lineType?: string;
  modified: boolean;
}
interface Table {
  meanings: Row[];
  items: Row[];
}

const table = (page: Page, style: string) =>
  page.evaluate((name) => {
    const b = window.__bim!;
    const s = Object.values(b.model().display.styles).find((x) => x.name === name)!;
    return b.query('display.items', { styleId: s.id }) as Table;
  }, style);
const item = async (page: Page, style: string, key: string) =>
  (await table(page, style)).items.find((i) => i.key === key)!;
const meaning = async (page: Page, style: string, key: string) =>
  (await table(page, style)).meanings.find((i) => i.key === key)!;

async function open(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=nastaveni-zobrazeni');
  await page.waitForFunction(() => Object.keys(window.__bim?.model().elements ?? {}).length > 0);
  await page.getByTestId('view-more').click();
  await page.getByTestId('display-settings-open').click();
  await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
}

test.describe('návrh nastavení zobrazení 4: okno Nastavení zobrazení', () => {
  test('návrh nastavení zobrazení 4: významy čar – styly vedle sebe, tečka u upraveného, změna pera a Obnovit výchozí', async ({
    page,
  }) => {
    await open(page);
    // Scéna: Studie má čáry nad řezem perem 2 (upraveno), Projekt bere tabulku projektu (pero 5).
    const studie = page.getByTestId('ds-cell-above-Studie');
    await expect(studie.getByTestId('ds-modified')).toBeVisible();
    await expect(page.getByTestId('ds-cell-above-Projekt').getByTestId('ds-modified')).toHaveCount(0);
    await page.getByTestId('ds-cell-above-Projekt').click();
    await expect(page.getByTestId('ds-why')).toContainText('význam čáry Nad rovinou řezu');
    await page.getByTestId('ds-pen').selectOption('3');
    expect(await meaning(page, 'Projekt', 'above')).toMatchObject({ pen: 3, modified: true });
    expect((await meaning(page, 'Studie', 'above')).pen).toBe(2);
    await expect(page.getByTestId('ds-why')).toContainText('patro 2');
    await page.getByTestId('ds-reset-cell').click();
    expect(await meaning(page, 'Projekt', 'above')).toMatchObject({ pen: 5, modified: false });
  });

  test('návrh nastavení zobrazení 4: položka ve stylu – skrýt, typ čáry; výkres se změní a Ctrl+Z vrátí', async ({
    page,
  }) => {
    await open(page);
    // Pilíř s dolní hranou 1 500 mm je celý nad rovinou řezu: jeho položka „nad rovinou řezu“ v pohledu.
    const above = () =>
      page.evaluate(() => {
        const b = window.__bim!;
        const pillar = Object.values(b.model().elements).find(
          (e) => e.category === 'wall' && e.height.baseOffset === 1500,
        )!;
        const g = b.query('element.graphics', { elementId: pillar.id, viewId: b.viewId() }) as {
          items: { key: string; visible: boolean; lineType: string }[];
        };
        return g.items.find((i) => i.key === 'wall.above')!;
      });
    await page.getByTestId('ds-group-Stěny').click();
    await expect(page.getByTestId('ds-row-wall.above')).toBeVisible();
    expect(await above()).toMatchObject({ visible: true, lineType: 'dash-double-dot-fine' });
    await page.getByTestId('ds-cell-wall.above-Studie').click();
    await page.getByTestId('ds-line-type').click();
    await page.getByTestId('ds-line-type-opt-dashed').click();
    expect(await item(page, 'Studie', 'wall.above')).toMatchObject({ lineType: 'dashed', modified: true });
    expect((await item(page, 'Projekt', 'wall.above')).lineType).toBe('dash-double-dot-fine');
    await page.getByTestId('ds-visible').uncheck();
    expect(await above()).toMatchObject({ visible: false, lineType: 'dashed' });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    expect((await above()).visible).toBe(true);
    await page.getByTestId('view-more').click();
    await page.getByTestId('display-settings-open').click();
    await page.getByTestId('ds-cell-wall.above-Studie').click();
    await page.getByTestId('ds-visible').uncheck();
    await expect(page.getByTestId('ds-cell-wall.above-Studie')).toContainText('skryto');
    await page.getByTestId('ds-reset-group-Studie').click();
    expect(await item(page, 'Studie', 'wall.above')).toMatchObject({ visible: true, modified: false });
    expect(await above()).toMatchObject({ visible: true, lineType: 'dash-double-dot-fine' });
  });

  test('návrh nastavení zobrazení 4: položka bez čáry má jen viditelnost; sloupec Tento pohled = místní úprava', async ({
    page,
  }) => {
    await open(page);
    await page.getByTestId('ds-group-Okna').click();
    await page.getByTestId('ds-mode-view').check();
    await page.getByTestId('ds-cell-window.planHardware-Tento pohled').click();
    await expect(page.getByTestId('ds-pen')).toHaveCount(0);
    await page.getByTestId('ds-visible').check();
    await expect(page.getByTestId('style-state')).toHaveText(/sada: Studie \(upraveno\)$/);
    const local = await page.evaluate(() => Object.values(window.__bim!.model().views)[0]!.local.items);
    expect(local).toEqual({ 'window.planHardware': { visible: true } });
    // Z panelu Vrstvy se do okna dostaneš tlačítkem Nastavení zobrazení… (H1b: volby co je vidět jsou jen tady).
    await page.getByTestId('display-settings-close').click();
    await openSection(page, 'layers');
    await expect(page.getByTestId('drawing-parts')).toHaveCount(0);
    await comboMenu(page, 'layers-display-settings');
    await expect(page.getByTestId('display-settings-dialog')).toBeVisible();
  });
});
