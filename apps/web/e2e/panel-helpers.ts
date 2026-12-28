// Pravý panel se šesti sekcemi (revize rozhraní R6): cesty k tomu, co mělo do 28. 12. 2026 vlastní ikonu v liště.
import { expect, type Page } from './base.ts';

type LibraryTile = 'types' | 'materials' | 'appearances' | 'hatches' | 'library2d' | 'furniture';

/** Otevře sekci pravého panelu; otevřenou nechá být (druhý klik by ji zavřel). */
export async function openSection(
  page: Page,
  id: 'contents' | 'layers' | 'library' | 'info' | 'ai' | 'help',
) {
  const tab = page.getByTestId(`tab-${id}`);
  if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
  await expect(page.getByTestId('panel')).toBeVisible();
}

/** Knihovna › dlaždice. */
export async function openTile(page: Page, tile: LibraryTile) {
  await openSection(page, 'library');
  await page.getByTestId(`tab-${tile}`).click();
}

/** Knihovna › Typy › Otevřít Editor typů (dřív rovnou ikona Editor typů). */
export async function openTypeEditor(page: Page) {
  await openTile(page, 'types');
  await page.getByTestId('library-open-types').click();
}

/** Velké okno Knihovna: z dlaždice Nábytek, nebo Symboly 2D (dřív jedna ikona Knihovna). */
export async function openLibraryWindow(page: Page, tab: 'furniture' | 'symbols') {
  await openTile(page, tab === 'furniture' ? 'furniture' : 'library2d');
  await page.getByTestId(tab === 'furniture' ? 'library-furniture-window' : 'library-symbols-window').click();
  await expect(page.getByTestId('library')).toBeVisible();
}

/** Knihovna › Symboly 2D › Nakreslit nový ▾ › Symbol. */
export async function newSymbol2D(page: Page) {
  await openTile(page, 'library2d');
  await page.getByTestId('library-draw-new').click();
  await page.getByTestId('library2d-new').click();
}

/** Nápověda › Průvodní lekce (dřív tlačítko ? v horní liště). */
export async function openLesson(page: Page, id: string) {
  await openSection(page, 'help');
  await page.getByTestId(`lesson-${id}`).click();
}

/** Vrstvy: položka nabídky vedle výběru kombinace (uložit, přejmenovat, přepsat, smazat, nastavení). */
export async function comboMenu(page: Page, id: string) {
  await page.getByTestId('layer-combo-menu').click();
  await page.getByTestId(id).click();
}

/** Panel vedle výkresu i na malém okně (volba uživatele z tlačítka u nadpisu), otevřený na Obsahu; šířka v rem × 10. */
export async function panelBeside(page: Page, width?: number) {
  await page.addInitScript((w) => {
    localStorage.setItem('bim-light.side-panel', JSON.stringify({ v: 1, data: 'beside' }));
    if (w && !localStorage.getItem('bim-light.panels'))
      localStorage.setItem('bim-light.panels', JSON.stringify({ v: 1, data: { side: w } }));
  }, width);
}

/** Otevřením pohledu se vysunutý panel sám zavře; počká na to, ať další klik jde do výkresu. */
export const panelClosed = (page: Page) => expect(page.getByTestId('panel')).toHaveCount(0);
