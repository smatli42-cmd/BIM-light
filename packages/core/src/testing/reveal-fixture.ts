// Pomůcky testů ostění (reveal*.test.ts): stěna se čtyřmi vrstvami a jedním oknem, plochy a objemy vrstev ze všech kreseb.
import { polygonsArea } from '../covering/polygon.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { wallCut } from '../section/cut.ts';
import type { Section } from '../section/types.ts';
import { wallSolids } from '../solids-3d/solids.ts';
import { shapeArea } from '../solids-3d/slice.ts';
import { fixture } from './fixture.ts';
import type { Opening } from '../opening/types.ts';
import { wallGeometry } from '../wall/geometry.ts';
import { fillPlace } from '../window/place.ts';

type F = ReturnType<typeof fixture>;

function must<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) throw new Error('v testovací stěně něco chybí');
  return v;
}
const layersOf = (f: F, typeId: string) => must(f.model.wallTypes[typeId]?.bands[0]).layers;

export const [W, H] = [1000, 1500];
/** Omítka 15, zdivo 300, EPS 150, vnější omítka 10; rám 70 mm za lícem zdiva (hloubka 230 od vnějšího líce). */
export function setup(o: { template?: string; bulge?: number } = {}) {
  const f = fixture();
  const known = layersOf(f, f.type('Obvodová zateplená 465'));
  const mat = (i: number) => must(known[i]).materialId;
  const layer = (materialId: string, thickness: number, fn: string) => ({
    materialId,
    thickness,
    function: fn,
  });
  const [typeId] = f.run('wallType.create', {
    name: 'Zkouška ostění',
    layers: [
      layer(mat(0), 15, 'finish'),
      layer(mat(1), 300, 'core'),
      layer(mat(2), 150, 'insulation'),
      layer(mat(0), 10, 'finish'),
    ],
  });
  const [start, end] = [vec(0, 0), vec(6000, 0)];
  const path = o.bulge ? { kind: 'arc', start, end, bulge: o.bulge } : { kind: 'line', start, end };
  const w = must(f.run('wall.create', { storeyId: f.storeyId, typeId, path })[0]);
  const area = (polys: readonly (readonly Vec2[])[]) =>
    polys.reduce((s, p) => s + polygonsArea([{ outer: p, holes: [] }]), 0);
  const plan = (i: number) => area(wallGeometry(f.model, f.wall(w), 1500).layers[i]?.polygons ?? []);
  // Plná stěna bez otvoru (na volných koncích se povrchy zalomí taky).
  const full = [0, 1, 2, 3].map(plan);
  const [id, t] = f.run('window.place', { wallId: w, template: o.template ?? 'okno-1k', offset: 2500 });
  f.run('windowType.update', { typeId: t, width: W, height: H, placement: { ref: 'core', offset: 70 } });
  const op = () => must(f.model.openings[must(id)]);
  if (must(fillPlace(f.model, op())).frameDepth !== 230 || !outsideIsInsulation(f, op))
    f.run('opening.flipFill', { openingIds: [id], side: true });
  return {
    f,
    w,
    id: must(id),
    t: must(t),
    op,
    typeId: must(typeId),
    place: () => must(fillPlace(f.model, op())),
    /** O kolik otvor zmenší plochu vrstvy v půdorysu. */
    hole: (i: number) => must(full[i]) - plan(i),
    length: (i: number) => must(full[i]) / must([15, 300, 150, 10][i]),
  };
}

const outsideIsInsulation = (f: F, op: () => Opening) => {
  const p = must(fillPlace(f.model, op()));
  const l = must(wallGeometry(f.model, f.wall(op().hostId), 1000).section.layers[3]);
  return Math.min(Math.abs(l.from - p.vExt), Math.abs(l.to - p.vExt)) < 1e-6;
};

/** Řez středem okna kolmo ke stěně: plocha vrstvy `i` v otvoru (nadpraží) a pod ním. */
export function inSection(s: ReturnType<typeof setup>, i: number) {
  const x = s.op().offset + W / 2;
  const cut = { kind: 'section', points: [vec(x, -2000), vec(x, 2000)], depth: null } as unknown as Section;
  const pieces = wallCut(s.f.model, s.f.wall(s.w), sectionFrame(cut), null).filter((p) => p.layer === i);
  return pieces.reduce((sum, p) => sum + polygonsArea(p.shapes), 0);
}

export const wallHeightOf = (s: ReturnType<typeof setup>) => {
  const g = wallCut(
    s.f.model,
    s.f.wall(s.w),
    sectionFrame({
      kind: 'section',
      points: [vec(100, -2000), vec(100, 2000)],
      depth: null,
    } as unknown as Section),
    null,
  );
  const zs = g.flatMap((p) => p.shapes.flatMap((x) => x.outer.map((q) => q.y)));
  return Math.max(...zs) - Math.min(...zs);
};

/** Objem sítě trojúhelníků. */
function meshVolume(m: readonly number[]): number {
  let v = 0;
  for (let i = 0; i + 8 < m.length; i += 9) {
    const at = (n: number) => m[i + n] ?? 0;
    const [a, b, c, d, e, f, g, h, k] = [at(0), at(1), at(2), at(3), at(4), at(5), at(6), at(7), at(8)];
    v += a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  }
  return v / 6;
}

/** Objem tělesa ze sítě nebo z pásů (mm³). */
export const solidVolume = (x: ReturnType<typeof wallSolids>[number]): number =>
  x.mesh ? meshVolume(x.mesh) : x.slabs.reduce((a, b) => a + shapeArea(b.shape) * (b.z1 - b.z0), 0);

/** Objem vrstvy `materialId` ve 3D (mm³). */
export function volume(s: ReturnType<typeof setup>, i: number): number {
  const mat = layersOf(s.f, s.typeId)[i]?.materialId;
  return wallSolids(s.f.model, s.f.wall(s.w))
    .filter((x) => x.materialId === mat)
    .reduce((sum, x) => sum + solidVolume(x), 0);
}
