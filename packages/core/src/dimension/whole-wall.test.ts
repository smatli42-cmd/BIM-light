import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { openingTempDimensions } from '../opening/temporary.ts';
import { fixture, room } from '../testing/fixture.ts';
import { viewDimensionSettings } from './look.ts';
import { measureDimension } from './measure.ts';
import type { LinearDimension } from './types.ts';

const values = (f: ReturnType<typeof fixture>, ids: readonly string[]) =>
  ids.map((id) => Math.round(measureDimension(f.model, f.model.dimensions[id] as never)));

describe('plan-steny / Z4: kóty k otvorům', () => {
  it('kóta od líce k hraně otvoru drží při změně tloušťky stěny', () => {
    const f = fixture();
    const [left, top] = room(f);
    const [o] = f.run('opening.create', { wallId: top, offset: 1000, width: 900 });
    const [d] = f.run('dimension.create', {
      kind: 'linear',
      viewId: f.viewId,
      refs: [
        { wallId: left, face: 'ref' },
        { wallId: top, face: 'start', openingId: o },
      ],
    });
    expect(values(f, [d as string])).toEqual([1000]);
    f.run('wall.setThickness', { wallId: top, thickness: 450 });
    f.run('wall.setThickness', { wallId: left, thickness: 450 });
    expect(values(f, [d as string])).toEqual([1000]);
  });

  it('změna čísla kóty posune otvor; zamčená kóta zabrání posunu otvoru', () => {
    const f = fixture();
    const [left, top] = room(f);
    const [o] = f.run('opening.create', { wallId: top, offset: 1000, width: 900 });
    const [d] = f.run('dimension.create', {
      kind: 'linear',
      viewId: f.viewId,
      refs: [
        { wallId: left, face: 'ref' },
        { wallId: top, face: 'start', openingId: o },
      ],
      ownerRef: 1,
    });
    f.run('dimension.setValue', { dimensionId: d, value: 1250 });
    expect(f.model.openings[o as string]?.offset).toBeCloseTo(1250);
    f.run('dimension.setLocked', { dimensionId: d, locked: true });
    const r = f.editor.execute('opening.move', { openingIds: [o], distance: 100 });
    expect(r.ok).toBe(false);
  });

  it('smazání otvoru smaže kóty k jeho hranám', () => {
    const f = fixture();
    const [left, top] = room(f);
    const [o] = f.run('opening.create', { wallId: top, offset: 1000, width: 900 });
    f.run('dimension.create', {
      kind: 'linear',
      viewId: f.viewId,
      refs: [
        { wallId: left, face: 'ref' },
        { wallId: top, face: 'start', openingId: o },
      ],
    });
    f.run('opening.delete', { openingIds: [o] });
    expect(Object.keys(f.model.dimensions)).toHaveLength(0);
  });

  it('okótování celé stěny: řetěz líc – hrany – líc (vnější líc) a celková délka', () => {
    const f = fixture();
    const [, top] = room(f);
    f.run('opening.create', { wallId: top, offset: 500, width: 1000 });
    f.run('opening.create', { wallId: top, offset: 2500, width: 800 });
    const ids = f.run('dimension.wholeWall', { wallId: top, viewId: f.viewId });
    expect(ids).toHaveLength(6);
    // Vnější líc horní stěny je delší o dvě tloušťky (300 + 300): 4600 = 800 + 1000 + 1000 + 800 + 1000.
    expect(values(f, ids)).toEqual([800, 1000, 1000, 800, 1000, 4600]);
    const groups = new Set(ids.map((id) => f.model.dimensions[id]?.alignGroupId));
    expect(groups.size).toBe(2);
  });

  it('okótování celé stěny na vnitřním líci a u volné stěny (čela konců)', () => {
    const f = fixture();
    const [, top] = room(f);
    f.run('opening.create', { wallId: top, offset: 500, width: 1000 });
    expect(values(f, f.run('dimension.wholeWall', { wallId: top, side: 'ref', viewId: f.viewId }))).toEqual([
      500, 1000, 2500, 4000,
    ]);
    const w = f.line(vec(0, 8000), vec(5000, 8000));
    expect(values(f, f.run('dimension.wholeWall', { wallId: w, viewId: f.viewId }))).toEqual([5000]);
  });

  it('dočasné kóty otvoru: k sousednímu otvoru a k líci, který stěnu ohraničuje', () => {
    const f = fixture();
    const [, top] = room(f);
    const [a] = f.run('opening.create', { wallId: top, offset: 500, width: 1000 });
    f.run('opening.create', { wallId: top, offset: 2500, width: 800 });
    const t = openingTempDimensions(f.model, a as string, 'ref');
    expect(t.map((x) => Math.round(x.value))).toEqual([500, 1000]);
  });

  it('fronta K7-5: stěna spojená v přímce s další se okótuje ke spoji', () => {
    const f = fixture();
    const [, top = ''] = room(f);
    f.run('opening.create', { wallId: top, offset: 500, width: 1000 });
    const before = f.run('dimension.wholeWall', { wallId: top, viewId: f.viewId });
    const total = values(f, before).at(-1)!;
    f.run('dimension.delete', { dimensionIds: before });
    const path = f.wall(top).path;
    const at = (d: number) => vec(path.start.x + Math.sign(path.end.x - path.start.x) * d, path.start.y);
    const [rest = ''] = f.run('wall.split', { wallId: top, point: at(2200) });
    const rows = [top, rest].map((id) =>
      values(f, f.run('dimension.wholeWall', { wallId: id, viewId: f.viewId })),
    );
    expect(rows[0]).toHaveLength(4);
    expect(rows[0]!.slice(0, 3).reduce((a, b) => a + b, 0)).toBe(rows[0]![3]);
    expect(rows[1]).toHaveLength(1);
    expect(rows[0]!.at(-1)! + rows[1]!.at(-1)!).toBe(total);
  });
});

describe('nález 2026-12-30: řetěz položený blízko stěny', () => {
  const lines = (distance: number) => {
    const f = fixture();
    const [, top] = room(f);
    f.run('opening.create', { wallId: top, offset: 1000, width: 900 });
    const ids = f.run('dimension.wholeWall', { wallId: top, side: 'opp', distance, viewId: f.viewId });
    const offsets = ids.map((id) => Math.abs((f.model.dimensions[id] as LinearDimension).offset));
    const { scale } = f.model.views[f.viewId]!;
    const set = viewDimensionSettings(f.model.display, f.model.views[f.viewId]!);
    return { gap: Math.max(...offsets) - Math.min(...offsets), text: (set.textGap + set.textHeight) * scale };
  };

  it('nález 2026-12-30: čára celkové délky nevede přes čísla řetězu', () => {
    const { gap, text } = lines(300);
    expect(gap).toBeGreaterThanOrEqual(text - 0.5);
  });

  it('nález 2026-12-30: celková délka je o polovinu vzdálenosti dál, nejméně 8 mm na papíře', () => {
    expect(lines(1200).gap).toBeCloseTo(800, 0);
    expect(lines(2000).gap).toBeCloseTo(1000, 0);
  });
});
