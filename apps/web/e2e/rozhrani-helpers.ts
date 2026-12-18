// Pomocníci e2e pro horní lištu a řádek příkazů (revize rozhraní R2 + R4): sada, nastavení a nástroj z řádku
// příkazů – nástroj schovaný pod ▾ se vybere z nabídky svého tlačítka.
import { expect, type Page } from './base.ts';
import { ROW_GROUPS } from '../src/ui/layout/command-row-defs.ts';
import { MODEL_SET } from '../src/ui/palette/main-sets.ts';

/** Sada ▾ › sada zobrazení (dřív segment přepínače sad v horní liště). */
export async function pickSet(page: Page, name: string) {
  await page.getByTestId('set-open').click();
  await page.getByTestId(`style-${name}`).click();
}

/** Nastavení ▾ › položka (motiv, velikost rozhraní, Obnovit rozhraní…). */
export async function settingsPick(page: Page, testid: string) {
  await page.getByTestId('settings-open').click();
  await page.getByTestId(testid).click();
}

/** Velikost rozhraní z nabídky Nastavení (small / medium / large / xlarge…). */
export const uiSize = (page: Page, id: string) => settingsPick(page, `ui-size-${id}`);

/** Nástroj z řádku příkazů: přímé tlačítko, nebo položka nabídky tlačítka s ▾. */
export async function pickTool(page: Page, tool: string) {
  for (const g of ROW_GROUPS)
    for (const b of g.buttons) {
      if (!b.menu && b.tool === tool) return page.getByTestId(`cmd-${tool}`).click();
      if (b.menu?.some((m) => m.tool === tool)) {
        await page.getByTestId(`cmd-${b.tool}`).click();
        return page.getByTestId(`cmd-item-${tool}`).click();
      }
    }
  throw new Error(`nástroj ${tool} není v řádku příkazů`);
}

/** Zvolená velikost rozhraní (zaškrtnutá položka v nabídce Nastavení); nabídku zase zavře. */
export async function uiSizeNow(page: Page): Promise<string> {
  await page.getByTestId('settings-open').click();
  const id = await page.locator('[data-testid^="ui-size-"][aria-checked="true"]').getAttribute('data-testid');
  await page.keyboard.press('Escape');
  return (id ?? '').replace('ui-size-', '');
}

/** Rodina palety C, ve které je nástroj razítka (StampPalette.tsx, DRAW_FAMILIES); ostatní stojí samostatně. */
const STAMP_FAMILY: Record<string, string> = { line: 'line', rect: 'rect', hatch: 'hatch' };

/**
 * Nástroj palety razítka (R3, paleta C): v nižším okně je sloučený do rodiny (Čára, Obdélník, Šrafa) nebo
 * celá skupina Kreslit pod jedním tlačítkem – pak se nejdřív otevře nabídka.
 */
export async function stampTool(page: Page, key: string) {
  const button = page.getByTestId(`title-block-tool-${key}`);
  const fam = STAMP_FAMILY[key];
  if (fam && !(await button.isVisible())) {
    const menu = page.getByTestId(`pal-${fam}`);
    await ((await menu.isVisible()) ? menu : page.getByTestId('pal-draw')).click();
  }
  await button.click();
}

/**
 * Nástroj hlavní palety C (R3): tlačítko, a když je schované v nabídce nástroje (Kóta, Předmět), v rodině
 * nebo ve sbalené skupině, nejdřív se otevře nejbližší viditelná nabídka, která ho obsahuje.
 */
export async function palTool(page: Page, tool: string) {
  const pal = page.getByTestId('palette');
  const id = `tool-${tool}`;
  const direct = pal.getByTestId(id);
  if (await direct.isVisible()) return direct.click();
  for (const g of MODEL_SET.groups)
    for (const x of g.tools) {
      const members = x.family ?? [x];
      const withMenu = members.filter((m) => m.menu?.some((y) => y.id === id));
      if (!withMenu.length && !members.some((m) => m.id === id)) continue;
      for (const o of [...withMenu.map((m) => m.id), x.id, g.id]) {
        const opener = pal.getByTestId(`pal-${o}`);
        if (!(await opener.isVisible())) continue;
        await opener.click();
        return page.getByRole('menu').getByTestId(id).click();
      }
    }
  throw new Error(`nástroj ${tool} není v paletě`);
}

/** Info box (revize rozhraní R5): rozbalí skupinu klikem na hlavičku, když je sbalená. */
export async function openGroup(page: Page, key: string) {
  const g = page.getByTestId(`ib-group-${key}`);
  if (!/\bopen\b/.test((await g.getAttribute('class')) ?? ''))
    await page.getByTestId(`ib-group-${key}-head`).click();
  await expect(g).toHaveClass(/\bopen\b/);
}

/** Nabídka ▾ u F3 ve spodní liště; v úzkém okně F-klávesy ustoupí do Zobrazení ⋯. */
export async function openOsnapMenu(page: Page) {
  const arrow = page.getByTestId('bar-osnap');
  if (!(await arrow.isVisible())) {
    await page.getByTestId('view-more').click();
    await page.getByTestId('view-more-menu').getByTestId('bar-osnap').click();
  } else await arrow.click();
  await expect(page.getByTestId('bar-osnap-menu')).toBeVisible();
}
