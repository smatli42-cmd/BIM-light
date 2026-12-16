// Prohlížečové testy 2D kresby (základ 22, docs/STAV-kresba-2d.md): nástroje Čára, Řetězová čára, Kružnice,
// Šrafa; výběr čáry, info box (pero), úchyt, Prodloužit k jiné čáře, scéna ?ukazka=kresba-2d.
import { expect, test, type Page } from './base.ts';
import type { DraftItem } from '@bim-light/core';
import { clickAt, model, moveTo, open, px } from './helpers.ts';

const drafts = async (page: Page): Promise<DraftItem[]> =>
  Object.values((await model(page)).drafts) as DraftItem[];

const line = (page: Page, a: { x: number; y: number }, b: { x: number; y: number }) =>
  page.evaluate(
    ([a1, b1]) => {
      const h = window.__bim!;
      return h.run('draft.create', { storeyId: h.storeyId(), shape: { kind: 'line', a: a1, b: b1 } });
    },
    [a, b] as const,
  );

test.beforeEach(async ({ page }) => {
  await open(page);
});

test.describe('základ 22 / 2D kresba', () => {
  test('Čára (Shift+L): dva kliky = čára Dle hladiny (ED2b, Rozhodl Code 28); nástroj zůstává', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+L');
    await expect(page.getByTestId('tool-draftLine')).toHaveAttribute('aria-pressed', 'true');
    await clickAt(page, 0, 0);
    await clickAt(page, 3000, 0);
    const [d] = await drafts(page);
    expect(d?.shape).toEqual({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 3000, y: 0 } });
    expect(d).toMatchObject({ pen: null, lineType: null, color: null });
    await expect(page.getByTestId('tool-draftLine')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Řetězová čára (Shift+P): nabídka úseku po prvním kliku, klik na první bod uzavře', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+P');
    await clickAt(page, 0, 1000);
    await expect(page.getByTestId('segment-menu')).toBeVisible();
    await clickAt(page, 2000, 1000);
    await clickAt(page, 2000, 2000);
    await clickAt(page, 0, 1000);
    const [d] = await drafts(page);
    expect(d?.shape.kind).toBe('polyline');
    if (d?.shape.kind !== 'polyline') return;
    expect(d.shape.path.closed).toBe(true);
    expect(d.shape.path.points).toHaveLength(3);
  });

  test('standard-rucni-kresleni 2.18: volba úseku řetězové čáry uhne kurzoru – kreslím nahoru, volba je pod bodem', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+P');
    await clickAt(page, 0, 0);
    const a = await px(page, 0, 0);
    for (const [x, y] of [
      [0, 2500],
      [2500, 0],
      [-2500, 0],
      [0, -2500],
    ] as const) {
      await moveTo(page, x, y);
      const c = await px(page, x, y);
      const box = (await page.getByTestId('segment-menu').boundingBox())!;
      const mid = { x: box.x + box.width / 2 - a.x, y: box.y + box.height / 2 - a.y };
      expect(mid.x * (c.x - a.x) + mid.y * (c.y - a.y), `${x},${y}`).toBeLessThan(0);
      const inside = c.x >= box.x && c.x <= box.x + box.width && c.y >= box.y && c.y <= box.y + box.height;
      expect(inside).toBe(false);
    }
  });

  test('Kružnice (Shift+K) středem a poloměrem; Šrafa (Shift+H) mnohoúhelníkem, Enter uzavře', async ({
    page,
  }) => {
    await page.keyboard.press('Shift+K');
    await clickAt(page, 5000, 0);
    await clickAt(page, 5000, 1000);
    await page.keyboard.press('Shift+H');
    await expect(page.getByTestId('draft-default-hatch')).toBeVisible();
    await clickAt(page, 0, -3000);
    await clickAt(page, 3000, -3000);
    await clickAt(page, 3000, -1000);
    await page.keyboard.press('Enter');
    const all = await drafts(page);
    const circle = all.find((d) => d.shape.kind === 'circle');
    expect(circle?.shape.kind === 'circle' && circle.shape.radius).toBe(1000);
    const hatch = all.find((d) => d.shape.kind === 'hatch');
    expect(hatch?.shape.kind === 'hatch' && hatch.shape.boundary.points.length).toBe(3);
  });

  test('Výběr: klik na čáru, tloušťka v info boxu, úchyt konce, Del smaže', async ({ page }) => {
    const [id] = await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
    await clickAt(page, 1500, 20);
    await page.getByTestId('draft-width').click();
    await page.getByTestId('draft-width-opt-3').click();
    expect((await model(page)).drafts[id!]?.pen).toBe(3);
    // Úchyt konce: táhnout ze 3000 na 4000.
    await moveTo(page, 3000, 0);
    await page.mouse.down();
    await moveTo(page, 4000, 0, 6);
    await page.mouse.up();
    const d = (await model(page)).drafts[id!];
    expect(d?.shape.kind === 'line' && d.shape.b.x).toBe(4000);
    await page.keyboard.press('Delete');
    expect(await drafts(page)).toEqual([]);
  });

  test('Prodloužit (Shift+E): 2D čára dojde k jiné čáře', async ({ page }) => {
    const [id] = await line(page, { x: 0, y: -2000 }, { x: 1000, y: -2000 });
    await line(page, { x: 3000, y: -3000 }, { x: 3000, y: -1000 });
    await page.keyboard.press('Shift+E');
    await clickAt(page, 900, -2000);
    const d = (await model(page)).drafts[id!];
    expect(d?.shape.kind === 'line' && d.shape.b.x).toBeCloseTo(3000, 3);
  });

  test('scéna ?ukazka=kresba-2d: kresba v půdorysu i v Řezu A', async ({ page }) => {
    await page.goto('./?ukazka=kresba-2d');
    await page.waitForFunction(() => !!window.__bim);
    const all = await drafts(page);
    expect(all.filter((d) => d.owner.kind === 'storey').length).toBeGreaterThan(8);
    expect(all.filter((d) => d.owner.kind === 'section').length).toBe(2);
  });
});

