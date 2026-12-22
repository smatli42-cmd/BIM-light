// Společné kroky prohlížečových testů editoru šablon (PS6, PS7).
import { expect, type Page } from './base.ts';

export const t = (page: Page, id: string) => page.getByTestId(id);

export async function openScene(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=editor-sablon&ukazka=editor-sablon');
  await page.waitForFunction(() => !!window.__bim);
}

/** Poslední šablona projektu (nová se přidá na konec). */
export const template = (page: Page) =>
  page.evaluate(() => Object.values(window.__bim!.model().itemTemplates!).at(-1)! as never as Template);

interface Template {
  readonly name: string;
  readonly params: readonly { readonly key: string; readonly default: unknown }[];
  readonly parts: readonly Record<string, unknown>[];
}

/** Pole potvrzené Enterem. */
export async function fill(page: Page, id: string, value: string) {
  await t(page, id).click();
  await t(page, id).fill(value);
  await page.keyboard.press('Enter');
}

/** Editor stolku ze scény: výběr kusu v půdorysu a Upravit šablonu. */
export async function openTable(page: Page) {
  await openScene(page);
  const at = await page.evaluate(() => {
    const it = Object.values(window.__bim!.model().items!)[0]!;
    return window.__bim!.toPage(it.point.x + 100, it.point.y - 250);
  });
  await page.mouse.click(at.x, at.y);
  await t(page, 'item-template-edit').click();
  await expect(t(page, 'tpl-title')).toContainText('Konferenční stolek');
}
