// Spodní líc monolitu na zabíhavém rameni a po oblouku (fronta PS1209-1, K2-1; Rozhodl Code 98, 167, 168):
// klín pod podestou bez zubu a tloušťka desky měřená od kořenů stupňů. Zkouší se svislý řez po výstupní čáře:
// v každém bodě se spočítá výškový úsek každého konvexního tělesa.
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { add, dist, mul, norm, sub, vec, type Vec2 } from '../geometry/index.ts';
import type { StairZone } from './footprint.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { stationsOn } from './plan-winders.ts';
import { pointAtLength } from './polyline.ts';
import { treadTop } from './run-steps.ts';
import { stairSolids } from './solids.ts';
import { testEditor } from './test-editor.ts';

/** Výškový úsek konvexního tělesa ve svislici bodu p (null = mimo). */
function span(faces: readonly (readonly Vec3[])[], p: Vec2): [number, number] | null {
  let [lo, hi] = [-Infinity, Infinity];
  for (const f of faces) {
    const [a, b, c] = f as [Vec3, Vec3, Vec3];
    const u = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const v = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
    const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    const side = (n.x * (p.x - a.x) + n.y * (p.y - a.y)) / l;
    if (Math.abs(n.z / l) < 1e-6) {
      if (side > 0.01) return null;
    } else if (n.z > 0) hi = Math.min(hi, a.z - (side * l) / n.z);
    else lo = Math.max(lo, a.z - (side * l) / n.z);
  }
  return hi - lo > 0.01 ? [lo, hi] : null;
}

function bottomAt(g: StairGeometry, p: Vec2) {
  const spans = stairSolids(g)
    .filter((s) => !s.partId || s.partId === 'body')
    .flatMap((s) => span(s.faces, p) ?? [])
    .filter((_, i) => i % 2 === 0);
  return Math.min(...spans);
}

const flight = (left: Vec2[], right: Vec2[], more = {}): StairZone => ({
  kind: 'flight',
  left,
  right,
  risers: null,
  ...more,
});
const landing = (outline: Vec2[]): StairZone => ({ kind: 'landing', outline, level: null });

/** Dvě ramena s podestou: první zabíhavé do L (nebo po oblouku), druhé rovné. */
const SHAPES: Record<string, StairZone[]> = {
  'zabíhavé do L': [
    flight([vec(0, 1000), vec(1500, 1000), vec(1500, 2500)], [vec(0, 0), vec(2500, 0), vec(2500, 2500)]),
    landing([vec(1500, 2500), vec(2500, 2500), vec(2500, 3500), vec(1500, 3500)]),
    flight([vec(1500, 3500), vec(1500, 5500)], [vec(2500, 3500), vec(2500, 5500)]),
  ],
  'po oblouku': [
    flight([vec(600, 0), vec(600, 0)], [vec(1600, 0), vec(1600, 0)], {
      arc: { center: vec(0, 0), sweep: 90 },
    }),
    landing([vec(0, 600), vec(0, 1600), vec(-1000, 1600), vec(-1000, 600)]),
    flight([vec(-1000, 600), vec(-3000, 600)], [vec(-1000, 1600), vec(-3000, 1600)]),
  ],
};

function build(zones: StairZone[], assembly: string, going?: number): StairGeometry {
  const e = testEditor();
  e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.create', { storeyId: e.storeyId, footprint: zones });
  if (assembly) e.call('stair.setAssembly', { stairId: id, from: assembly });
  if (going) e.call('stair.setDivision', { stairId: id, going });
  const g = stairGeometry(
    e.model(),
    allStairs(e.model()).find((s) => s.id === id)!,
  );
  if (typeof g === 'string') throw new Error(g);
  return g;
}

/** Spodní líc po výstupní čáře prvního ramene a dál `beyond` mm do podesty, krok 5 mm. */
function profile(g: StairGeometry, beyond: number): number[] {
  const run = g.layout.runs[0]!;
  const w = run.walk;
  const end = w[w.length - 1]!;
  const d = norm(sub(end, w[w.length - 2]!));
  const len = w.slice(1).reduce((a, p, i) => a + dist(p, w[i]!), 0);
  const out: number[] = [];
  for (let s = 22; s < len + beyond; s += 5)
    out.push(bottomAt(g, s < len ? pointAtLength(w, s) : add(end, mul(d, s - len))));
  return out;
}

