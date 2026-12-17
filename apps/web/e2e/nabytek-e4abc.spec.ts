// Prohlížečový test E4a–c (navrh-editor-skrine 7.2 body 2–3, docs/STAV-nabytek-e4abc.md):
// tah řady háčků na šatní desce přes službu tahu (přichycení na střed, Esc zruší, jeden krok
// Zpět), přidání kování z nabídky na levý klik a prosklení dvířek v panelu přihrádky.
import { expect, test } from './base.ts';
import { clickAt, run } from './helpers.ts';
import { expand, frontPoint, group, openFlag } from './nabytek-helpers.ts';

async function wallPanel(page: Parameters<typeof openFlag>[0]) {
  await openFlag(page);
  await page.evaluate(() => window.__bim!.setView(0.1, 300, 500));
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = (await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    ...{ width: 1000, height: 1700, depth: 268 },
  })) as string[];
  await run(page, 'cabinet.fromTemplate', { cabinetId: id, template: 'wall-panel' });
  await clickAt(page, 500, 100);
  await page.getByTestId('cabinet-open-editor').click();
  const fit = () =>
    page.evaluate(
      (cid) => window.__bim!.model().cabinets[cid as string]!.fittings!.find((f) => f.kind === 'hook')!,
      id,
    );
  return { id: id as string, fit };
}

test('navrh-editor-skrine 7.2 bod 2: tah řady háčků – přichycení na střed desky, Esc zruší, Zpět vrátí', async ({
  page,
}) => {
  const { fit } = await wallPanel(page);
  const p = await frontPoint(page, 87, 1300);
  const q = await frontPoint(page, 87 + 273, 1300);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++)
    await page.mouse.move(p.x + ((q.x - p.x) * i) / 8, p.y + ((q.y - p.y) * i) / 8);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(async () => (await fit()).x).toBe(80);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++)
    await page.mouse.move(p.x + ((q.x - p.x) * i) / 8, p.y + ((q.y - p.y) * i) / 8);
  await page.mouse.up();
  await expect.poll(async () => (await fit()).x).toBe(353);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await fit()).x).toBe(80);
});

test('navrh-editor-skrine 7.2 body 2–3: věšáková lišta z nabídky Přidat, prosklená dvířka v panelu přihrádky', async ({
  page,
}) => {
  const { id } = await wallPanel(page);
  const p = await frontPoint(page, 300, 600);
  await page.mouse.click(p.x, p.y);
  await expect(page.getByTestId('board-fittings')).toBeVisible();
  await page.getByTestId('fitting-add').click();
  await page.getByTestId('fitting-add-hangerRail').click();
  const kinds = () =>
    page.evaluate((cid) => window.__bim!.model().cabinets[cid]!.fittings!.map((f) => f.kind), id);
  await expect.poll(kinds).toContain('hangerRail');
  // Prosklení: skříň s dvířky, rámová dvířka a šířka vodorovných vlysů.
  await run(page, 'cabinet.fromTemplate', { cabinetId: id, template: 'doors' });
  await run(page, 'cabinet.setSpace', { cabinetId: id, path: [], front: 'door' });
  await page.getByTestId('cab-editor-main').click({ position: { x: 5, y: 5 } });
  const mid = await frontPoint(page, 400, 1000);
  await page.mouse.click(mid.x, mid.y);
  await page.keyboard.press('Tab');
  await group(page, 'vzhled');
  await expand(page, 'cp-look-more');
  const glazing = page.getByTestId('glazing-kind');
  await expect(glazing).toBeVisible();
  await glazing.selectOption('frame');
  await page.getByTestId('glazing-rail').fill('90');
  await page.getByTestId('glazing-rail').press('Enter');
  await expect
    .poll(() =>
      page.evaluate((cid) => {
        const s = window.__bim!.model().cabinets[cid]!.spaces as { glazing?: { kind: string; rail: number } };
        return s.glazing && [s.glazing.kind, s.glazing.rail];
      }, id),
    )
    .toEqual(['frame', 90]);
});
