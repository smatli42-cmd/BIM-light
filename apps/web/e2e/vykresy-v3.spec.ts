// Prohlížečový test: výkresy V3 – razítko (návrh výkresových listů 3.6, STAV-vykresy V3 body 1–5): výběr razítka,
// Upravit (duplikát vestavěného), editor razítka – nástroj Pole, Čára, Logo, Zpět. Ukázková data jsou vymyšlená.
import { expect, test, type Page } from './base.ts';
import { palTool, openGroup, stampTool } from './rozhrani-helpers.ts';
import { openSection } from './panel-helpers.ts';

const T = 'navrh-vykresove-listy / V3';

interface Model {
  sheets: Record<string, { id: string; titleBlockId: string; name?: string; format: { key: string } }>;
  titleBlocks: Record<string, { id: string; name: string; logo?: { w: number; h: number } }>;
  drafts: Record<
    string,
    {
      owner: { kind: string; titleBlockId?: string; sheetId?: string };
      shape: { kind: string; text?: string };
    }
  >;
}
const model = (page: Page) => page.evaluate(() => window.__bim!.model()) as unknown as Promise<Model>;

async function openSheet(page: Page, row: string) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-sheets').click();
  await page.getByTestId(`sheet-row-${row}`).dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText(row);
  await openGroup(page, 'raz');
}

