// Dočasné kóty schodiště (akceptační list docs/STAV-interier.md, Dočasné kóty trámu, sloupku a schodiště; základy 20, 25).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { PieceSide } from '../temp-dims/types.ts';
import { fixture, room } from '../testing/fixture.ts';
import { stairPlanLoops } from '../stair/pick.ts';
import { elementGaps } from './index.ts';

const T = 'STAV-interier / dočasné kóty schodiště';

function scene() {
  const f = fixture();
  const walls = room(f, 8000, 7000);
  const preset = (shape: string, x: number, y: number, extra = {}) =>
    f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape,
      origin: vec(x, y),
      direction: 90,
      width: 1000,
      railings: 'none',
      ...extra,
    })[0]!;
  const gap = (id: string, side: PieceSide) => elementGaps(f.model, id).find((g) => g.side === side);
  const set = (elementId: string, side: PieceSide, value: number) =>
    f.editor.execute('element.setDistance', { elementId, side, value });
  const box = (id: string) => {
    const pts = stairPlanLoops(f.model, f.model.stairs[id]!).flat();
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  return { f, walls, preset, gap, set, box };
}

describe(T, () => {
  it(`${T} 5: přímé schodiště měří obrysem na čtyři strany, kóta sedí doprostřed ramene`, () => {
    const { walls, preset, gap, box } = scene();
    const s = preset('straight', 3000, 1000);
    const b = box(s);
    expect(gap(s, 'left')).toMatchObject({ other: { kind: 'wall', id: walls[0] } });
    expect(gap(s, 'left')!.value).toBeCloseTo(b.x0, 3);
    expect(gap(s, 'right')!.value).toBeCloseTo(8000 - b.x1, 3);
    expect(gap(s, 'front')!.value).toBeCloseTo(b.y0, 3);
    expect(gap(s, 'back')!.value).toBeCloseTo(7000 - b.y1, 3);
    expect(gap(s, 'left')!.from.y).toBeCloseTo((b.y0 + b.y1) / 2, 0);
  });

  it(`${T} 5: přepis posune celé schodiště s otvorem ve stropě, zábradlím a kótami; 0 přirazí`, () => {
    const { f, preset, gap, set, box } = scene();
    f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = Object.keys(f.model.storeys).find((id) => id !== f.storeyId)!;
    f.run('slab.create', {
      storeyId: upper,
      typeId: Object.keys(f.model.slabTypes)[0],
      rect: { a: vec(0, 0), b: vec(8000, 7000) },
      topOffset: 0,
    });
    const s = preset('straight', 3000, 1000, { railings: 'left' });
    f.run('stair.dimension', { stairId: s, viewId: f.viewId, distance: 600 });
    const hole = () => Object.values(f.model.slabOpenings)[0]!.outline.map((p) => p.x);
    const [before, was, railing] = [hole(), box(s), Object.values(f.model.railings)[0]];
    expect(railing).toBeDefined();
    const dims = Object.keys(f.model.dimensions).length;
    expect(set(s, 'left', 1500).ok).toBe(true);
    const dx = 1500 - was.x0;
    expect(box(s).x0).toBeCloseTo(1500, 3);
    expect(box(s).y0).toBeCloseTo(was.y0, 3);
    hole().forEach((x, i) => expect(x).toBeCloseTo(before[i]! + dx, 1));
    expect(Object.values(f.model.railings)[0]).toEqual(railing);
    expect(Object.keys(f.model.dimensions)).toHaveLength(dims);
    expect(set(s, 'left', 0).ok).toBe(true);
    expect(box(s).x0).toBeCloseTo(0, 3);
    expect(gap(s, 'left')).toBeUndefined();
    f.editor.undo();
    expect(box(s).x0).toBeCloseTo(1500, 3);
  });

  it(`${T} 5: zeď v zrcadle ani pod podestou měření neruší – platí vnější obrys na všech stranách`, () => {
    // Délka zdi od nástupu: krátká, těsně před podestu, k podestě, pod podestu.
    for (const length of [800, 2318, 2368, 2668]) {
      const { f, preset, gap, box } = scene();
      const s = preset('U-landing', 3000, 1000, { gap: 250 });
      const b = box(s);
      const x = (b.x0 + b.x1) / 2;
      f.line(vec(x, b.y0), vec(x, b.y0 + length), { typeId: f.type('Příčka 125') });
      expect(gap(s, 'left')?.value, `left ${length}`).toBeCloseTo(b.x0, 3);
      expect(gap(s, 'right')?.value, `right ${length}`).toBeCloseTo(8000 - b.x1, 3);
      expect(gap(s, 'front')?.value, `front ${length}`).toBeCloseTo(b.y0, 3);
      expect(gap(s, 'back')?.value, `back ${length}`).toBeCloseTo(7000 - b.y1, 3);
    }
  });

  it(`${T} 5: soused je jiné schodiště, sloupek a nábytek ve výšce stupňů`, () => {
    const { f, preset, gap, box } = scene();
    const [a, b] = [preset('straight', 2000, 1000), preset('straight', 5000, 1000)];
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'stair', id: b } });
    expect(gap(a, 'right')!.value).toBeCloseTo(box(b).x0 - box(a).x1, 3);
    const [post] = f.run('beam.post', { storeyId: f.storeyId, point: vec(3500, 1500), height: 2600 });
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'beam', id: post } });
    const [cab] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: vec(2700, 1300),
      ...{ width: 600, height: 870, depth: 600, plinth: 100 },
    });
    expect(gap(a, 'right')).toMatchObject({ other: { kind: 'furniture', id: cab } });
  });

  it(`${T} 5: každý tvar předvolby kóty má a přepis sedí`, () => {
    for (const shape of [
      'straight-landing',
      'L-landing',
      'L-winders',
      'U-winders',
      'three-run',
      'curved',
      'spiral',
    ]) {
      const { f, preset, set, gap } = scene();
      const s = preset(shape, 3500, 2500);
      const gaps = elementGaps(f.model, s);
      expect(gaps.length, shape).toBeGreaterThan(1);
      const g = gaps[0]!;
      expect(set(s, g.side, g.value - 100).ok, shape).toBe(true);
      expect(gap(s, g.side)!.value, shape).toBeCloseTo(g.value - 100, 2);
    }
  });
});
