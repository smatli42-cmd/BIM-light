// Zkušební stavba 5 (docs/revize/2026-12-29-zkusebni-stavby.md): kuchyň přes roh – jedna pracovní deska, osy skříněk.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { turnUnder } from './face-frame.ts';
import { snapOnFace } from './face-snap.ts';

const N = 'zkušební stavby 5';

/** Řada podél x (3 × 600) a kolmá řada (2 × 600) od rohu dolů, společná deska. */
function corner(depth = 578) {
  const f = fixture();
  const make = (point: { x: number; y: number }, angle: number) =>
    f.run('cabinet.createFromTemplate', {
      ...{ storeyId: f.storeyId, template: 'kitchen-base', point, angle },
      ...{ width: 600, depth, height: 862 },
    })[0] as Id;
  const row = [0, 600, 1200].map((x) => make({ x, y: 0 }, 0));
  const side = [-1200, -600].map((y) => make({ x: depth, y }, 90));
  const top = f.run('worktop.create', { cabinetIds: [...row, ...side], assembly: true })[0] as Id;
  return { f, row, side, top };
}

describe(`${N}: pracovní deska do L`, () => {
  it(`${N}-2: deska nad kuchyňskými skříňkami hloubky 578 má 600 mm, jinde přesah 20`, () => {
    const { f, row } = corner();
    const w = Object.values(f.model.worktops)[0]!;
    expect(w.overhang.front).toBe(22);
    const ys = worktopGeometry(f.model, w)!.outline.flatMap((o) => o.outer.map((p) => p.y));
    expect(Math.max(...ys)).toBeCloseTo(578);
    expect(row).toHaveLength(3);
    expect(Object.values(corner(500).f.model.worktops)[0]!.overhang.front).toBe(20);
  });

  it(`${N}-4: varná deska se chytí na osu skříňky pod sebou v obou řadách, Alt ji nechá pod kurzorem`, () => {
    const { f, row, top } = corner();
    const host = { worktop: top, cabinet: row[0]! };
    const hob = f.run('item.place', {
      template: 'hob',
      mount: { kind: 'face', side: 'top', host, u: 700, v: 280 },
    })[0]!;
    const it = f.model.items[hob]!;
    const at = (u: number, v: number, tol: number) =>
      snapOnFace(f.model, it, { host, side: 'top', u, v, seen: 'both' }, { angle: 0, tol })!;
    const s = at(1493, 250, 12);
    expect(s.mount.u).toBeCloseTo(1500);
    expect(s.label).toContain('osa skříňky');
    expect(at(1493, 250, 0).mount.u).toBe(1493);
    const down = at(300, -893, 12);
    expect(down.mount.v).toBeCloseTo(-900);
    expect(down.label).toContain('svisle osa skříňky');
  });

  it(`${N}-6: kus nad kolmou řadou se otočí čelem jako skříňky pod ním, v hlavní řadě ne`, () => {
    const { f, row, top } = corner();
    const host = { worktop: top, cabinet: row[0]! };
    expect(turnUnder(f.model, host, 'top', { u: 1500, v: 280 })).toBe(0);
    expect(turnUnder(f.model, host, 'top', { u: 280, v: -900 })).toBe(90);
  });
});
