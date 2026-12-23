// Společné kroky prohlížečových testů nábytku (přepínač nabytek zapnut natrvalo 2026-12-12; query = „&…“).
import { expect, type Page } from './base.ts';
import { CAB_PALETTE } from '../src/ui/cabinet-editor/palette-groups.ts';

export async function openFlag(page: Page, query = '') {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(query ? `./?${query.slice(1)}` : './');
  await page.waitForFunction(() => !!window.__bim);
}

/** Knihovna nábytku z palety C (R3: Nábytek přešel z horní lišty do palety, Předmět › Knihovna nábytku…). */
export async function openFurniture(page: Page) {
  // Předmět, nebo v nižším okně celá rodina Nábytek.
  const item = page.getByTestId('palette').getByTestId(/^pal-(tool-item|furniture)$/);
  // Paleta Nábytek je v okně půdorysu; z editoru skříně se nejdřív přepne na záložku podlaží.
  if (!(await item.isVisible())) await page.getByRole('tab', { name: '1.NP' }).click();
  await item.click();
  await page.getByTestId('pal-furniture-lib').click();
  await expect(page.getByTestId('furniture-menu-list')).toBeVisible();
}

/** Bod lokální soustavy čela skříně (x po čele, z od spodku, mm) na stránce – podle data-local plátna čela. */
export async function frontPoint(page: Page, x: number, z: number) {
  const main = page.getByTestId('cab-editor-main');
  await expect(main).toHaveAttribute('data-local', /\[/);
  const box = (await main.boundingBox())!;
  const [x0, y0, x1, y1] = JSON.parse((await main.getAttribute('data-local'))!) as number[];
  return { x: box.x + x0! + ((x1! - x0!) * x) / 1000, y: box.y + y0! + ((y1! - y0!) * z) / 1000 };
}

/**
 * Nástroj palety editoru skříně; v nízkém okně je sloučený, proto případně nejdřív otevře nabídku příbuzných
 * (Na plochu cab-face-* je vždy v nabídce).
 */
export async function tool(page: Page, id: string, modifiers: 'Shift'[] = []) {
  const button = page.getByTestId(id);
  if (!(await button.isVisible()))
    for (const g of CAB_PALETTE) {
      const face = (x: { id: string }) => x.id === 'tb-face-tool' && id.startsWith('cab-face-');
      const t = g.tools.find((x) => x.id === id || face(x) || x.family?.some((f) => f.id === id));
      if (!t) continue;
      const menu = page.getByTestId(`pal-${t.id}`);
      await ((await menu.isVisible()) ? menu : page.getByTestId(`pal-${g.id}`)).click();
    }
  await button.click({ modifiers });
}

/** Skupina levého panelu skříně (otevře ji, když otevřená není). */
export async function group(page: Page, g: string) {
  const row = page.getByTestId(`cp-row-${g}`);
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
}

/** Rozbalí oddíl panelu skříně (Upřesnit…, řádek Podrobností), když rozbalený není. */
export async function expand(page: Page, testid: string) {
  const b = page.getByTestId(testid);
  if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click();
}

/** Řádek skupiny Podrobnosti (fronts, profiles, bent…) rozbalený. */
export async function adv(page: Page, k: string) {
  await group(page, 'adv');
  await expand(page, `cp-adv-${k}`);
}

/** Položka nabídky Další ▾ v záhlaví editoru skříně. */
export async function more(page: Page, id: string) {
  await page.getByTestId('cab-editor-more').click();
  await page.getByTestId(id).click();
}