/** Bod papíru výkresu (mm) na obrazovce z výřezu plátna výkresu. */
async function paperPoint(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('sheet-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

/** Bod razítka (mm) na obrazovce z výřezu plátna editoru (data-view: s, ox, oy; osa y nahoru). */
async function blockPoint(page: Page, x: number, y: number) {
  const canvas = page.getByTestId('title-block-canvas');
  const box = (await canvas.boundingBox())!;
  const v = JSON.parse((await canvas.getAttribute('data-view'))!) as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + x * v.s, y: box.y + v.oy - y * v.s };
}

test(`${T}: studijní razítko v ukázce, Upravit vestavěné = vlastní razítko, Pole a Čára v editoru, Zpět`, async ({
  page,
}) => {
  await openSheet(page, 'S.01');
  await expect(page.getByTestId('sheet-title-block')).toHaveValue('cz-studie');
  await page.getByTestId('sheet-title-block-edit').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  let m = await model(page);
  const sheet = Object.values(m.sheets).find((s) => s.name === 'Studie – půdorys')!;
  const blockId = sheet.titleBlockId;
  expect(m.titleBlocks[blockId]?.name).toContain('studie');
  const texts = () =>
    model(page).then(
      (x) =>
        Object.values(x.drafts).filter((d) => d.owner.titleBlockId === blockId && d.shape.kind === 'text')
          .length,
    );
  const before = await texts();

  // Nástroj Pole: klik do razítka → Vložit pole › Číslo zakázky.
  await page.getByTestId('title-block-tool-field').click();
  const p = await blockPoint(page, 32, 12);
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('title-block-field-jobNumber').click();
  await expect.poll(texts).toBe(before + 1);
  m = await model(page);
  expect(Object.values(m.drafts).some((d) => d.shape.text === '{jobNumber}')).toBe(true);

  // Čára dvěma kliky.
  await stampTool(page, 'line');
  const a = await blockPoint(page, 40, 2);
  const b = await blockPoint(page, 120, 2);
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
  await expect
    .poll(() =>
      model(page).then((x) => Object.values(x.drafts).filter((d) => d.shape.kind === 'line').length),
    )
    .toBeGreaterThan(0);

  // Logo: tah nový obdélník loga.
  await page.getByTestId('title-block-tool-logo').click();
  const l0 = await blockPoint(page, 2, 2);
  const l1 = await blockPoint(page, 20, 15);
  await page.mouse.move(l0.x, l0.y);
  await page.mouse.down();
  await page.mouse.move(l1.x, l1.y, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => model(page).then((x) => x.titleBlocks[blockId]?.logo?.w ?? 0)).toBeCloseTo(18, 0);

  // Zpět vrátí logo; Hotovo zavře editor a výkres má vlastní razítko.
  await page.getByTestId('title-block-canvas').focus();
  await page.keyboard.press('Control+z');
  await expect
    .poll(() => model(page).then((x) => x.titleBlocks[blockId]?.logo?.w ?? 0))
    .not.toBeCloseTo(18, 0);
  await page.getByTestId('title-block-done').click();
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
  await expect(page.getByTestId('sheet-title-block')).toHaveValue(blockId);
});

test(`${T}: logo kanceláře v ⌂ Informace o projektu › Zpracovatel`, async ({ page }) => {
  await page.goto('./?ukazka=vykresy');
  await page.waitForFunction(() => !!window.__bim);
  await openSection(page, 'info');
  await expect(page.getByTestId('pi-officeLogo')).toBeVisible();
  await expect(page.getByTestId('pi-officeLogo-remove')).toBeVisible();
});

test(`${T}: text na výkrese nástrojem Text, Delete a Zpět; legenda na půdorysu; Nejmenší formát`, async ({
  page,
}) => {
  await openSheet(page, 'D.1.1.01');
  await expect(page.getByTestId('sheet-canvas')).toHaveAttribute('data-drawings', '3');
  const sheetTexts = () =>
    model(page).then((x) =>
      Object.values(x.drafts).flatMap((d) =>
        d.owner.kind === 'sheet' && d.shape.text ? [d.shape.text] : [],
      ),
    );
  expect(await sheetTexts()).toEqual(['Rozměry ověřit na stavbě.']);

  await palTool(page, 'draftText');
  const p = await paperPoint(page, 90, 30);
  await page.mouse.click(p.x, p.y);
  await page.getByTestId('value-edit').fill('Poznámka V3');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(sheetTexts).toContain('Poznámka V3');
  await page.keyboard.press('Escape');

  // Výběr textu klikem, Delete smaže, Ctrl+Z vrátí.
  await page.getByTestId('tool-select').click();
  // Klik do textu (vložný bod je vlevo na středu velkých písmen; výška písma 2,5 mm).
  const q = await paperPoint(page, 93, 30);
  await page.mouse.click(q.x, q.y);
  await page.getByTestId('sheet-canvas').focus();
  await page.keyboard.press('Delete');
  await expect.poll(sheetTexts).not.toContain('Poznámka V3');
  await page.keyboard.press('Control+z');
  await expect.poll(sheetTexts).toContain('Poznámka V3');

  // Titulní list (ukázka už je zmenšená na A4): A3 → Nejmenší = zase A4.
  await page.getByTestId('sheet-row-Titulní list').dblclick();
  await expect(page.getByTestId('sheet-label')).toContainText('Titulní list');
  await page.getByTestId('sheet-format').selectOption('A3');
  await page.getByTestId('sheet-fit-format').click();
  await expect(page.getByTestId('sheet-format')).toHaveValue('A4');
});

type Line = { kind: 'line'; a: { x: number; y: number }; b: { x: number; y: number } };

test(`pokyn uživatele 2026-12-13 / kóty v razítku: délka číslem, tracker, kóta od okraje a změna čísla`, async ({
  page,
}) => {
  await openSheet(page, 'S.01');
  // Paleta C stojí vedle papíru (R3): v širším okně je razítko dost velké na přesné klikání.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.getByTestId('sheet-title-block-edit').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  const blockId = (await model(page)).sheets[
    Object.values((await model(page)).sheets).find((s) => s.name === 'Studie – půdorys')!.id
  ]!.titleBlockId;
  const lines = async () =>
    Object.values((await model(page)).drafts)
      .filter((d) => d.owner.titleBlockId === blockId && d.shape.kind === 'line')
      .map((d) => d.shape as unknown as Line);
  const before = (await lines()).length;

  // Čára: první bod, směr myší, délka 12 z klávesnice; tracker ukazuje délku a úhel, souřadnice x, y ne
  // (připomínka uživatele 2026-12-13).
  await stampTool(page, 'line');
  const a = await blockPoint(page, 150, 3);
  await page.mouse.click(a.x, a.y);
  const dir = await blockPoint(page, 158, 3);
  await page.mouse.move(dir.x, dir.y, { steps: 3 });
  await expect(page.getByTestId('title-block-tracker-Délka')).toHaveText(/Délka \d/);
  await expect(page.getByTestId('title-block-tracker-x')).toHaveCount(0);
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await lines()).length).toBe(before + 1);
  const line = (await lines()).at(-1)!;
  expect(Math.hypot(line.b.x - line.a.x, line.b.y - line.a.y)).toBeCloseTo(12, 1);
  await page.keyboard.press('Escape');

  // Kóta: levý okraj razítka, začátek čáry, třetí klik umístí kótovací čáru pod razítko.
  await page.getByTestId('title-block-tool-dim').click();
  const e = await blockPoint(page, 0, 10);
  const s = await blockPoint(page, line.a.x, line.a.y);
  const o = await blockPoint(page, 80, -6);
  await page.mouse.click(e.x, e.y);
  await page.mouse.click(s.x, s.y);
  await page.mouse.move(o.x, o.y, { steps: 3 });
  await page.mouse.click(o.x, o.y);
  const dims = () =>
    model(page).then((x) => Object.keys((x.titleBlocks[blockId] as { dims?: object })?.dims ?? {}).length);
  await expect.poll(dims).toBe(1);

  // Výběr: dvojklik na kótu → pole s číslem; 100 posune čáru na x = 100 mm od levého okraje.
  await page.getByTestId('title-block-tool-select').click();
  await page.mouse.dblclick(o.x, o.y);
  const input = page.getByTestId('title-block-dim-value');
  await expect(input).toHaveValue(String(Math.round(line.a.x * 10) / 10).replace('.', ','));
  await input.fill('100');
  await input.press('Enter');
  await expect.poll(async () => (await lines()).at(-1)!.a.x).toBeCloseTo(100, 1);

  // Kóta na výkrese ani v tisku není: po Hotovo se výkres kreslí bez ní (jen v editoru).
  await page.getByTestId('title-block-done').click();
  await expect(page.getByTestId('sheet-canvas')).toBeVisible();
});

