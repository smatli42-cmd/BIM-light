// Dočasné kóty nábytku na obrazovce (přepínač docasne-koty; pokyn uživatele 2026-12-22 „chci je všude“,
// standard-rucni-kresleni 2.6, základy 20 a 25).
import { vec, type Id } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../flags.ts', async (load) => ({
  ...(await load<typeof import('../flags.ts')>()),
  flag: () => true,
}));

const { houseSession } = await import('../testing/house-session.ts');
const { hitAt } = await import('./hits.ts');
const { tempDimViews } = await import('./temp-layout.ts');
const { ghostTempViews } = await import('./furniture-temp.ts');
const { editTemp } = await import('./value-edit.ts');

const T = 'standard-rucni-kresleni 2.6 / dočasné kóty nábytku na obrazovce';
const SLOW = { timeout: 60_000 };

function scene() {
  const s = houseSession();
  const at = (x: number, y: number) => ({ storeyId: s.storeyId, point: vec(x, y) });
  // Mimo dům: vlastní místnost, ať měření neruší ukázková data.
  const typeId = Object.values(s.model.wallTypes).find((t) => t.name === 'Zdivo 300')!.id;
  const points = [vec(50000, 0), vec(50000, 4000), vec(56000, 4000), vec(56000, 0)];
  s.run('wall.chain', { storeyId: s.storeyId, typeId, points, closed: true });
  const place = (template: string, x: number, y: number): Id => {
    const r = s.run('item.place', { template, ...at(50000 + x, y) });
    if (!r.ok) throw new Error(r.error.message);
    return r.created![0]!;
  };
  s.selection.clear();
  return { s, at, place };
}
const byKey = (views: ReturnType<typeof tempDimViews>) =>
  Object.fromEntries(views.map((v) => [v.key.split('-').pop(), v]));

describe(T, SLOW, () => {
  it(`${T} 1 a 3: vybraný předmět má kóty, klik na číslo ho posune, 0 přirazí, Zpět vrátí`, () => {
    const { s, place } = scene();
    const table = place('coffeeTable', 3000, 2500);
    s.selection.only('itemIds', [table]);
    const v = byKey(tempDimViews(s));
    expect(Object.keys(v).sort()).toEqual(['back', 'front', 'left', 'right']);
    expect(v.back!.temp.value).toBeCloseTo(1500, 6);
    const c = {
      x: v.back!.textRect.x + v.back!.textRect.w / 2,
      y: v.back!.textRect.y + v.back!.textRect.h / 2,
    };
    expect(hitAt(s, c)).toMatchObject({ kind: 'temp-text', temp: { key: v.back!.key } });
    editTemp(s, v.back!);
    s.valueEdit!.commit('400');
    expect(s.model.items[table]!.point.y).toBeCloseTo(3600, 6);
    editTemp(s, byKey(tempDimViews(s)).back!);
    s.valueEdit!.commit('0');
    expect(s.model.items[table]!.point.y).toBeCloseTo(4000, 6);
    expect(byKey(tempDimViews(s)).back).toBeUndefined();
    s.editor.undo();
    s.editor.undo();
    expect(s.model.items[table]!.point.y).toBeCloseTo(2500, 6);
  });

  it(`${T} 5: víc vybraných kusů nemá žádnou kótu`, () => {
    const { s, place } = scene();
    s.selection.only('itemIds', [place('chair', 1000, 2000), place('chair', 3000, 2000)]);
    expect(tempDimViews(s)).toEqual([]);
  });

  it(`${T} 4: při tažení se kóty mění s náhledem, u kurzoru je má i vkládaný kus`, () => {
    const { s, place } = scene();
    const chair = place('chair', 3000, 2500);
    s.selection.only('itemIds', [chair]);
    const moved = s.editor.preview('selection.move', { itemIds: [chair], vector: { x: 0, y: 300, z: 0 } })!;
    expect(byKey(tempDimViews(s, moved)).back!.temp.value).toBeCloseTo(1200, 6);
    const outline = [vec(51000, 1000), vec(51600, 1000), vec(51600, 1600), vec(51000, 1600)];
    const ghost = byKey(ghostTempViews(s, { outline, angle: 0, height: 800 }));
    expect(ghost.left!.temp.value).toBeCloseTo(1000, 6);
    expect(ghost.front!.temp.value).toBeCloseTo(1000, 6);
  });

  it(`${T} 4: náhled zásuvky pod desku neměří k tiskárně, která leží na desce`, () => {
    const { s, at, place } = scene();
    const point = at(52000, 1500);
    const r = s.run('cabinet.createTable', { ...point, width: 1600, depth: 800, height: 750, base: 'frame' });
    const table = r.ok ? r.created![0]! : '';
    const host = {
      board: [table, s.model.cabinets[table]!.boards.find((b) => b.gen === 'table:top')!.id],
    } as const;
    const printer = place('printer', 2400, 1900);
    s.run('item.update', { itemId: printer, mount: { kind: 'face', host } });
    expect(s.model.items[printer]!.mount?.kind).toBe('face');
    const outline = [vec(53000, 1700), vec(53300, 1700), vec(53300, 2000), vec(53000, 2000)];
    const left = (under: boolean) =>
      byKey(ghostTempViews(s, { outline, angle: 0, height: 80, host, under })).left!.temp.value;
    expect(left(true)).toBeCloseTo(1000, 0);
    expect(left(false)).toBeLessThan(900);
  });

  it(`${T} 5: číslo kóty uhne popisce kusu`, () => {
    const { s, place } = scene();
    const sofa = place('sofa', 3000, 3000);
    s.selection.only('itemIds', [sofa]);
    const free = byKey(tempDimViews(s)).back!;
    const world = s.viewport.toWorld({ x: free.textAt.x, y: free.textAt.y });
    s.run('label.addAll', { storeyId: s.storeyId });
    const tag = Object.values(s.model.drafts).find(
      (d) => d.shape.kind === 'label' && d.shape.link?.elementId === sofa,
    )!;
    expect(tag).toBeDefined();
    const elbow = (tag.shape as { elbow: { x: number; y: number } }).elbow;
    const vector = { x: world.x - elbow.x, y: world.y - elbow.y, z: 0 };
    s.run('selection.move', { draftIds: [tag.id], vector });
    s.selection.only('itemIds', [sofa]);
    const after = byKey(tempDimViews(s)).back!;
    expect(after.temp.value).toBeCloseTo(free.temp.value, 6);
    const r = after.textRect;
    const p = s.viewport.toScreen(world);
    expect(p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h).toBe(false);
  });
});
