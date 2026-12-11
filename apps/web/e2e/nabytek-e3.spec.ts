// Prohlížečové testy editoru skříně E3 (navrh-editor-skrine 5, pořadí koordinátora 2026-12-11): kování
// a materiály z lišty editoru.
import { expect, test } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';

test('navrh-editor-skrine E3: šatní tyč a dekor z palety – čela ořech, celá skříň antracit, Zpět', async ({
  page,
}) => {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1000,
    height: 2000,
    depth: 600,
  })) as string[];
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  await clickAt(page, 500, 300);
  await page.getByTestId('cabinet-open-editor').click();
  await page.getByTestId('tb-rail').click();
  const fittings = () =>
    page.evaluate(
      (cid) =>
        (
          window.__bim!.query('cabinet.parts', { cabinetId: cid }) as { fittings: { kind: string }[] }[]
        )[0]!.fittings.map((f) => f.kind),
      id,
    );
  await expect.poll(fittings).toEqual(['rail']);
  const decor = (role: string) =>
    page.evaluate(
      ([cid, r]) => window.__bim!.model().cabinets[cid as string]!.roles[r as 'door']?.decor,
      [id, role],
    );
  await page.getByTestId('tb-paint-target').selectOption('fronts');
  await page.getByTestId('tb-paint-ltd-walnut').click();
  await expect.poll(() => decor('door')).toBe('ořech');
  expect(await decor('carcass')).toBe('bílá');
  await page.getByTestId('tb-paint-target').selectOption('cabinet');
  await page.getByTestId('tb-paint-ltd-anthracite').click();
  await expect.poll(() => decor('door')).toBe('antracit');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(() => decor('door')).toBe('ořech');
});
