// Pomocníci e2e pro horní lištu a řádek příkazů (revize rozhraní R2 + R4): sada, nastavení a nástroj z řádku
// příkazů – nástroj schovaný pod ▾ se vybere z nabídky svého tlačítka.
import type { Page } from '@playwright/test';
import { ROW_GROUPS } from '../src/ui/layout/command-row-defs.ts';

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
