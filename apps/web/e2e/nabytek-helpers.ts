// Společné kroky prohlížečových testů nábytku (přepínač nabytek zapnut natrvalo 2026-12-12; query = „&…“).
import { cabinetFootprint } from '@bim-light/core';
import { expect, type Page } from './base.ts';
import { model, px } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

export async function openFlag(page: Page, query = '') {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(query ? `./?${query.slice(1)}` : './');
  await page.waitForFunction(() => !!window.__bim);
}

/** Klikne v půdorysu do první skříně projektu, ať je výkres jakkoli široký, a otevře její editor. */
export async function openFirstCabinet(page: Page) {
  const m = await model(page);
  // Čtvrtina úhlopříčky, ne střed: středem skříně v ukázce vede hřeben střechy a klik by vybral ji.
  const [a, , c] = cabinetFootprint(m, Object.values(m.cabinets)[0]!);
  const at = await px(page, a!.x + (c!.x - a!.x) / 4, a!.y + (c!.y - a!.y) / 4);
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('cabinet-open-editor').click();
}

/** Přehled Nový kus nábytku (paleta Nábytek); z editoru skříně se nejdřív přepne na záložku podlaží. */
export async function openNew(page: Page) {
  const pal = page.getByTestId('palette');
  if (!(await pal.isVisible())) await page.getByRole('tab', { name: '1.NP' }).click();
  await palTool(page, 'newFurniture');
  await expect(page.getByTestId('cabinet-new-menu')).toBeVisible();
}

/** Nástroj Předmět s rozbaleným výběrem šablony, typu, natočení a osazení. */
export async function openNewItem(page: Page) {
  await palTool(page, 'item');
  await expand(page, 'cm-new-item-more');
}

/** Vybraný předmět: řádek Typ a šablona (typ, sezení, značka, osazení). */
export async function openItemType(page: Page) {
  await page.getByTestId('cm-item-vse').click();
}

/** Bod lokální soustavy čela skříně (x po čele, z od spodku, mm) na stránce – podle data-local plátna čela. */
export async function frontPoint(page: Page, x: number, z: number) {
  const main = page.getByTestId('cab-editor-main');
  await expect(main).toHaveAttribute('data-local', /\[/);
  const box = (await main.boundingBox())!;
  const [x0, y0, x1, y1] = JSON.parse((await main.getAttribute('data-local'))!) as number[];
  return { x: box.x + x0! + ((x1! - x0!) * x) / 1000, y: box.y + y0! + ((y1! - y0!) * z) / 1000 };
}

export async function tool(page: Page, id: string, modifiers: 'Shift'[] = []) {
  await page.getByTestId(id).click({ modifiers });
}

/** Záložka Přidat levého panelu, otevřená skupina (vnitrek, cela, vzhled, uchytky, desky…). */
export async function addGroup(page: Page, g: string) {
  await page.getByTestId('cm-tab-pridat').click();
  const tile = page.getByTestId(`cm-group-${g}`);
  if (!(await tile.isVisible())) await page.getByTestId('cm-back').click();
  await tile.click();
}

/** Obrázek funkce ze skupiny záložky Přidat. */
export async function addFn(page: Page, g: string, fn: string) {
  await addGroup(page, g);
  await page.getByTestId('cm-page').getByTestId(`cm-fn-${fn}`).click();
}

/** Zaměřovač „Umístit myší“ na obrázku: zapne nástroj, který čeká na klik do kresby (samotný obrázek vkládá hned). */
export async function placeFn(page: Page, g: string, fn: string) {
  await addGroup(page, g);
  await page.getByTestId('cm-page').getByTestId(`cm-place-${fn}`).click();
}

/** Řádek záložky Nastavit celého kusu (materialy, poloha, vykres, vypisy, zamky, ulozit). */
export async function setRow(page: Page, row: string) {
  await page.getByTestId('cm-tab-nastavit').click();
  await page.getByTestId(`cm-set-${row}`).click();
}

/** Rozbalí oddíl panelu skříně (Upřesnit…, Typ a šablona…), když rozbalený není. */
export async function expand(page: Page, testid: string) {
  const b = page.getByTestId(testid);
  if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click();
}

/** Položka nabídky Další ▾ v záhlaví editoru skříně. */
export async function more(page: Page, id: string) {
  await page.getByTestId('cab-editor-more').click();
  await page.getByTestId(id).click();
}
