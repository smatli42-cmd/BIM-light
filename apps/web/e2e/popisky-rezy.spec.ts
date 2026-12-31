// Prohlížečové testy popisek v řezech a pohledech (docs/navrh-editor-popisek.md, etapa P5; scéna
// popisky-rezy): zapnutí v info boxu, tažení, dvojklik na označení a popsání s podmínkou.
import { expect, test, type Page } from './base.ts';
import { px, run, typeKind, typeSection } from './helpers.ts';
import { openFlag } from './nabytek-helpers.ts';
import { openTypeEditor } from './panel-helpers.ts';

const P = 'navrh-editor-popisek P5';

interface Label {
  id: string | null;
  elementId: string;
  rows: string[];
  at: { x: number; y: number };
  visible: boolean;
  moved?: boolean;
}

const sectionId = (page: Page, name: string) =>
  page.evaluate(
    (n) => Object.values(window.__bim!.model().sections).find((s) => s.name === n)!.id as string,
    name,
  );
async function labels(page: Page, section?: string): Promise<Label[]> {
  const params = section ? { sectionId: await sectionId(page, section) } : {};
  const all = await page.evaluate((p) => window.__bim!.query('label.list', p), params);
  return (all as Label[]).filter((l) => l.visible !== false);
}
const labelOf = async (page: Page, row: string, section?: string) =>
  (await labels(page, section)).find((l) => l.rows[0] === row)!;

async function openSection(page: Page, name: string) {
  await openFlag(page, '&ukazka=popisky-rezy');
  await page.getByTestId('ct-project').click();
  await page.getByTestId(`open-section-${name}`).click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
}

/** Bod výkresu řezu v px stránky. */
async function at(page: Page, p: { x: number; y: number }) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + p.x * v.s, y: box.y + v.oy - p.y * v.s };
}

async function rename(page: Page, p: { x: number; y: number }, mark: string) {
  await page.mouse.dblclick(p.x, p.y);
  const field = page.getByTestId('value-edit');
  await field.fill(mark);
  await field.press('Enter');
}

test(`${P}/3 / pohled: popiska okna jde odtáhnout myší, dostane čáru a info box ji vrátí`, async ({
  page,
}) => {
  await openSection(page, 'Jižní');
  const before = await labelOf(page, 'O01', 'Jižní');
  const from = await at(page, before.at);
  const to = await at(page, { x: before.at.x - 900, y: before.at.y + 1500 });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  const moved = await labelOf(page, 'O01', 'Jižní');
  expect(moved.moved).toBe(true);
  expect(Math.abs(moved.at.x - before.at.x + 900)).toBeLessThan(60);
  expect(Math.abs(moved.at.y - before.at.y - 1500)).toBeLessThan(60);
  // Klik vybral okno; bez výběru je v info boxu návrat popisek.
  expect((await page.evaluate(() => window.__bim!.selection())).openings).toEqual([before.elementId]);
  await page.keyboard.press('Escape');
  await page.getByTestId('ib-group-popis-head').click();
  await page.getByTestId('section-labels-reset').click();
  expect((await labelOf(page, 'O01', 'Jižní')).at).toEqual(before.at);
});

test(`${P}/2 / info box pohledu: popisky oken se v tomto výkrese vypnou a zapnou`, async ({ page }) => {
  await openSection(page, 'Jižní');
  await page.getByTestId('ib-group-popis-head').click();
  const windows = page.getByTestId('section-labels-window.viewTag');
  await expect(windows).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('section-labels-wall.sectionTag')).toHaveCount(0);
  await windows.click();
  await expect.poll(async () => (await labels(page, 'Jižní')).map((l) => l.rows[0])).toEqual(['D01']);
  await windows.click();
  await expect.poll(async () => (await labels(page, 'Jižní')).length).toBe(4);
});

