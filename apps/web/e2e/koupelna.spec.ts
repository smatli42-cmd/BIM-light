// Ukázka koupelna (docs/STAV-tvary-3d.md T5 / 10): 3D se vykreslí, klik na WC v půdorysu ukáže jeho míry a vypnutí
// „Poklop zavřený“ poklop zvedne – jeden krok Zpět.
import { expect, test } from './base.ts';
import { px } from './helpers.ts';

type Items = Record<string, { typeId: string; params: Record<string, unknown> }>;
type Types = Record<string, { source: { template?: string } }>;

test('STAV-tvary-3d T5 / 10: koupelna ve 3D a zvednutí poklopu závěsného WC v info boxu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=koupelna&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const lid = () =>
    page.evaluate(() => {
      const m = window.__bim!.model() as unknown as { items: Items; itemTypes: Types };
      return Object.values(m.items).find((i) => m.itemTypes[i.typeId]?.source.template === 'wcWall')?.params[
        'lid'
      ];
    });
  await page.evaluate(() => {
    // Kus uložený dřív míru lid nemá – info box ukáže výchozí hodnotu (poklop zavřený), jak se i kreslí.
    const m = window.__bim!.model() as unknown as { items: Items; itemTypes: Types };
    const wc = Object.values(m.items).find((i) => m.itemTypes[i.typeId]?.source.template === 'wcWall');
    delete wc?.params['lid'];
    window.__bim!.setView(0.1, 60, 600);
  });
  // Bok mísy (mimo čáry řezů, které vedou středem).
  const at = await px(page, 3170, 2950);
  await page.mouse.click(at.x, at.y);
  const box = page.getByTestId('cm-item-param-lid');
  await expect(box).toBeVisible();
  expect(await lid()).toBeUndefined();
  await expect(box).toBeChecked();
  await box.click();
  await expect.poll(lid).toBe(0);
  await page.getByTestId('undo').click();
  await expect.poll(lid).not.toBe(0);
});
