// Prohlížečový test: výkresy V3b (připomínky uživatele 2026-12-13, ?flags=v3b) – Nové razítko zadané velikosti
// rovnou na výkres, náhled razítka na listu A3, vodítko zarovnání textu a posun o zadaný rozměr (tlačítka v info boxu, šipky).
// Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';

const T = 'připomínka uživatele 2026-12-13 / V3b';

interface Model {
  sheets: Record<string, { id: string; titleBlockId: string; name?: string }>;
  titleBlocks: Record<string, { id: string; width: number; height: number }>;
  drafts: Record<
    string,
    {
      id: string;
      owner: { titleBlockId?: string };
      shape: { kind: string; at?: { x: number; y: number }; text?: string };
    }
  >;
}
const model = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Model>;

async function blockPoint(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('title-block-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

test(`${T}: Nové razítko 150 × 30, celý list, čára drží směr, vodítko textu a posun o rozměr`, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=v3b&ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();

  // Nové razítko: levý klik otevře šířku a výšku.
  await page.getByTestId('sheet-title-block-new').click();
  await page.getByTestId('title-block-new-w').fill('150');
  await page.getByTestId('title-block-new-w').press('Enter');
  await page.getByTestId('title-block-new-h').fill('30');
  await page.getByTestId('title-block-new-h').press('Enter');
  await page.getByTestId('title-block-new-create').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  const m = await model(page);
  const sheet = Object.values(m.sheets).find((s) => s.name === 'Studie – půdorys')!;
  const blockId = sheet.titleBlockId;
  expect(m.titleBlocks[blockId]).toMatchObject({ width: 150, height: 30 });

  // Celý list (připomínka 2026-12-13): editor se otevře na celém listu výkresu, A4 se přiblíží víc.
  const view = async () =>
    JSON.parse((await page.getByTestId('title-block-canvas').getAttribute('data-view'))!) as { s: number };
  const box = (await page.getByTestId('title-block-canvas').boundingBox())!;
  const f = (await model(page)).sheets[sheet.id] as unknown as {
    format: { key: string; landscape: boolean };
  };
  const wide = f.format.key === 'A3' ? 420 : 297;
  const paper = f.format.landscape ? { w: wide, h: wide === 420 ? 297 : 210 } : { w: 297, h: 420 };
  const s0 = (await view()).s;
  expect(s0 * Math.min(paper.w, paper.h)).toBeLessThanOrEqual(Math.max(box.width, box.height));
  expect(s0 * 150).toBeLessThan(box.width * 0.75);
  await page.getByTestId('title-block-preview').selectOption('A4');
  await expect.poll(async () => (await view()).s).toBeGreaterThan(s0);

  // Čára drží směr: kurzor o 1 mm výš na 60 mm délky → vodorovná čára (polární krok, standard 2D kreslení).
  const lines = async () =>
    Object.values((await model(page)).drafts).filter(
      (d) => d.owner.titleBlockId === blockId && d.shape.kind === 'line',
    ) as unknown as { shape: { a: { y: number }; b: { y: number } } }[];
  await page.getByTestId('title-block-tool-line').click();
  const la = await blockPoint(page, 40, 20);
  await page.mouse.click(la.x, la.y);
  const lb = await blockPoint(page, 100, 21);
  await page.mouse.move(lb.x, lb.y, { steps: 4 });
  await page.mouse.click(lb.x, lb.y);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await lines()).length).toBe(1);
  const ln = (await lines())[0]!.shape;
  expect(ln.b.y).toBeCloseTo(ln.a.y, 6);

  // Dva texty: druhý (kurzor o 1 mm vedle) se srovná na vodítko s vložným bodem prvního – stejné x.
  const texts = async () =>
    Object.values((await model(page)).drafts).filter(
      (d) => d.owner.titleBlockId === blockId && d.shape.kind === 'text',
    );
  for (const [x, y, label] of [
    [20, 8, 'První'],
    [21, 14, 'Druhý'],
  ] as const) {
    await page.getByTestId('title-block-tool-text').click();
    const p = await blockPoint(page, x, y);
    await page.mouse.move(p.x, p.y, { steps: 3 });
    await page.mouse.click(p.x, p.y);
    await page.getByTestId('value-edit').fill(label);
    await page.getByTestId('value-edit').press('Enter');
    await expect.poll(async () => (await texts()).length).toBeGreaterThan(label === 'První' ? 0 : 1);
  }
  const first = (await texts()).find((d) => d.shape.text === 'První')!;
  const second = (await texts()).find((d) => d.shape.text === 'Druhý')!;
  expect(second.shape.at!.x).toBe(first.shape.at!.x);

  // Výběr textu → Posun o 2,5 mm: dvakrát ↑ = přesně 5 mm; šipka ← na klávesnici 0,5 mm.
  await page.getByTestId('title-block-tool-select').click();
  const q = await blockPoint(page, second.shape.at!.x + 2, second.shape.at!.y + 1);
  await page.mouse.click(q.x, q.y);
  await page.getByTestId('draft-nudge-by').fill('2.5');
  await page.getByTestId('draft-nudge-by').press('Enter');
  await page.getByTestId('draft-nudge-up').click();
  await page.getByTestId('draft-nudge-up').click();
  const y0 = second.shape.at!.y;
  const at = async () => (await texts()).find((d) => d.id === second.id)?.shape.at;
  await expect.poll(async () => (await at())!.y).toBeCloseTo(y0 + 5, 6);
  await page.getByTestId('title-block-canvas').focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await at())!.x).toBeCloseTo(first.shape.at!.x - 0.5, 6);
});
