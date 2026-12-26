// Kování střešního okna ve 3D (pokyn uživatele 2026-12-26 „ve 3D u oken nejsou kličky“).
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ROOF_WINDOWS_SCENE } from '../samples/scenes-stresni-okna.ts';
import { roofFill3d } from '../solids-3d/fill-solids-3d.ts';
import { roofPoint, roofWindowFrame } from './frame.ts';
import { SASH_DEPTH } from './parts.ts';
import { roofWindowSolids } from './solids.ts';

const N = 'pokyn uživatele 2026-12-26 (kličky ve 3D) / střešní okno';

describe(N, () => {
  const m = buildSample(ROOF_WINDOWS_SCENE, sequentialIds());
  const windows = Object.values(m.slabOpenings).filter((o) => o.roofPlace);
  const typeOf = (o: (typeof windows)[number]) => m.windowTypes[o.fill!.typeId]!;

  /** Meze kování v osách okna: x od levého okraje roviny, t po spádu od spodku rámu, v pod horním lícem rámu. */
  function range(o: (typeof windows)[number]) {
    const f = roofWindowFrame(m, o)!;
    const base = roofPoint(f, o.roofPlace!.s, o.roofPlace!.t + f.joint, f.wTop);
    const pts = roofWindowSolids(m, o)
      .filter((p) => p.role === 'hardware')
      .flatMap((p) => Array.from({ length: p.mesh.length / 3 }, (_, i) => p.mesh.slice(3 * i, 3 * i + 3)));
    const along = (a: { x: number; y: number; z: number }, s: number) =>
      pts.map((q) => s * ((q[0]! - base.x) * a.x + (q[1]! - base.y) * a.y + (q[2]! - base.z) * a.z));
    const lim = (l: number[]) => ({
      min: Math.min(...l),
      max: Math.max(...l),
      size: Math.max(...l) - Math.min(...l),
    });
    return { x: lim(along(f.u, 1)), t: lim(along(f.v, 1)), v: lim(along(f.n, -1)) };
  }

  it(`${N}: kyvné má madlo nahoře přes šířku skla, výklopně-kyvné kličku dole, výlez kličku na boku; vše uvnitř`, () => {
    const seen = new Set<string>();
    for (const o of windows) {
      const [r, t] = [range(o), typeOf(o)];
      const height = o.roofPlace!.height;
      expect(r.v.min).toBeGreaterThanOrEqual(SASH_DEPTH - 1e-6);
      if (t.grid.kind !== 'panel') throw new Error('mřížka');
      seen.add(t.grid.op);
      if (t.grid.op === 'pivot') {
        expect(r.t.min).toBeGreaterThan(height - 200);
        expect(r.x.size).toBeGreaterThan(500);
      } else if (t.grid.op === 'pivot-top-hung') {
        expect(r.t.max).toBeLessThan(150);
        expect(r.x.size).toBeLessThan(200);
      } else expect(r.t.size).toBeGreaterThan(120);
    }
    expect([...seen].sort()).toEqual(['pivot', 'pivot-top-hung', 'turn']);
  });

  it(`${N}: ve 3D okna je kování jedna síť a patří oknu`, () => {
    for (const o of windows) {
      const round = roofFill3d(m, Object.values(m.views3d)[0]!, o).filter((s) => s.round);
      expect(round.map((s) => s.elementId)).toEqual([o.id]);
    }
  });
});