/** Bod výkresu řezu (u, z v mm) na stránce. */
async function sectionAt(page: Page, u: number, z: number) {
  const c = page.getByTestId('section-canvas');
  const box = (await c.boundingBox())!;
  const v = JSON.parse((await c.getAttribute('data-view')) ?? '{}') as { s: number; ox: number; oy: number };
  return { x: box.x + v.ox + u * v.s, y: box.y + v.oy - z * v.s };
}

test('Rozhodl Code 1: Čára v okně řezu patří řezu (v půdorysu není)', async ({ page }) => {
  await page.goto('./?ukazka=kresba-2d');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-draftLine').click();
  for (const [u, z] of [
    [0, 4000],
    [2500, 4000],
  ] as const) {
    const p = await sectionAt(page, u, z);
    await page.mouse.move(p.x, p.y, { steps: 2 });
    await page.mouse.down();
    await page.mouse.up();
  }
  await expect
    .poll(async () => (await drafts(page)).filter((d) => d.owner.kind === 'section').length)
    .toBe(3);
});

test('připomínka uživatele 2026-12-01: tečný oblouk řetězové čáry má i svislé pomocné čáry z bodů řetězu', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.press('Shift+P');
  await clickAt(page, 0, 0);
  await clickAt(page, 2000, 0);
  await page.getByTestId('seg-tangent').click();
  // Konec tečného oblouku svisle nad prvním bodem řetězu (x = 0): pomocná čára z bodu (0, 0).
  await moveTo(page, 6, 1500);
  const o = (await page.evaluate(() => window.__bim!.overlay())) as {
    guides?: [{ x: number; y: number }, { x: number; y: number }][];
  };
  const vertical = (o.guides ?? []).some(([a, b]) => Math.abs(a.x) < 0.5 && Math.abs(b.x) < 0.5);
  expect(vertical).toBe(true);
  // Vodorovná pomocná čára z bodu řetězu (y = 0) od úsečky dál.
  await moveTo(page, 3000, 4);
  const h = (await page.evaluate(() => window.__bim!.overlay())) as typeof o;
  expect((h.guides ?? []).some(([a, b]) => Math.abs(a.y) < 0.5 && Math.abs(b.y) < 0.5)).toBe(true);
});

