// Prohlížečové testy úprav 2D kresby (ED1, docs/STAV-editor-2d.md, přepínač ed1): Zaoblit a Odsadit myší
// v půdorysu – tlačítko lišty, psané číslo, kliky na čáry, jeden krok Zpět; pořadí podle pokynu uživatele
// 2026-12-15: výběr klikem / oknem → živý náhled podle kurzoru → klik, nebo číslo + Enter.
import { expect, test, type Page } from './base.ts';
import type { DraftItem } from '@bim-light/core';
import { clickAt, model, moveTo } from './helpers.ts';

const drafts = async (page: Page): Promise<DraftItem[]> =>
  Object.values((await model(page)).drafts) as DraftItem[];

const line = (page: Page, a: { x: number; y: number }, b: { x: number; y: number }) =>
  page.evaluate(
    ([a1, b1]) => {
      const h = window.__bim!;
      return h.run('draft.create', { storeyId: h.storeyId(), shape: { kind: 'line', a: a1, b: b1 } })[0]!;
    },
    [a, b] as const,
  );

async function openEd1(page: Page) {
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.goto('./?flags=ed1');
  await page.waitForFunction(() => !!window.__bim);
  const c = (await page.getByTestId('drawing-canvas').boundingBox())!;
  const [dx, dy] = [Math.round(c.x) - c.x, Math.round(c.y) - c.y];
  await page.evaluate(([x, y]) => window.__bim!.setView(0.1, 300 + x, 500 + y), [dx, dy] as const);
}

test.beforeEach(async ({ page }) => {
  await openEd1(page);
});

test('navrh-editor-2d-2 ED1 1: Zaoblit – napsat 300, klik na dvě čáry → oblouk R 300; Zpět jedním krokem', async ({
  page,
}) => {
  const a = await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
  await line(page, { x: 3000, y: 0 }, { x: 3000, y: 2000 });
  await page.getByTestId('tool-draftFillet').click();
  await page.keyboard.type('300');
  await clickAt(page, 1500, 0);
  await clickAt(page, 3000, 1000);
  const arc = (await drafts(page)).find((d) => d.shape.kind === 'arc');
  expect(arc?.shape.kind === 'arc' && arc.shape.radius).toBeCloseTo(300, 6);
  const first = (await model(page)).drafts[a];
  expect(first?.shape.kind === 'line' && first.shape.b.x).toBeCloseTo(2700, 6);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  expect((await drafts(page)).some((d) => d.shape.kind === 'arc')).toBe(false);
});

test('navrh-editor-2d-2 ED1 2: Odsadit – napsat 250, klik na čáru, klik na stranu → rovnoběžka', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
  await page.getByTestId('tool-draftOffset').click();
  await page.keyboard.type('250');
  await clickAt(page, 1500, 0);
  await clickAt(page, 1500, 1000);
  const lines = (await drafts(page)).filter((d) => d.shape.kind === 'line');
  expect(lines).toHaveLength(2);
  const off = lines.find((d) => d.shape.kind === 'line' && Math.abs(d.shape.a.y) > 1);
  expect(off?.shape.kind === 'line' && Math.abs(off.shape.a.y)).toBeCloseTo(250, 6);
});

test('pokyn uživatele 2026-12-15 / ED1: Zaoblit bez čísla – dvě čáry, tah od rohu ukáže náhled, klik provede', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
  await line(page, { x: 3000, y: 0 }, { x: 3000, y: 2000 });
  await page.getByTestId('tool-draftFillet').click();
  await clickAt(page, 1500, 0);
  await clickAt(page, 3000, 1000);
  await page.keyboard.down('Alt');
  await moveTo(page, 2600, 0);
  await clickAt(page, 2600, 0);
  await page.keyboard.up('Alt');
  const arc = (await drafts(page)).find((d) => d.shape.kind === 'arc');
  expect(arc?.shape.kind === 'arc' && arc.shape.radius).toBeCloseTo(400, 3);
});

test('pokyn uživatele 2026-12-15 / ED1: Zaoblit – číslo napsané při tahu a Enter', async ({ page }) => {
  await line(page, { x: 0, y: 0 }, { x: 3000, y: 0 });
  await line(page, { x: 3000, y: 0 }, { x: 3000, y: 2000 });
  await page.getByTestId('tool-draftFillet').click();
  await clickAt(page, 1500, 0);
  await clickAt(page, 3000, 1000);
  await moveTo(page, 2500, 500);
  await page.keyboard.type('250');
  await page.keyboard.press('Enter');
  const arc = (await drafts(page)).find((d) => d.shape.kind === 'arc');
  expect(arc?.shape.kind === 'arc' && arc.shape.radius).toBeCloseTo(250, 6);
});

test('pokyn uživatele 2026-12-15 / ED1: Otočit – výběr oknem (dva kliky), Enter, střed, úhel číslem', async ({
  page,
}) => {
  const a = await line(page, { x: 0, y: 0 }, { x: 1000, y: 0 });
  const far = await line(page, { x: 5000, y: 3000 }, { x: 6000, y: 3000 });
  await page.getByTestId('tool-draftRotate').click();
  await clickAt(page, -500, -500);
  await clickAt(page, 1500, 500);
  const sel = await page.evaluate(() => window.__bim!.selection().kinds['draftIds'] ?? []);
  expect(sel).toEqual([a]);
  await page.keyboard.press('Enter');
  await clickAt(page, 0, 0);
  await page.keyboard.type('90');
  await page.keyboard.press('Enter');
  const d = (await model(page)).drafts[a];
  expect(d?.shape.kind === 'line' && d.shape.b.y).toBeCloseTo(1000, 3);
  const f = (await model(page)).drafts[far];
  expect(f?.shape.kind === 'line' && f.shape.a.x).toBe(5000);
});

test('standard 2.7a + 2.13 / ED1: Spojit – okno tahem zleva vybere celé čáry, Enter spojí', async ({
  page,
}) => {
  await line(page, { x: 0, y: 0 }, { x: 1000, y: 0 });
  await line(page, { x: 1000, y: 0 }, { x: 1000, y: 800 });
  await page.getByTestId('tool-draftJoin').click();
  await moveTo(page, -300, -300);
  await page.mouse.down();
  await moveTo(page, 1300, 1100, 8);
  await page.mouse.up();
  await page.keyboard.press('Enter');
  const all = await drafts(page);
  expect(all).toHaveLength(1);
  expect(all[0]?.shape.kind).toBe('polyline');
});
