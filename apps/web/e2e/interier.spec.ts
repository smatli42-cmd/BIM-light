// Prohlížečové testy výkresu interiéru I1 (docs/STAV-interier.md 1–3, 6; pokyn uživatele 2026-12-12 „kótovat,
// přidávat popisky, texty, značky rovnou v pohledu“): ukázka šatny, v pohledu S1 výšková kóta klikem na horní
// hranu skříně, nástroj Text a Popiska (popiska u dílce předvyplní jeho roli a dekor).
import { expect, test, type Page } from './base.ts';

const SECTION = 'Šatna – pohled S1';

async function sectionAt(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

async function click(page: Page, u: number, z: number) {
  const p = await sectionAt(page, u, z);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
}

const sectionId = (page: Page) =>
  page.evaluate(
    (name) => Object.values(window.__bim!.model().sections).find((s) => s.name === name)!.id,
    SECTION,
  );

const drafts = (page: Page, sid: string) =>
  page.evaluate(
    (id) =>
      Object.values(window.__bim!.model().drafts)
        .filter((d) => d.owner.kind === 'section' && d.owner.sectionId === id)
        .map((d) => d.shape as { kind: string; text?: string }),
    sid,
  );

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?ukazka=interier&flags=interier');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-section-${SECTION}`).click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
});

test('STAV-interier 1: výšková kóta v pohledu se chytí horní hrany dílce skříně', async ({ page }) => {
  const sid = await sectionId(page);
  type T = { ref: { kind: string }; z: number; u0: number; u1: number };
  const targets = (await page.evaluate(
    (id) => window.__bim!.query('levelDim.targets', { sectionId: id }),
    sid,
  )) as T[];
  const top = targets.filter((t) => t.ref.kind === 'board').sort((a, b) => b.z - a.z)[0]!;
  const before = await page.evaluate(() => Object.keys(window.__bim!.model().levelDims).length);
  await page.getByTestId('tool-levelDim').click();
  await click(page, (top.u0 + top.u1) / 2, top.z);
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.__bim!.model().levelDims).length))
    .toBe(before + 1);
  const last = await page.evaluate(() => Object.values(window.__bim!.model().levelDims).at(-1)!.ref.kind);
  expect(last).toBe('board');
});

test('STAV-interier 2, 3: Text a Popiska v pohledu – klik, napsat text, Enter; popiska u dílce předvyplní dekor', async ({
  page,
}) => {
  const sid = await sectionId(page);
  const n = (await drafts(page, sid)).length;
  await page.getByTestId('tool-draftText').click();
  await click(page, 200, 2500);
  await page.getByTestId('value-edit').fill('Šatní skříň S1');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(async () => (await drafts(page, sid)).length).toBe(n + 1);
  expect((await drafts(page, sid)).at(-1)).toMatchObject({ kind: 'text', text: 'Šatní skříň S1' });

  await page.getByTestId('tool-draftLabel').click();
  const top = (await page.evaluate(
    (id) => window.__bim!.query('levelDim.targets', { sectionId: id }),
    sid,
  )) as { ref: { kind: string }; z: number; u0: number; u1: number }[];
  const board = top.filter((t) => t.ref.kind === 'board').sort((a, b) => b.z - a.z)[0]!;
  await click(page, (board.u0 + board.u1) / 2, 1200);
  await click(page, board.u1 + 400, 1600);
  await expect(page.getByTestId('value-edit')).not.toHaveValue('');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(async () => (await drafts(page, sid)).length).toBe(n + 2);
  expect((await drafts(page, sid)).at(-1)?.kind).toBe('label');
});

test('připomínka uživatele 2026-12-12: text v pohledu – výběr, písmo, velikost a barva v info boxu', async ({
  page,
}) => {
  const sid = await sectionId(page);
  await page.getByTestId('tool-draftText').click();
  await click(page, 200, 2500);
  await page.getByTestId('value-edit').fill('Šatní skříň S1');
  await page.getByTestId('value-edit').press('Enter');
  await expect.poll(async () => (await drafts(page, sid)).at(-1)?.text).toBe('Šatní skříň S1');
  await page.keyboard.press('Escape');
  await page.getByTestId('tool-select').click();
  await click(page, 260, 2500);
  await expect(page.getByTestId('draft-font')).toBeVisible();
  await page.getByTestId('draft-font').fill('Arial');
  await page.getByTestId('draft-font').press('Enter');
  await page.getByTestId('draft-height').fill('5');
  await page.getByTestId('draft-height').press('Enter');
  await page.getByTestId('draft-own-color').check();
  await page.getByTestId('draft-own-color').locator('xpath=..').locator('input[type=color]').fill('#c00000');
  await page.getByTestId('draft-italic').check();
  type Sh = { font?: string; height: number; italic?: boolean };
  const last = () =>
    page.evaluate((id) => {
      const d = Object.values(window.__bim!.model().drafts)
        .filter((x) => x.owner.kind === 'section' && x.owner.sectionId === id)
        .at(-1)!;
      return { shape: d.shape as unknown as Sh, color: d.color };
    }, sid);
  await expect
    .poll(async () => (await last()).shape)
    .toMatchObject({ font: 'Arial', height: 5, italic: true });
  expect((await last()).color).toBe('#c00000');
});

