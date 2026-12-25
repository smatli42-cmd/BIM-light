// Vrstevnice rostlého terénu (navrh-teren T1b; půdorys, 3D i situace C.3): čáry stejné výšky na trojúhelnících sítě, na
// kterých se terén kreslí i ve 3D. Body v m S-JTSK, výšky v m Bpv.
import { gridBox, gridHeights } from './grid.ts';
import { terrainMesh } from './survey/surface.ts';
import type { GridSource, JtskPoint, Terrain } from './types.ts';

export interface Contour {
  /** Výška v m Bpv. */
  readonly z: number;
  /** Hlavní vrstevnice: každá pátá, kreslí se silněji a s číslem. */
  readonly major: boolean;
  readonly line: readonly JtskPoint[];
}

/** Rozteče, které jde zvolit (m). */
export const CONTOUR_STEPS: readonly number[] = [0.25, 0.5, 1, 2, 5];

type Corner = readonly [e: number, n: number, z: number];

/** Průsečíky trojúhelníku s výškou `z`: úsečka, nebo nic. */
function cut(t: readonly [Corner, Corner, Corner], z: number): [JtskPoint, JtskPoint] | null {
  const pts: JtskPoint[] = [];
  t.forEach((a, i) => {
    const b = t[(i + 1) % 3] as Corner;
    // Bod přesně ve výšce patří k vyšší straně, aby čára nešla rohem dvakrát.
    if (a[2] >= z === b[2] >= z) return;
    // Vždy od nižšího bodu: sousední trojúhelník spočítá stejný průsečík na bit přesně.
    const [p, q] = a[2] < b[2] ? [a, b] : [b, a];
    const k = (z - p[2]) / (q[2] - p[2]);
    pts.push([p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])]);
  });
  const [a, b] = pts;
  return a && b ? [a, b] : null;
}

const keyOf = ([e, n]: JtskPoint) => `${e.toFixed(4)} ${n.toFixed(4)}`;

/** Úsečky spojené do lomených čar. */
function chain(segments: readonly (readonly [JtskPoint, JtskPoint])[]): JtskPoint[][] {
  const at = new Map<string, number[]>();
  segments.forEach((s, i) =>
    s.forEach((p) => {
      const k = keyOf(p);
      at.set(k, [...(at.get(k) ?? []), i]);
    }),
  );
  const used = new Set<number>();
  const follow = (from: JtskPoint): JtskPoint[] => {
    const out: JtskPoint[] = [];
    for (let p = from; ;) {
      const next = at.get(keyOf(p))?.find((i) => !used.has(i));
      if (next === undefined) return out;
      used.add(next);
      const [a, b] = segments[next] as readonly [JtskPoint, JtskPoint];
      p = keyOf(a) === keyOf(p) ? b : a;
      out.push(p);
    }
  };
  return segments.flatMap(([a, b], i) => {
    if (used.has(i)) return [];
    used.add(i);
    return [[...follow(a).reverse(), a, b, ...follow(b)]];
  });
}

/** Trojúhelníky sítě (dělené stejně jako povrch terénu); pole pod pozdějším zdrojem se vynechá. */
function triangles(g: GridSource, later: readonly GridSource[]): [Corner, Corner, Corner][] {
  const z = gridHeights(g);
  const over = later.map(gridBox);
  const out: [Corner, Corner, Corner][] = [];
  const at = (i: number, j: number): Corner => [
    g.x0 + i * g.step,
    g.y0 + j * g.step,
    z[j * g.cols + i] as number,
  ];
  for (let j = 0; j + 1 < g.rows; j++)
    for (let i = 0; i + 1 < g.cols; i++) {
      const [e, n] = [g.x0 + (i + 0.5) * g.step, g.y0 + (j + 0.5) * g.step];
      if (over.some((b) => e > b.x0 && e < b.x1 && n > b.y0 && n < b.y1)) continue;
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      for (const t of [
        [a, b, c],
        [a, c, d],
      ] as [Corner, Corner, Corner][])
        // prettier-ignore
        if (t.every((p) => !Number.isNaN(p[2]))) out.push(t);
    }
  return out;
}

/** Trojúhelníky povrchu; se zaměřením společná síť (survey/surface.ts), jinak pole sítí výšek. */
function surface(t: Terrain): readonly (readonly [Corner, Corner, Corner])[] {
  const mesh = terrainMesh(t);
  const grids = t.sources as readonly GridSource[];
  return mesh ? mesh.triangles : grids.flatMap((g, k) => triangles(g, grids.slice(k + 1)));
}

function compute(t: Terrain, step: number): Contour[] {
  const levels = new Map<number, [JtskPoint, JtskPoint][]>();
  for (const tri of surface(t)) {
    const zs = tri.map((p) => p[2]);
    for (let i = Math.ceil(Math.min(...zs) / step); i <= Math.floor(Math.max(...zs) / step); i++) {
      const s = cut(tri, i * step);
      if (!s) continue;
      const list = levels.get(i);
      if (list) list.push(s);
      else levels.set(i, [s]);
    }
  }
  return [...levels]
    .sort(([a], [b]) => a - b)
    .flatMap(([i, segments]) => chain(segments).map((line) => ({ z: i * step, major: i % 5 === 0, line })));
}

const memo = new WeakMap<Terrain, Map<number, readonly Contour[]>>();

/** Vrstevnice terénu po `step` m. */
export function terrainContours(t: Terrain, step: number): readonly Contour[] {
  const known = memo.get(t) ?? new Map<number, readonly Contour[]>();
  memo.set(t, known);
  const out = known.get(step) ?? compute(t, step);
  known.set(step, out);
  return out;
}