test('připomínka uživatele 2026-12-01: nástroj Kóta kótuje 2D čáry, posun čáry kótu přepočítá', async ({
  page,
}) => {
  await open(page);
  const [a] = await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
  const [b] = await line(page, { x: 0, y: 1000 }, { x: 3000, y: 1000 });
  await page.keyboard.press('d');
  await clickAt(page, 1500, 0);
  await clickAt(page, 1500, 1000);
  await clickAt(page, 4000, 500);
  const values = () =>
    page.evaluate(() =>
      (window.__bim!.query('dimension.list', {}) as { value: number }[]).map((d) => d.value),
    );
  await expect.poll(values).toEqual([1000]);
  await page.evaluate(
    ([id]) => window.__bim!.run('selection.move', { draftIds: [id], vector: { x: 0, y: 500 } }),
    [b] as const,
  );
  await expect.poll(values).toEqual([1500]);
  expect(a).toBeTruthy();
});

test('připomínka uživatele 2026-12-01: Kóta – klik na oblouk 2D kresby a do volna = poloměr', async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const h = window.__bim!;
    h.run('draft.create', {
      storeyId: h.storeyId(),
      shape: { kind: 'arc', center: { x: 0, y: 0 }, radius: 2000, start: 0, end: Math.PI / 2 },
    });
  });
  await page.keyboard.press('d');
  const p = { x: 2000 * Math.cos(Math.PI / 4), y: 2000 * Math.sin(Math.PI / 4) };
  await clickAt(page, Math.round(p.x), Math.round(p.y));
  await clickAt(page, 3000, 3000);
  const dims = await page.evaluate(
    () => window.__bim!.query('dimension.list', {}) as { kind: string; value: number }[],
  );
  expect(dims.map((d) => [d.kind, d.value])).toEqual([['length', 2000]]);
});

test('připomínka uživatele 2026-12-01: výšková kóta v řezu na bod 2D kresby řezu', async ({ page }) => {
  await page.goto('./?ukazka=kresba-2d');
  await page.waitForFunction(() => !!window.__bim);
  await page.getByTestId('ct-project').click();
  await page.getByTestId('open-section-Řez A').click();
  await expect(page.getByTestId('section-canvas')).toHaveAttribute('data-view', /"s"/);
  await page.getByTestId('tool-levelDim').click();
  const p = await sectionAt(page, -2000, -150);
  await page.mouse.move(p.x, p.y, { steps: 2 });
  await page.mouse.down();
  await page.mouse.up();
  const refs = () =>
    page.evaluate(() => Object.values(window.__bim!.model().levelDims).map((d) => d.ref.kind));
  await expect.poll(refs).toContain('draft');
});

test('standard-rucni-kresleni 2.20: Kóta 2D – klik na dvě rovnoběžné čáry = kolmá vzdálenost (obrázek uživatele)', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
  await line(page, { x: 2000, y: -3000 }, { x: 8000, y: -3000 });
  await page.getByTestId('palette-group-dim').click();
  await page.getByTestId('tool-draftDimAligned').click();
  await clickAt(page, 2000, 0);
  await clickAt(page, 2100, -3000);
  await clickAt(page, 4000, -1500);
  const dim = async () => (await drafts(page)).find((d) => d.shape.kind === 'dim')?.shape;
  await expect.poll(async () => (await dim())?.kind).toBe('dim');
  const s = (await dim()) as Extract<DraftItem['shape'], { kind: 'dim' }>;
  const [a, b] = s.points as [{ x: number; y: number }, { x: number; y: number }];
  // Svislá kóta (body nad sebou, kolmá vzdálenost 3000), ne šikmá mezi kliknutými body; klik u konce dolní
  // čáry chytí úchyt = bod + čára, jinak čára + čára – obojí měří kolmo.
  expect([Math.round(a.x - b.x), Math.round(Math.abs(a.y - b.y))]).toEqual([0, 3000]);
  expect(s.refs?.length).toBe(2);
});

