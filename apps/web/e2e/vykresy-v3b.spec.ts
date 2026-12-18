// Prohlížečový test: výkresy V3b (připomínky uživatele 2026-12-13, ?flags=v3b) – Nové razítko zadané velikosti
// rovnou na výkres, náhled razítka na listu A3, vodítko zarovnání textu a posun o zadaný rozměr (tlačítka v info boxu, šipky).
// Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { openGroup, stampTool } from './rozhrani-helpers.ts';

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
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await openGroup(page, 'raz');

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
  // Náhled na papíru je ve skupině Náhled info boxu razítka (revize rozhraní R5).
  await openGroup(page, 'raz-nahl');
  await page.getByTestId('title-block-preview').selectOption('A4');
  await expect.poll(async () => (await view()).s).toBeGreaterThan(s0);

  // Čára drží směr: kurzor o 1 mm výš na 60 mm délky → vodorovná čára (polární krok, standard 2D kreslení).
  const lines = async () =>
    Object.values((await model(page)).drafts).filter(
      (d) => d.owner.titleBlockId === blockId && d.shape.kind === 'line',
    ) as unknown as { shape: { a: { y: number }; b: { y: number } } }[];
  await stampTool(page, 'line');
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
    // 9 mm pod prvním (~15 px): mimo dosah bodového úchopu prvního textu, ať výsledek nezávisí na zaokrouhlení pozice plátna.
    [21, 17, 'Druhý'],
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

test(`${T}: tah za tělo textu, výběr oknem, Shift+Z zámek, tah za obrys posune razítko, rámeček výkresu`, async ({
  page,
}) => {
  // Paleta C stojí vedle papíru (R3): v širším okně má tah o 10 mm dost pixelů na práh tahu.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId('sheet-row-S.01').dblclick();
  await openGroup(page, 'raz');
  await page.getByTestId('sheet-title-block-new').click();
  await page.getByTestId('title-block-new-create').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  const m0 = await model(page);
  const sheetId = Object.values(m0.sheets).find((s) => s.name === 'Studie – půdorys')!.id;
  const blockId = m0.sheets[sheetId]!.titleBlockId;
  const [textId] = await page.evaluate(
    (b) =>
      window.__bim!.run('draft.create', {
        titleBlockId: b,
        shape: { kind: 'text', at: { x: 60, y: 10 }, text: 'Zakázka', height: 2.5, align: 'left' },
      }),
    blockId,
  );
  const at = async () => (await model(page)).drafts[textId!]?.shape.at;
  await page.getByTestId('title-block-tool-select').click();

  // Tah za tělo textu (uprostřed slova) o 20 mm doprava.
  const a = await blockPoint(page, 64, 10.5);
  const b = await blockPoint(page, 84, 10.5);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  // Myš v e2e jde po pixelech, délka tahu se zaokrouhlí po 0,5 mm – stačí ±1 mm od 80.
  await expect.poll(async () => Math.abs((await at())!.x - 80) <= 1).toBe(true);

  // Okno zprava doleva přes text vybere, Shift+Z zamkne.
  const r0 = await blockPoint(page, 95, 20);
  const r1 = await blockPoint(page, 82, 5);
  await page.mouse.move(r0.x, r0.y);
  await page.mouse.down();
  await page.mouse.move(r1.x, r1.y, { steps: 6 });
  await page.mouse.up();
  await page.getByTestId('title-block-canvas').focus();
  await page.keyboard.press('Shift+Z');
  await expect
    .poll(async () => (await model(page)).drafts[textId!] as unknown as { locked: boolean })
    .toMatchObject({ locked: true });

  // Tah za obrys (horní hrana razítka 180 × 40) o 10 mm doleva posune celé razítko.
  const o0 = await blockPoint(page, 120, 40);
  const o1 = await blockPoint(page, 110, 40);
  await page.mouse.move(o0.x, o0.y);
  await page.mouse.down();
  await page.mouse.move(o1.x, o1.y, { steps: 6 });
  await page.mouse.up();
  // Myš jde po celých pixelech a posun se zaokrouhlí po 0,5 mm – stačí ±0,5 mm od 10 mm doleva.
  const offsetX = async () =>
    ((await model(page)).titleBlocks[blockId] as unknown as { offset?: { x: number } }).offset?.x ?? 0;
  await expect.poll(async () => Math.abs((await offsetX()) + 10) <= 0.5).toBe(true);
  await page.getByTestId('title-block-done').click();

  // Rámeček výkresu: okraj vlevo 25 mm, ořez vypnout.
  await page.getByTestId('sheet-frame-left').fill('25');
  await page.getByTestId('sheet-frame-left').press('Enter');
  await page.getByTestId('sheet-frame-trim').uncheck();
  const frame = async () => ((await model(page)).sheets[sheetId] as unknown as { frame?: unknown }).frame;
  await expect.poll(frame).toMatchObject({ left: 25, trimMarks: false });
});