test(`připomínka uživatele 2026-12-13 / V3b kóty: čára kdekoli po délce vedle textu, dvojklik v nástroji Kóta`, async ({
  page,
}) => {
  await openSheet(page, 'S.01');
  await page.getByTestId('sheet-title-block-edit').click();
  await expect(page.getByTestId('title-block-editor')).toBeVisible();
  const m0 = await model(page);
  const blockId = Object.values(m0.sheets).find((s) => s.name === 'Studie – půdorys')!.titleBlockId;
  const xs = async () =>
    Object.values((await model(page)).drafts)
      .filter((d) => d.owner.titleBlockId === blockId && d.shape.kind === 'line')
      .map((d) => (d.shape as unknown as Line).a.x);
  expect(await xs()).toContain(80);

  // Svislá čára x = 80 (vedle textu {Stavba}): klik doprostřed čáry, ne na konec.
  await page.getByTestId('title-block-tool-dim').click();
  for (const [x, y] of [
    [0, 5],
    [80, 15],
  ] as const) {
    const p = await blockPoint(page, x, y);
    await page.mouse.move(p.x, p.y, { steps: 2 });
    await page.mouse.click(p.x, p.y);
  }
  const o = await blockPoint(page, 40, -6);
  await page.mouse.move(o.x, o.y, { steps: 3 });
  await page.mouse.click(o.x, o.y);

  // Dvojklik na kótu přímo v nástroji Kóta otevře číslo 80; 90 posune čáru.
  await page.mouse.dblclick(o.x, o.y);
  const input = page.getByTestId('title-block-dim-value');
  await expect(input).toHaveValue('80');
  await input.fill('90');
  await input.press('Enter');
  await expect.poll(xs).toContain(90);
  expect(await xs()).not.toContain(80);
});
