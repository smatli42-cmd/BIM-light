// Prohlížečové testy ocelového schodiště S5a (katalog-schodiste 9b, 2026-12-04): info box › Podpory a patky –
// Přidat sloupek pod podestu, profil z ocelových typů, úchop sloupku v půdorysu (posun), patka pod nástupem,
// Smazat sloupek, Ctrl+Z.
import { expect, test, type Page } from './base.ts';
import { clickAt, dragPx, open, px, run } from './helpers.ts';

const stairOf = (page: Page, id: string) => page.evaluate((sid) => window.__bim!.model().stairs[sid]!, id);

test('katalog-schodiste 9b: sloupek pod podestou – přidat, profil, úchop, patka pod nástupem, smazat, Ctrl+Z', async ({
  page,
}) => {
  await open(page);
  await run(page, 'storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [typeId] = await run(page, 'stairType.create', { from: 'bocni-schodnice' });
  const [id = ''] = await run(page, 'stair.createPreset', {
    storeyId,
    shape: 'L-landing',
    origin: { x: 0, y: 0 },
    typeId,
    width: 900,
  });
  await clickAt(page, 800, 0);
  await expect.poll(() => page.evaluate(() => window.__bim!.selection().stairs)).toEqual([id]);
  await page.getByTestId('stair-support-add').click();
  await expect.poll(async () => (await stairOf(page, id)).supports.length).toBe(1);
  await expect(page.getByTestId('stair-support-0')).toContainText('délka');
  // Profil z ocelových typů trámů.
  const ipe = await page.evaluate(
    () => Object.values(window.__bim!.model().beamTypes).find((t) => t.name === 'IPE 160')!.id,
  );
  await page.getByTestId('stair-support-0-profile').selectOption(ipe);
  await expect.poll(async () => (await stairOf(page, id)).supports[0]?.beamTypeId).toBe(ipe);
  // Úchop sloupku: tažení posune osu (stair.updateSupport).
  const p = (await stairOf(page, id)).supports[0]!.point;
  await dragPx(page, await px(page, p.x, p.y), await px(page, p.x - 300, p.y));
  await expect.poll(async () => (await stairOf(page, id)).supports[0]!.point.x).toBeLessThan(p.x - 150);
  // Patka pod nástupem.
  await page.getByTestId('stair-footing').check();
  await expect.poll(async () => (await stairOf(page, id)).startFooting?.length).toBe(1100);
  await page.getByTestId('stair-support-0-delete').click();
  await expect.poll(async () => (await stairOf(page, id)).supports.length).toBe(0);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await stairOf(page, id)).supports.length).toBe(1);
});
