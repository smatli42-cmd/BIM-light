// Ostění v obloukové stěně (O1, základ 23): zalomené vrstvy mají stejné míry jako v rovné stěně, jen jdou po oblouku.
import { describe, expect, it } from 'vitest';
import { arcData, vec, type Vec2 } from '../geometry/index.ts';
import { wallRevealSolids } from '../solids-3d/reveal-solids.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { setup, volume, W } from '../testing/reveal-fixture.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { openingInView } from './view.ts';
import { openingVoid3d } from './void.ts';

const N = 'navrh-nastaveni-zobrazeni / ostění v oblouku';
type S = ReturnType<typeof setup>;

/** Vzdálenost od středu oblouku a úhel (délka po referenční čáře od začátku stěny). */
function polar(s: S) {
  const path = s.f.wall(s.w).path;
  if (path.kind !== 'arc') throw new Error('stěna má být oblouk');
  const a = arcData(path);
  const from = Math.atan2(path.start.y - a.center.y, path.start.x - a.center.x);
  return (q: Vec2) => {
    const d = Math.atan2(q.y - a.center.y, q.x - a.center.x) - from;
    const turn = Math.atan2(Math.sin(d), Math.cos(d));
    return { r: Math.hypot(q.x - a.center.x, q.y - a.center.y), at: Math.abs(turn) * a.radius };
  };
}
const points = (mesh: readonly number[]) =>
  Array.from({ length: mesh.length / 3 }, (_, i) => vec(mesh[3 * i]!, mesh[3 * i + 1]!));
const range = (v: readonly number[]) => [Math.min(...v), Math.max(...v)] as const;
/** Poloměry líců stěny. */
const faces = (s: S) => {
  const at = polar(s);
  return range(
    wallGeometry(s.f.model, s.f.wall(s.w))
      .outlines.flat()
      .map((q) => at(q).r),
  );
};

describe.each(['radial', 'parallel'] as const)(`${N}: %s`, (jambs) => {
  const arc = (o: Parameters<typeof setup>[0] = {}) => {
    const s = setup({ bulge: 0.35, ...o });
    s.f.run('opening.update', { openingIds: [s.id], jambs });
    return s;
  };

  it(`${N}: půdorys i objem vrstev jako v rovné stěně (rozdíl do 15 % dělá zakřivení)`, () => {
    const [flat, bent] = [setup(), arc()];
    const near = (ratio: number, what: string) => expect(Math.abs(ratio - 1), what).toBeLessThan(0.15);
    for (const i of [0, 1, 2, 3]) near(bent.hole(i) / flat.hole(i), `půdorys, vrstva ${i}`);
    const part = (s: S, i: number) => volume(s, i) / s.length(i);
    for (const i of [1, 2]) near(part(bent, i) / part(flat, i), `objem, vrstva ${i}`);
  });

  it(`${N}: zalomené kousky leží v otvoru a v tloušťce stěny`, () => {
    const s = arc();
    const [at, [r0, r1], from] = [polar(s), faces(s), s.op().offset];
    const solids = wallRevealSolids(s.f.model, s.f.wall(s.w));
    expect(solids.length).toBeGreaterThan(0);
    for (const x of solids) {
      const p = points(x.mesh).map(at);
      const [a, b] = range(p.map((q) => q.r));
      expect(a).toBeGreaterThan(r0 - 1.5);
      expect(b).toBeLessThan(r1 + 1.5);
      const [s0, s1] = range(p.map((q) => q.at));
      expect(s0).toBeGreaterThan(from - W * 0.1);
      expect(s1).toBeLessThan(from + W * 1.1);
    }
  });

  it(`${N}: díra pro IFC projde celou tloušťkou a ven přesahuje jen o vzepětí oblouku`, () => {
    const s = arc({ template: 'okno-oblouk' });
    const [at, [r0, r1]] = [polar(s), faces(s)];
    const meshes = openingVoid3d(s.f.model, s.op(), s.f.wall(s.w));
    const [a, b] = range(meshes!.flatMap((m) => points(m)).map((q) => at(q).r));
    const rise = W ** 2 / (8 * r0);
    expect(a).toBeLessThan(r0);
    expect(b).toBeGreaterThan(r1);
    expect(a).toBeGreaterThan(r0 - 4 * rise);
    expect(b).toBeLessThan(r1 + 4 * rise);
  });
});

it('navrh-nastaveni-zobrazeni / ostění: okno bokem k pohledu žádný tvar nemá', () => {
  const s = setup();
  const seen = (a: Vec2, b: Vec2) =>
    openingInView(
      s.f.model,
      s.op(),
      s.f.wall(s.w),
      sectionFrame({ kind: 'elevation', depth: null, points: [a, b] } as unknown as Section),
    );
  expect(seen(vec(0, -3000), vec(6000, -3000))?.hole.length).toBeGreaterThan(3);
  expect(seen(vec(-3000, 3000), vec(-3000, -3000))).toBeNull();
});
