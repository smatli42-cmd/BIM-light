// Společné kroky prohlížečových testů nábytku (přepínač nabytek zapnut natrvalo 2026-12-12; query = „&…“).
import type { Page } from './base.ts';

export async function openFlag(page: Page, query = '') {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto(query ? `./?${query.slice(1)}` : './');
  await page.waitForFunction(() => !!window.__bim);
}

/** Bod lokální soustavy čela skříně (x po čele, z od spodku, mm) na stránce – podle data-local plátna čela. */
export async function frontPoint(page: Page, x: number, z: number) {
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const [x0, y0, x1, y1] = JSON.parse((await main.getAttribute('data-local'))!) as number[];
  return { x: box.x + x0! + ((x1! - x0!) * x) / 1000, y: box.y + y0! + ((y1! - y0!) * z) / 1000 };
}
