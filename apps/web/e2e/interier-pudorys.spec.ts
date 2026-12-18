// Prohlížečový test: běžná kóta k nábytku v půdorysu (pokyn uživatele 2026-12-12 „kotovani nabytku nefunguje
// v pudorysu, nejdou delat retezove koty … okotovat i osy“): nástroj Kóta, klik na osy čtyř svislých dílců
// skříně (boky a příčky), klik do volna usadí řetěz tří kót; výběr kóty klikem na kótovací čáru.
import { expect, test } from './base.ts';
import { clickAt, dims, open, run } from './helpers.ts';
import { palTool } from './rozhrani-helpers.ts';

test('pokyn uživatele 2026-12-12: řetězová kóta v půdorysu po osách boků a příček skříně', async ({
  page,
}) => {
  await open(page);
  const storeyId = await page.evaluate(() => window.__bim!.storeyId());
  const [id] = await run(page, 'cabinet.create', {
    storeyId,
    point: { x: 0, y: 0 },
    width: 1200,
    height: 2000,
    depth: 600,
  });
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [], dir: 'cols' });
  await run(page, 'cabinet.splitSpace', { cabinetId: id, path: [1], dir: 'cols' });
  // 0,5 px na mm: dílec 18 mm má 9 px, osa je od líce 4,5 px – nejbližší vyhraje.
  await page.evaluate(() => window.__bim!.setView(0.5, 100, 400));
  const ups = await page.evaluate(
    (cid) =>
      window
        .__bim!.model()
        .cabinets[cid]!.boards.filter((b) => b.orientation === 'side')
        .map((b) => b.x + b.thickness / 2)
        .sort((a, b) => a - b),
    id!,
  );
  expect(ups).toHaveLength(4);
  await palTool(page, 'dimension');
  for (const x of ups) await clickAt(page, x, 100);
  await clickAt(page, 600, -150);
  await expect.poll(async () => (await dims(page)).length).toBe(3);
  const all = await dims(page);
  for (const d of all) {
    expect(d.kind).toBe('linear');
    if (d.kind === 'linear')
      for (const r of d.refs) expect(r).toMatchObject({ outline: 'cabinet', ownerId: id, edge: 5 });
  }
  // Klik na kótovací čáru kótu vybere.
  await page.keyboard.press('Escape');
  await clickAt(page, (ups[0]! + ups[1]!) / 2, -150);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().kinds['dimensionIds']?.length ?? 0))
    .toBe(1);
});
