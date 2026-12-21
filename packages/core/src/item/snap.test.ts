// Z3 opravy (připomínka uživatele 2026-12-21): předměty se při vkládání i přesunu přichytí ke stěnám,
// skříním a jiným předmětům stejně jako skříně (STAV-znacky, akceptační list Z3 opravy).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { allWalls } from '../wall/queries.ts';
import { itemOutline } from './frame.ts';
import { snapItemMove, snapItemPlace } from './snap.ts';

const N = 'STAV-znacky / Z3 opravy – přichytávání předmětů';

function scene() {
  const f = fixture();
  f.line(vec(0, 0), vec(4000, 0));
  const face = Math.min(...allWalls(f.model).flatMap((w) => wallFootprint(f.model, w).map((p) => p.y)));
  const place = (template: string, p: Vec2) =>
    f.run('item.place', { template, storeyId: f.storeyId, point: p })[0] as string;
  return { f, face, place };
}

const ys = (r: Vec2[]) => r.map((p) => p.y);
const xs = (r: Vec2[]) => r.map((p) => p.x);

describe(N, () => {
  it(`${N} 1: WC přetažené kousek od stěny dosedne zády na líc, podél stěny jde volně`, () => {
    const { f, face, place } = scene();
    const wc = place('wc', vec(1000, face - 300));
    const v = snapItemMove(f.model, [wc], vec(120, 260), 100);
    expect(v.x).toBeCloseTo(120, 6);
    expect(v.y).toBeCloseTo(300, 6);
  });

  it(`${N} 2: vkládané umyvadlo u stěny dostane posun zády na líc`, () => {
    const { f, face } = scene();
    const v = snapItemPlace(
      f.model,
      f.storeyId,
      { point: vec(500, face - 50), rotation: 0, width: 600, depth: 450 },
      100,
    );
    expect(v.y).toBeCloseTo(50, 6);
    expect(v.x).toBeCloseTo(0, 6);
  });

  it(`${N} 3: předmět u jiného předmětu se přichytí bokem k boku`, () => {
    const { f, place } = scene();
    const a = place('washbasin', vec(0, -2000));
    const b = place('washbasin', vec(2000, -2000));
    const gap =
      Math.min(...xs(itemOutline(f.model, f.model.items[b]!))) -
      Math.max(...xs(itemOutline(f.model, f.model.items[a]!)));
    const v = snapItemMove(f.model, [b], vec(-(gap - 30), 0), 100);
    expect(v.x).toBeCloseTo(-gap, 6);
  });

  it(`${N} 4: skříň se přichytí k boku volného předmětu`, async () => {
    const { f, place } = scene();
    const { snapEdges } = await import('../cabinet/snap.ts');
    const a = place('washbasin', vec(0, -2000));
    const edges = snapEdges(f.model, f.storeyId);
    const r = itemOutline(f.model, f.model.items[a]!);
    const right = Math.max(...xs(r));
    expect(edges.some((e) => e.a.x === right && e.b.x === right)).toBe(true);
    expect(Math.min(...ys(r))).toBeLessThan(Math.max(...ys(r)));
  });

  it(`${N} 5: daleko od hran se posun nemění`, () => {
    const { f, place } = scene();
    const wc = place('wc', vec(1000, -2000));
    expect(snapItemMove(f.model, [wc], vec(0, -500), 100)).toEqual(vec(0, -500));
  });
});
