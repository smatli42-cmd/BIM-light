// Otvor ve stropě nad schodištěm do U (dům s podkrovím, fronta-nalezu-2 DP-5).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { signedArea } from '../slab/geometry.ts';
import { fixture } from '../testing/fixture.ts';
import { stairGeometry } from './geometry.ts';
import { stairHoles } from './opening.ts';
import { stairSolids } from './solids.ts';

/** Schodiště do U přes 3 000 mm: ramena 900, zrcadlo `well`, strop 250 pod skladbou podlahy 150. */
function house(well: number) {
  const f = fixture();
  f.run('storey.update', { storeyId: f.storeyId, height: 3000 });
  const [up = ''] = f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id;
  const rect = { a: vec(-2000, -4000), b: vec(6000, 4000) };
  f.run('slab.create', { storeyId: up, typeId, topOffset: -150, rect });
  const top = -well - 900;
  const [stairId = ''] = f.run('stair.create', {
    storeyId: f.storeyId,
    footprint: [
      { kind: 'flight', left: [vec(2320, 0), vec(0, 0)], right: [vec(2320, 900), vec(0, 900)] },
      { kind: 'landing', outline: [vec(-900, top), vec(0, top), vec(0, 900), vec(-900, 900)] },
      { kind: 'flight', left: [vec(0, -well), vec(2320, -well)], right: [vec(0, top), vec(2320, top)] },
    ],
    division: { risers: 18 },
  });
  f.run('stair.setAssembly', { stairId, from: 'zb-deska-obklad' });
  const g = stairGeometry(f.model, f.model.stairs[stairId]!);
  if (typeof g === 'string') throw new Error(g);
  const holes = stairHoles(f.model, stairId).map((h) => h.outline);
  return { g, holes, open: (p: Vec2) => holes.some((h) => pointInPolygon(p, h)) };
}

describe('fronta-nalezu-2 / DP-5: otvor schodiště do U', () => {
  it('nad zrcadlem mezi rameny nezůstane pruh desky, otvor je jeden souvislý', () => {
    const { holes, open } = house(150);
    expect(holes).toHaveLength(1);
    expect(open(vec(300, -75))).toBe(true);
    expect(open(vec(1000, -75))).toBe(true);
    expect(Math.abs(signedArea(holes[0] ?? []))).toBeGreaterThan(5e6);
  });

  it('obklad poslední podstupnice se do otvoru vejde', () => {
    const { g, holes } = house(150);
    const last = stairSolids(g).filter((s) => s.partId === 'riser').at(-1); // prettier-ignore
    const xs = last?.faces.flat().map((p) => p.x) ?? [];
    expect(Math.max(...xs)).toBeCloseTo(2340, 0);
    expect(Math.max(...(holes[0] ?? []).map((p) => p.x))).toBeCloseTo(2340, 0);
  });

  it('široká mezera mezi rameny (víc než šířka ramene) strop nechá', () => {
    expect(house(1500).open(vec(500, -750))).toBe(false);
  });
});
