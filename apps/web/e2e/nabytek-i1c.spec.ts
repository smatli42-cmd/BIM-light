// Prohlížečové testy popisek nábytku I1c (připomínka uživatele 2026-12-14; scéna i1c, ?flags=i1c): vybraná
// skříň bez popisky › Přidat popisku, místnost › Popsat nábytek; kus s popiskou další nedostane.
import { expect, test, type Page } from './base.ts';
import { clickAt } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

interface Piece {
  id: string;
  mark: string;
  center: { x: number; y: number };
}
interface Draft {
  shape: { kind: string; text?: string; link?: { elementId: string } };
}

const pieces = (page: Page) =>
  page.evaluate(() => window.__bim!.query('furniture.list', {})) as Promise<Piece[]>;
const labels = async (page: Page) => {
  const all = (await page.evaluate(() =>
    window.__bim!.query('draft.list', { storeyId: window.__bim!.storeyId() }),
  )) as Draft[];
  return all.filter((d) => d.shape.kind === 'label' && d.shape.link).map((d) => d.shape);
};

test('připomínka uživatele 2026-12-14 (I1c): Přidat popisku ke skříni a Popsat nábytek v místnosti', async ({
  page,
}) => {
  await openFlag(page, '&flags=i1c&ukazka=i1c');
  await expect.poll(async () => (await labels(page)).length).toBe(2);
  const a01 = (await pieces(page)).find((p) => p.mark === 'A01')!;
  await clickAt(page, a01.center.x, a01.center.y);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().kinds['cabinetIds']))
    .toEqual([a01.id]);
  await page.getByTestId('furniture-label-add').click();
  await expect
    .poll(async () => (await labels(page)).find((l) => l.link?.elementId === a01.id)?.text)
    .toBe('A01');
  // Kus s popiskou další nedostane.
  await expect(page.getByTestId('furniture-label-add')).toBeDisabled();
  await page.keyboard.press('Escape');
  // Šatna 104: razítko místnosti je v bodě vložení; popisku dostane jen A02.
  await clickAt(page, 1500, 2000);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().rooms.length)).toBe(1);
  await page.getByTestId('room-furniture-labels').click();
  await expect(page.getByTestId('toast').last()).toHaveText('Přidána 1 popiska');
  await expect.poll(async () => (await labels(page)).length).toBe(4);
  await page.getByTestId('room-furniture-labels').click();
  await expect(page.getByTestId('toast').last()).toHaveText('Všechny kusy už popisku mají');
});
