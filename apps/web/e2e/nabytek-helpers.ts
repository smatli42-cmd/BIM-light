// Společné kroky prohlížečových testů nábytku (přepínač ?flags=nabytek).
import type { Page } from './base.ts';

export async function openFlag(page: Page, query = '') {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(`./?flags=nabytek${query}`);
  await page.waitForFunction(() => !!window.__bim);
}