test(`${P}/5 / dvojklik přepíše označení okna v pohledu a skříně v řezu i půdorysu`, async ({ page }) => {
  await openSection(page, 'Jižní');
  await rename(page, await at(page, (await labelOf(page, 'O02', 'Jižní')).at), 'O22');
  await expect.poll(async () => !!(await labelOf(page, 'O22', 'Jižní'))).toBe(true);
  expect(await labelOf(page, 'O22')).toBeTruthy();
  // Popisky dá model hned, plátno až po překreslení: do té doby by se klikalo podle měřítka předchozího pohledu.
  const canvas = page.getByTestId('section-canvas');
  const old = (await canvas.getAttribute('data-view'))!;
  await page.getByTestId('open-section-Řez A').click();
  await expect(canvas).not.toHaveAttribute('data-view', old);
  await expect.poll(async () => (await labels(page, 'Řez A')).length).toBeGreaterThan(3);
  await rename(page, await at(page, (await labelOf(page, 'A03', 'Řez A')).at), 'K7');
  await expect.poll(async () => !!(await labelOf(page, 'K7', 'Řez A'))).toBe(true);
  await page.getByRole('tab', { name: '1.NP' }).click();
  await expect(page.getByTestId('drawing-canvas')).toBeVisible();
  const inPlan = await labelOf(page, 'K7');
  await rename(page, await px(page, inPlan.at.x, inPlan.at.y), 'K8');
  await expect.poll(async () => !!(await labelOf(page, 'K8', 'Řez A'))).toBe(true);
});

test(`${P}/5 / u vypočteného údaje se přepis nenabídne`, async ({ page }) => {
  await openFlag(page, '&ukazka=popisky-rezy');
  await run(page, 'labelType.update', { target: 'furniture', rows: ['{Šířka}'] });
  const width = (await labels(page)).find((l) => l.rows[0] === '700')!;
  const p = await px(page, width.at.x, width.at.y);
  await page.mouse.dblclick(p.x, p.y);
  await expect(page.getByTestId('value-edit')).toHaveCount(0);
});

test(`${P}/4 / Popsat jen některý nábytek: jen skříně vyšší než 2 m, podruhé nic`, async ({ page }) => {
  await openFlag(page, '&ukazka=popisky-rezy');
  const drop = await page.evaluate(() =>
    Object.values(window.__bim!.model().drafts)
      .filter((d) => d.owner.kind === 'storey')
      .map((d) => d.id as string),
  );
  await run(page, 'draft.delete', { draftIds: drop });
  const count = () => page.evaluate(() => Object.keys(window.__bim!.model().drafts).length);
  const start = await count();
  const once = async () => {
    await page.getByTestId('label-where').click();
    await expect(page.getByTestId('label-where-run')).toBeDisabled();
    await page.getByTestId('label-where-0-value').fill('2000');
    await page.getByTestId('label-where-add').click();
    await page.getByTestId('label-where-1-value').fill('atyp');
    await expect(page.getByTestId('label-where-run')).toBeInViewport({ ratio: 1 });
    await page.getByTestId('label-where-run').click();
  };
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByTestId('ib-group-popis-head').click();
  await once();
  await expect.poll(count).toBe(start + 3);
  await once();
  await expect(page.getByText('Žádný další kus podmínku nesplňuje')).toBeVisible();
  expect(await count()).toBe(start + 3);
});

test(`${P} a maketa-editor-typu-ostatni 2.10 / typ v Editoru typů: podmínka „Jen když…“ a nový řádek se projeví v řezu i pohledu`, async ({
  page,
}) => {
  await openSection(page, 'Jižní');
  await openTypeEditor(page);
  await typeKind(page, 'labels');
  // Okna: druhý řádek s výškou otvoru jen u širokých oken.
  await page.getByTestId('window-type-label-window-circle').click();
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-new').click();
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-width').click();
  await page.getByTestId('label-row-when').click();
  await expect(page.getByTestId('label-when-set')).toBeDisabled();
  await page.getByTestId('label-when-value').fill('1000');
  await expect(page.getByTestId('label-when-set')).toBeInViewport({ ratio: 1 });
  await page.getByTestId('label-when-set').click();
  const rows = async (view: string) =>
    Object.fromEntries((await labels(page, view)).map((l) => [l.rows[0], l.rows.length]));
  await expect.poll(() => rows('Jižní')).toEqual({ D01: 1, O01: 1, O02: 1, O03: 2 });
  // Skříně v řezu: druhý řádek jejich typu.
  await page.getByTestId('window-type-label-furniture-circle').click();
  await typeSection(page, 'rows');
  await page.getByTestId('label-row-new').click();
  await page.getByTestId('label-row-1-add').click();
  await page.getByTestId('label-field-height').click();
  await expect.poll(() => rows('Řez A')).toMatchObject({ A03: 2, A05: 2 });
});
