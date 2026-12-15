// Společné kroky e2e atypu A1 (přepínač atyp-a1, ukázka atyp-a1): otevření editoru skříně A20, dílce dotazem,
// výběr dílce dvojklikem a číslo vlastní kóty na plátně.
import { expect, type Page } from './base.ts';
import { frontPoint, openFlag } from './nabytek-helpers.ts';

export interface B {
  id: string;
  role: string;
  gen?: string;
  orientation: string;
  x: number;
  z: number;
  length: number;
  thickness: number;
}

export async function open(page: Page) {
  await openFlag(page, '&flags=atyp-a1&ukazka=atyp-a1');
  const at = await page.evaluate(() => {
    const c = Object.values(window.__bim!.model().cabinets ?? {})[0]!;
    const a = (c.angle * Math.PI) / 180;
    const [x, y] = [600, 300];
    const p = {
      x: c.position.x + x * Math.cos(a) - y * Math.sin(a),
      y: c.position.y + x * Math.sin(a) + y * Math.cos(a),
    };
    return { id: c.id, page: window.__bim!.toPage(p.x, p.y) };
  });
  await page.mouse.click(at.page.x, at.page.y);
  await page.getByTestId('cabinet-open-editor').click();
  const main = page.getByTestId('cab-editor-main');
  await expect.poll(async () => Number(await main.getAttribute('data-primitives'))).toBeGreaterThan(10);
  const boards = () =>
    page.evaluate(
      (cid) => (window.__bim!.query('cabinet.list', { cabinetId: cid }) as { boards: B[] }[])[0]!.boards,
      at.id,
    );
  const shelves = async () =>
    (await boards()).filter((b) => b.role === 'shelfFixed' && !b.gen).sort((a, b) => a.z - b.z);
  return { id: at.id, main, boards, shelves };
}

/** Dva kliky na totéž místo čela: přihrádka, pak dílec pod kurzorem. */
export async function pickAt(page: Page, x: number, z: number) {
  const p = await frontPoint(page, x, z);
  await page.mouse.click(p.x, p.y);
  await page.mouse.click(p.x, p.y);
}

/** Číslo vlastní kóty na plátně s hodnotou v (data-dims: [x, y, hodnota]). */
export async function label(page: Page, v: number) {
  const main = page.getByTestId('cab-editor-main');
  const box = (await main.boundingBox())!;
  const all = JSON.parse((await main.getAttribute('data-dims')) ?? '[]') as [number, number, number][];
  const hit = all.find((d) => d[2] === v);
  if (!hit) throw new Error(`Kóta ${v} na plátně není: ${JSON.stringify(all)}`);
  return { x: box.x + hit[0], y: box.y + hit[1] };
}
