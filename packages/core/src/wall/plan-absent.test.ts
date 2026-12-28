// Nižší stěna v půdorysu (fronta R2812-5): kde je rovina řezu nad její korunou, vyšší stěnu nevyřízne.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { allWallGeometry, type WallGeometry } from './geometry.ts';

const N = 'fronta R2812-5';
const area = (g: WallGeometry | undefined) =>
  polygonsArea((g?.outlines ?? []).map((outer) => ({ outer, holes: [] })));

/** Vyšší stěna 3000 podél x a na ni v T napojená stěna výšky `low` (mm) zděná. */
function tee(low: number, baseOffset = 0) {
  const f = fixture();
  const wall = (a: [number, number], b: [number, number], value: number, base = 0): Id =>
    f.run('wall.create', {
      storeyId: f.storeyId,
      // Zdivo nižší stěny projde omítkou vyšší až na její zdivo.
      typeId: f.type(a[0] === 0 ? 'Nosná zeď 330' : 'Zdivo 300'),
      path: { kind: 'line', start: vec(...a), end: vec(...b) },
      referenceLine: 'axis',
      height: { baseStoreyId: f.storeyId, baseOffset: base, top: { kind: 'height', value } },
    })[0]!;
  const high = wall([0, 0], [6000, 0], 3000);
  const side = wall([3000, 3000], [3000, 0], low, baseOffset);
  f.run('wall.connect', { wallId: side, end: 'end', toWallId: high, at: 'ATPATH' });
  const at = (cut: number) => allWallGeometry(f.model, f.storeyId, cut);
  return { f, high, side, at };
}

describe(N, () => {
  it(`${N}: nad korunou nižší stěny je vyšší v půdorysu celá, pod korunou platí napojení`, () => {
    const { high, at } = tee(800);
    expect(area(at(1000).get(high))).toBeCloseTo(6000 * 330, -1);
    const low = area(at(500).get(high));
    const same = tee(3000);
    expect(low).toBeLessThan(6000 * 330 - 4000);
    expect(low).toBeCloseTo(area(same.at(500).get(same.high)), -1);
  });

  it(`${N}: stejně vysoké stěny se kreslí jako dosud, stěna začínající nad řezem vyšší také nevyřízne`, () => {
    const same = tee(3000);
    const above = tee(800, 2000);
    expect(area(above.at(1000).get(above.high))).toBeCloseTo(6000 * 330, -1);
    expect(area(same.at(1000).get(same.high))).toBeCloseTo(area(same.at(500).get(same.high)), -1);
  });

  it(`${N}: obrys nižší stěny se uvnitř proříznuté vyšší nekreslí`, () => {
    const { f, side, high } = tee(800);
    const inside = drawView(f.model, f.viewId).primitives.flatMap((p) =>
      p.kind === 'line' && p.source.elementId === side ? p.points.filter((q) => Math.abs(q.y) < 164) : [],
    );
    expect(inside).toEqual([]);
    expect(high).toBeTruthy();
  });
});
