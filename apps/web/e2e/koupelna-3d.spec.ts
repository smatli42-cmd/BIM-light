// Silueta oblých těles ve 3D (docs/STAV-tvary-3d.md S 6): shader běží jen v prohlížeči, proto se počítají tmavé
// body obrysu závěsného WC. Bez siluety je z mísy vidět jen kousek u stěny (kolem 40 bodů, se siluetou 160).
import { expect, test, type Page } from './base.ts';

type Items = Record<string, { id: string; typeId: string }>;
type Types = Record<string, { source: { template?: string } }>;

/** Tmavé body čar v místě mísy závěsného WC. */
async function inkOfBowl(page: Page, id: string): Promise<number> {
  await page.mouse.move(5, 5);
  const c = (await page.evaluate((i) => window.__bim3d!.pageOf(i), id))!;
  const clip = { x: c.x - 25, y: c.y + 5, width: 50, height: 40 };
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const k = document.createElement('canvas');
    [k.width, k.height] = [img.width, img.height];
    const g = k.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, k.width, k.height).data;
    let n = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i]! < 110 && px[i + 1]! < 110 && px[i + 2]! < 130) n++;
    return n;
  }, png);
}

test('STAV-tvary-3d S 6: Skryté hrany ukážou obrys WC v perspektivě, axonometrii i po otočení', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=koupelna&3d');
  await expect.poll(() => page.evaluate(() => window.__bim3d?.drawn())).toBe(true);
  const id = await page.evaluate(() => {
    const m = window.__bim!.model() as unknown as { items: Items; itemTypes: Types };
    return Object.values(m.items).find((i) => m.itemTypes[i.typeId]?.source.template === 'wcWall')!.id;
  });
  await page.getByTestId('view3d-mode').selectOption('hidden-lines');
  await expect.poll(() => inkOfBowl(page, id)).toBeGreaterThan(100);
  await page.getByText('Axon.', { exact: true }).click();
  await expect.poll(async () => page.evaluate(() => window.__bim3d!.scene().projection)).toBe('axonometric');
  await expect.poll(() => inkOfBowl(page, id)).toBeGreaterThan(100);
  // Otočení tažením mimo předměty: obrys jde s pohledem.
  const at = (await page.evaluate((i) => window.__bim3d!.pageOf(i), id))!;
  await page.mouse.move(at.x - 60, at.y + 120);
  await page.mouse.down();
  await page.mouse.move(at.x - 20, at.y + 110, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => inkOfBowl(page, id)).toBeGreaterThan(100);
});
