// Pomocníci e2e panelu Vrstvy – Sloupce (docs/maketa-panel-hladin.md, přepínač panel-hladin).
import { expect, type Page } from './base.ts';

export const M = 'maketa-panel-hladin';

export const row = (page: Page, name: string) => page.getByTestId(`layer-${name}`);
export const icon = (page: Page, name: string, mode: string) =>
  row(page, name).getByTestId(`layer-state-${mode}`);

export async function open(page: Page, query = 'ukazka=panel-hladin', size = { width: 1366, height: 768 }) {
  await page.setViewportSize(size);
  await page.goto(`./?flags=panel-hladin&${query}`);
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('tab-layers').click();
  await expect(page.getByTestId('layers-panel')).toBeVisible();
}

/** Místní stavy prvního půdorysu podle názvu vrstvy. */
export const localStates = (page: Page) =>
  page.evaluate(() => {
    const m = window.__bim!.model();
    const local = Object.values(m.views)[0]!.local.layerStates ?? {};
    return Object.fromEntries(
      Object.entries(local).map(([id, st]) => [
        m.display.layers[id]!.name,
        `${!st.visible ? 'hidden' : st.halftone ? 'halftone' : 'normal'}${st.locked ? '+zámek' : ''}`,
      ]),
    );
  });

export const START = { Okna: 'halftone', Předměty: 'hidden', 'Výškové kóty': 'halftone' };
