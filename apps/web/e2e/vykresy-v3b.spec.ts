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

test(`${T}: Nové razítko 150 × 30, náhled na A3, vodítko textu a posun o rozměr`, async ({ page }) => {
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

  // Náhled na listu A3: přiblíží se na celý list (menší měřítko zobrazení).
  const scale = async () =>
    (JSON.parse((await page.getByTestId('title-block-canvas').getAttribute('data-view'))!) as { s: number })
      .s;
  const s0 = await scale();
  await page.getByTestId('title-block-preview').selectOption('A3');
  await expect.poll(scale).toBeLessThan(s0 / 2);
  await page.getByTestId('title-block-preview').selectOption('');

  // Dva texty: druhý (kurzor o ~0,5 mm vedle) se srovná na vodítko s vložným bodem prvního – stejné x.
  const texts = async () =>
    Object.values((await model(page)).drafts).filter(
      (d) => d.owner.titleBlockId === blockId && d.shape.kind === 'text',
    );
  for (const [x, y, label] of [
    [20, 10, 'První'],
    [20.4, 20, 'Druhý'],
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