const jump = (z: number[]) => Math.max(...z.slice(1).map((x, i) => Math.abs(x - z[i]!)));

describe('fronta PS1209-1: zabíhavé a točité rameno končící na podestě', () => {
  for (const [name, zones] of Object.entries(SHAPES))
    for (const asm of ['', 'zb-deska', 'zb-deska-obklad'])
      it(`fronta PS1209-1: ${name}, ${asm || 'Monolitické'} – spodní líc přejde pod podestu bez zubu`, () => {
        const g = build(zones, asm);
        const z = profile(g, 900);
        // Sklon na kroku 5 mm dává ~3 mm, lom roviny v kosém stupni pár mm navíc; zub byl ~200 mm.
        expect(jump(z)).toBeLessThan(12);
        const thick = asm ? 150 : g.type.slabThickness;
        expect(z.at(-1)).toBeCloseTo(
          g.layout.landings[0]!.z - (asm === 'zb-deska-obklad' ? 40 : 0) - thick,
          3,
        );
      });

  it('fronta PS1209-1: pevné b – zbytek zóny po oblouku je podesta a klín pod ní jde po šroubovici', () => {
    const g = build(
      [
        flight([vec(600, 0), vec(600, 0)], [vec(1600, 0), vec(1600, 0)], {
          arc: { center: vec(0, 0), sweep: 330 },
        }),
      ],
      '',
      270,
    );
    const run = g.layout.runs[0]!;
    const [a, rest] = [run.arc!, g.layout.landings[0]!];
    const knee = stairSolids(g).filter((s) => s.key === 'run:1:landing');
    expect(knee.length).toBeGreaterThan(3);
    for (const p of knee.flatMap((s) => s.faces.flat())) {
      expect(p.z).toBeLessThanOrEqual(rest.z - g.type.slabThickness + 0.01);
      expect(dist(p, a.center)).toBeLessThan(a.outer + 0.01);
    }
    const at = (deg: number) => {
      const r = ((run.treads * a.step + deg) * Math.PI) / 180;
      return bottomAt(g, vec(a.walk * Math.cos(r), a.walk * Math.sin(r)));
    };
    expect(Math.abs(at(0.1) - at(-0.1))).toBeLessThan(5);
  });
});

describe('fronta K2-1: podhled zabíhavého ramene je souvislý', () => {
  it('fronta K2-1: na společné hraně sousedních stupňů je podhled ve stejné výšce i u vnějšího rohu lomu', () => {
    const g = build(SHAPES['zabíhavé do L']!, '');
    const run = g.layout.runs[0]!;
    for (const [l, r] of run.edges.slice(1, -1))
      for (const f of [0.03, 0.5, 0.97]) {
        const p = add(r, mul(sub(l, r), f));
        const n = norm(sub(l, r));
        const [a, b] = [1, -1].map((s) => bottomAt(g, add(p, mul({ x: -n.y, y: n.x }, s))));
        // Krok 2 mm přes hranu: u vnitřního rohu je rameno strmé (úzký stupeň), skok by byl desítky mm.
        expect(Math.abs(a! - b!)).toBeLessThan(5);
      }
  });
});

describe('fronta K4-1: monolit po oblouku', () => {
  it('fronta K4-1: deska tenčí i tlustší než výška stupně – podhled mezi stupni neskočí', () => {
    for (const thickness of [100, 250]) {
      const g = build(SHAPES['po oblouku']!, '');
      const z = profile({ ...g, type: { ...g.type, slabThickness: thickness } }, 0);
      expect(jump(z)).toBeLessThan(12);
    }
  });
});

describe('fronta K2-1: monolit měří tloušťku od kořenů stupňů', () => {
  for (const [name, zones] of Object.entries(SHAPES))
    it(`fronta K2-1: ${name} – v kořeni stupně zbývá celá tloušťka desky kolmo ke sklonu`, () => {
      const g = build(zones, '');
      const run = g.layout.runs[0]!;
      const st = stationsOn(run, run.walk);
      const T = g.type.slabThickness / Math.cos(Math.atan2(run.rise, run.going));
      // Od čtvrtého stupně (níž je podhled oříznutý podlahou).
      for (let k = 4; k <= run.treads; k++) {
        const p = pointAtLength(run.walk, st[k - 1]! + 0.5);
        const thick = treadTop(g, run, k - 1) - bottomAt(g, p);
        expect(Math.abs(thick - T)).toBeLessThan(3);
      }
    });
});