test('pokyn uživatele 2026-12-12: řetězová kóta v pohledu po osách polic – klik po klikách, klik do volna usadí, druhý řetěz se zarovná, výběr a kótovací styl', async ({
  page,
}) => {
  const sid = await sectionId(page);
  type T = { ref: { kind: string; boardId?: string; edge?: string }; z: number; u0: number; u1: number };
  const shelves = await page.evaluate((n) => {
    const c = Object.values(window.__bim!.model().cabinets).find((x) => x.mark === n)!;
    return c.boards.filter((b) => b.role === 'shelfAdjustable').map((b) => b.id);
  }, 'S1');
  const targets = (await page.evaluate(
    (id) => window.__bim!.query('levelDim.targets', { sectionId: id }),
    sid,
  )) as T[];
  const axes = targets
    .filter((t) => t.ref.kind === 'board' && t.ref.edge === 'axis' && shelves.includes(t.ref.boardId!))
    .sort((a, b) => a.z - b.z);
  expect(axes.length).toBe(4);
  const before = await page.evaluate(() => Object.keys(window.__bim!.model().sectionDims).length);
  await page.getByTestId('tool-dimension').click();
  const u = axes[0]!.u0 + (axes[0]!.u1 - axes[0]!.u0) * 0.3;
  // Přiblížit kolečkem nad skříní (police 18 mm musí mít víc než pár px, jako by to udělal uživatel).
  const c = await sectionAt(page, u, (axes[0]!.z + axes[3]!.z) / 2);
  await page.mouse.move(c.x, c.y);
  const canvas = page.getByTestId('section-canvas');
  const view0 = await canvas.getAttribute('data-view');
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -100);
  await expect.poll(() => canvas.getAttribute('data-view')).not.toBe(view0);
  // Řetěz A po osách polic 1–2; klik do volna kousek vlevo od skříně (vpravo je panel) ho usadí.
  for (const t of axes.slice(0, 2)) await click(page, u, t.z);
  const x = axes[0]!.u0 - 150;
  await click(page, x, (axes[0]!.z + axes[1]!.z) / 2);
  // Řetěz B (police 3–4) usazený 4 px vedle se srovná na přímku A (kóty 3, připomínka uživatele
  // 2026-12-12: „chci aby se koty zarovnavaly na sebe“).
  await click(page, u, axes[2]!.z);
  await click(page, u, axes[3]!.z);
  const px = JSON.parse((await canvas.getAttribute('data-view')) ?? '{}').s as number;
  await click(page, x + 4 / px, (axes[2]!.z + axes[3]!.z) / 2);
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.__bim!.model().sectionDims).length))
    .toBe(before + 2);
  const offsets = await page.evaluate(
    (n) =>
      Object.values(window.__bim!.model().sectionDims)
        .slice(n)
        .map((d) => d.offset),
    before,
  );
  expect(new Set(offsets).size).toBe(1);
  const made = await page.evaluate(
    (n) =>
      Object.values(window.__bim!.model().sectionDims)
        .slice(n)
        .flatMap((d) => [d.a, d.b]),
    before,
  );
  for (const r of made) expect(r).toMatchObject({ kind: 'board', edge: 'axis' });
  // Výběr kóty klikem na kótovací čáru (nástroj Výběr).
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await click(page, x, (axes[0]!.z + axes[1]!.z) / 2);
  await expect
    .poll(() => page.evaluate(() => window.__bim!.selection().kinds['levelDimIds']?.length ?? 0))
    .toBe(1);
  // Kótovací styl… u vybrané kóty otevře Nastavení kót stylu tohoto pohledu (Nábytek), ne půdorysu.
  await page.getByTestId('section-dim-style').click();
  await expect(page.getByTestId('dim-settings-dialog')).toContainText('styl Nábytek');
  await page.getByTestId('dim-settings-done').click();
  // Každý řetěz = jeden krok Zpět.
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect
    .poll(() => page.evaluate(() => Object.keys(window.__bim!.model().sectionDims).length))
    .toBe(before);
});
