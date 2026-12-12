// Připomínky uživatele k náhledu předmětů 2026-12-12 (docs/STAV-predmety.md, P3 1–3): mezerník otočí nábytek
// o 90°, výška nad podlahou předmětu i skříně se projeví v tělesech (3D, řez, pohled).
import { describe, expect, it } from 'vitest';
import { cabinetSolids } from '../cabinet/solids.ts';
import { fixture } from '../testing/fixture.ts';
import { itemOutline } from './frame.ts';
import { itemSolids } from './solids.ts';

const N = 'STAV-predmety P3';
const minZ = (faces: readonly (readonly (readonly { z: number }[])[])[]) =>
  Math.min(...faces.flat(2).map((p) => p.z));
const box = (pts: readonly { x: number; y: number }[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const r = (v: number) => Math.round(v);
  return [r(Math.min(...xs)), r(Math.min(...ys)), r(Math.max(...xs)), r(Math.max(...ys))];
};

function scene() {
  const f = fixture();
  const [item] = f.run('item.place', { template: 'table', storeyId: f.storeyId, point: { x: 0, y: 0 } });
  const [cab] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: { x: 3000, y: 0 },
    angle: 0,
    width: 800,
    height: 900,
    depth: 400,
  });
  return { f, item: item as string, cab: cab as string };
}

describe(`${N}: otočit o 90°`, () => {
  it(`${N} 2: jeden předmět se otočí kolem středu svého půdorysu, obrys zůstane na místě středu`, () => {
    const { f, item } = scene();
    const before = box(itemOutline(f.model, f.model.items[item]!));
    f.run('item.rotate90', { itemIds: [item] });
    const it = f.model.items[item]!;
    expect(it.rotation).toBe(90);
    const after = box(itemOutline(f.model, it));
    const mid = (b: number[]) => [(b[0]! + b[2]!) / 2, (b[1]! + b[3]!) / 2];
    expect(mid(after)).toEqual(mid(before));
    // Šířka a hloubka se prohodí.
    expect(after[2]! - after[0]!).toBe(before[3]! - before[1]!);
    expect(after[3]! - after[1]!).toBe(before[2]! - before[0]!);
  });

  it(`${N} 2: čtyřikrát dokola = původní poloha; po směru hodin opačně`, () => {
    const { f, item } = scene();
    const start = f.model.items[item]!;
    for (let i = 0; i < 4; i++) f.run('item.rotate90', { itemIds: [item] });
    expect(f.model.items[item]!.point).toEqual(start.point);
    expect(f.model.items[item]!.rotation).toBe(0);
    f.run('item.rotate90', { itemIds: [item], clockwise: true });
    expect(f.model.items[item]!.rotation).toBe(-90);
  });

  it(`${N} 2: předmět a skříň spolu kolem společného středu, jeden krok Zpět`, () => {
    const { f, item, cab } = scene();
    const m0 = f.model;
    f.run('item.rotate90', { itemIds: [item], cabinetIds: [cab] });
    expect(f.model.cabinets[cab]!.angle).toBe(90);
    // Skříň ležela vpravo od stolu, po otočení leží nad ním (proti směru hodin).
    const mid = (b: number[]) => ({ x: (b[0]! + b[2]!) / 2, y: (b[1]! + b[3]!) / 2 });
    const c = mid(box(cabinetSolids(f.model, f.model.cabinets[cab]!).flatMap((s) => s.faces.flat())));
    const t = mid(box(itemOutline(f.model, f.model.items[item]!)));
    expect(c.y - t.y).toBeGreaterThan(2000);
    expect(Math.abs(c.x - t.x)).toBeLessThan(1000);
    f.editor.undo();
    expect(f.model).toBe(m0);
  });

  it(`${N} 2: bez kusů → česká chyba`, () => {
    const { f } = scene();
    expect(f.editor.execute('item.rotate90', {}).ok).toBe(false);
  });
});

describe(`${N}: výška nad podlahou`, () => {
  it(`${N} 3: elevation předmětu a skříně zvedne tělesa (3D, řez, pohled je berou z nich)`, () => {
    const { f, item, cab } = scene();
    f.run('item.update', { itemId: item, elevation: 450 });
    f.run('cabinet.update', { cabinetId: cab, elevation: 1200 });
    expect(minZ(itemSolids(f.model, f.model.items[item]!).map((s) => s.faces))).toBe(450);
    expect(minZ(cabinetSolids(f.model, f.model.cabinets[cab]!).map((s) => s.faces))).toBe(1200);
  });
});