test('standard-rucni-kresleni 2.20: Kóta 2D – klik na čáru a do volna = délka čáry', async ({ page }) => {
  await line(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
  await page.getByTestId('palette-group-dim').click();
  await page.getByTestId('tool-draftDimAligned').click();
  await clickAt(page, 1000, 0);
  await clickAt(page, 3000, 800);
  const dim = async () => (await drafts(page)).find((d) => d.shape.kind === 'dim')?.shape;
  await expect.poll(async () => (await dim())?.kind).toBe('dim');
  const s = (await dim()) as Extract<DraftItem['shape'], { kind: 'dim' }>;
  expect(s.points.slice(0, 2)).toEqual([
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
  ]);
});

test('standard-rucni-kresleni 2.21: dvojklik na kótu 2D → číslo → Enter posune kótovanou čáru', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
  const [b] = await line(page, { x: 0, y: -3000 }, { x: 6000, y: -3000 });
  await page.evaluate(() => {
    const h = window.__bim!;
    const ids = Object.keys(h.model().drafts);
    h.run('draft.dimension', {
      storeyId: h.storeyId(),
      dim: 'linear',
      picks: [
        { point: { x: 1000, y: 0 }, id: ids[0] },
        { point: { x: 1000, y: -3000 }, id: ids[1] },
      ],
      at: { x: 4000, y: -1500 },
    });
  });
  await moveTo(page, 4000, -1000);
  const p = await px(page, 4000, -1000);
  await page.mouse.dblclick(p.x, p.y);
  const field = page.getByTestId('value-edit');
  await expect(field).toHaveValue('3000');
  await field.fill('2500');
  await field.press('Enter');
  const by = async () => (await drafts(page)).find((d) => d.id === b)?.shape;
  await expect.poll(async () => JSON.stringify(await by())).toContain('"y":-2500');
});

test('standard-rucni-kresleni 2.21: Přepsat text kóty je volba v nabídce – číslo se odmítne, „cca <>“ projde', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 6000, y: 0 });
  await line(page, { x: 0, y: -3000 }, { x: 6000, y: -3000 });
  const dimId = await page.evaluate(() => {
    const h = window.__bim!;
    const ids = Object.keys(h.model().drafts);
    const r = h.run('draft.dimension', {
      storeyId: h.storeyId(),
      dim: 'linear',
      picks: [
        { point: { x: 1000, y: 0 }, id: ids[0] },
        { point: { x: 1000, y: -3000 }, id: ids[1] },
      ],
      at: { x: 4000, y: -1500 },
    }) as string[];
    return r[0] as string;
  });
  const text = async () => {
    const s = (await drafts(page)).find((d) => d.id === dimId)?.shape;
    return s?.kind === 'dim' ? (s.text ?? null) : null;
  };
  const overwrite = async (value: string) => {
    await moveTo(page, 4000, -1000);
    const p = await px(page, 4000, -1000);
    await page.mouse.click(p.x, p.y, { button: 'right' });
    await page.getByTestId('context-menu').getByText('Přepsat text…').click();
    await page.getByTestId('value-edit').fill(value);
    await page.getByTestId('value-edit').press('Enter');
  };
  await overwrite('2800');
  expect(await text()).toBeNull();
  await overwrite('cca <>');
  await expect.poll(text).toBe('cca <>');
});
