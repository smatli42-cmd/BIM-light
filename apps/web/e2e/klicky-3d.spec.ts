// Kličky oken ve 3D (pokyn uživatele 2026-12-26: „všiml jsem si, že ve 3D u oken nejsou kličky“): klik na kličku
// vybere okno.
import { expect, test } from './base.ts';

test('pokyn uživatele 2026-12-26 (kličky ve 3D) 4: klik na kličku sklopného okna vybere to okno', async ({
  page,
}) => {
  await page.goto('./?ukazka=okna-otevirani&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  // Sklopné okno v západní stěně: klička je nahoře uprostřed křídla. Kamera těsně před ni, okno je jinak mimo střed.
  const id = await page.evaluate(() => {
    const m = window.__bim!.model();
    const tilt = Object.values(m.windowTypes).find((t) => t.name === 'Sklopné')!;
    const o = Object.values(m.openings).find((x) => x.fill?.typeId === tilt.id)!;
    const z = o.sill + o.height - tilt.frame.width - tilt.frame.sash / 2;
    window.__bim!.run('view3d.setCamera', {
      viewId: Object.keys(m.views3d)[0],
      position: { x: 900, y: 1300, z },
      target: { x: 0, y: 1300, z },
      projection: 'perspective',
    });
    return o.id;
  });
  const canvas = page.locator('canvas').last();
  const b = (await canvas.boundingBox())!;
  await expect
    .poll(async () => {
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      return page.evaluate(() => window.__bim!.selection().openings);
    })
    .toEqual([id]);
});
