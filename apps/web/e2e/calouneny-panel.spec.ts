// Čalouněný panel v info boxu (docs/STAV-nabytek-atyp.md, „Čalouněný panel kamkoli“): klik na polštář na boku skříně
// v ukázce calouneny-panel ukáže uložení; změna vzdálenosti od hrany a vzoru je po jednom kroku Zpět.
import { expect, test, type Page } from './base.ts';
import { px } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

const P = 'STAV-nabytek-atyp / panel 2';
type It = { id: string; point: { x: number; y: number }; params: Record<string, unknown> };
const items = (page: Page) =>
  page.evaluate(() =>
    Object.values((window.__bim!.model() as unknown as { items: Record<string, It> }).items),
  );

test(`${P}: polštář na boku – vzdálenost od hrany, vzor a Zpět z info boxu`, async ({ page }) => {
  await openFlag(page, '&ukazka=calouneny-panel');
  await page.evaluate(() => window.__bim!.setView(0.3, 200, 1000));
  const before = await items(page);
  const at = await px(page, 765, 2775);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('item-mount')).toContainText('na levé straně: dílec bok levý');
  // Na svislé ploše se neotáčí v půdorysu, jen v ploše.
  await expect(page.getByTestId('item-rotation')).toHaveCount(0);
  const left = page.getByTestId('item-mount-left');
  await expect(left).toHaveValue('66');
  await left.fill('100');
  await left.press('Enter');
  const moved = async () => {
    const now = await items(page);
    return now
      .map((it, i) =>
        Math.round(Math.hypot(it.point.x - before[i]!.point.x, it.point.y - before[i]!.point.y)),
      )
      .filter((d) => d > 0);
  };
  await expect.poll(moved).toEqual([34]);
  await page.getByTestId('undo').click();
  await expect.poll(moved).toEqual([]);
  await page.getByTestId('item-param-pattern').selectOption({ label: 'Kosočtverce s knoflíky' });
  const patterns = async () => (await items(page)).filter((it) => it.params['pattern'] === 'diamonds').length;
  await expect.poll(patterns).toBe(2);
  await page.getByTestId('undo').click();
  await expect.poll(patterns).toBe(1);
});
