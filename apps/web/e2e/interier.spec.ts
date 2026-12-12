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
