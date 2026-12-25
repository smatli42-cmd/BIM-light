// Síť zkosených těles (základy a deska kolem nich): dolní a horní plocha a boky mezi obrysy se stejným pořadím vrcholů.
import type { PlanePolygon } from '../covering/polygon.ts';
import { loftTop, type Loft } from '../footing/loft.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';

type P3 = readonly [number, number, number];

const lifted = (r: readonly Vec2[], z: number): P3[] => r.map((p) => [p.x, p.y, z]);

function cap(p: PlanePolygon, z: number, up: boolean): number[] {
  const pts = lifted([p.outer, ...p.holes].flat(), z);
  return triangulateShape(p.outer, p.holes).flatMap(([a, b, c]) => {
    const [p0, p1, p2] = [pts[a], pts[b], pts[c]] as [P3, P3, P3];
    const ccw = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) > 0;
    return [...p0, ...(ccw === up ? [...p1, ...p2] : [...p2, ...p1])];
  });
}

/**
 * Boky se dělí úhlopříčkou od dolního bodu s menším x (y): styk dvou těles může být zkroucená plocha a obě ji pak
 * mají stejnou, i když jdou po hraně proti sobě.
 */
export const loftDiagonal = (a: Vec2, b: Vec2): boolean => a.x < b.x || (a.x === b.x && a.y <= b.y);

/** Bok mezi hranou dolního a horního obrysu; hrana, která se nahoře ztratí, dá jeden trojúhelník. */
function side(a: P3, b: P3, c: P3, d: P3): number[] {
  const same = (p: P3, q: P3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.001;
  const [low, high] = [!same(a, b), !same(c, d)];
  if (loftDiagonal({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }))
    return [...(low ? [...a, ...b, ...c] : []), ...(high ? [...a, ...c, ...d] : [])];
  return [...(low ? [...a, ...b, ...d] : []), ...(high ? [...b, ...c, ...d] : [])];
}

/** Trojúhelníky [x, y, z, …] v mm, normály ven. */
export function loftMesh(list: readonly Loft[]): number[] {
  return list.flatMap((l) => {
    const top = loftTop(l);
    const sides = l.shape.flatMap((p, k) =>
      [p.outer, ...p.holes].flatMap((r, i) => {
        const q = top[k];
        const t = lifted((i ? q?.holes[i - 1] : q?.outer) ?? r, l.z1);
        const b = lifted(r, l.z0);
        return b.flatMap((a, j) => {
          const n = (j + 1) % b.length;
          return side(a, b[n] as P3, t[n] as P3, t[j] as P3);
        });
      }),
    );
    return [
      ...l.shape.flatMap((p) => cap(p, l.z0, false)),
      ...top.flatMap((p) => cap(p, l.z1, true)),
      ...sides,
    ];
  });
}

const CORNER = Math.cos((12 * Math.PI) / 180);

/** Hrany těles [x, y, z, x, y, z, …]: oba obrysy a rohy mezi nimi (tětivy oblouku ne). */
export function loftEdges(list: readonly Loft[]): number[] {
  return list.flatMap((l) => {
    const high = loftTop(l).flatMap((p) => [p.outer, ...p.holes]);
    return l.shape
      .flatMap((p) => [p.outer, ...p.holes])
      .flatMap((r, k) => {
        const [b, t] = [lifted(r, l.z0), lifted(high[k] ?? r, l.z1)];
        return b.flatMap((a, i) => {
          const [o, n] = [b[(i + b.length - 1) % b.length] as P3, b[(i + 1) % b.length] as P3];
          const [u, v] = [
            [a[0] - o[0], a[1] - o[1]],
            [n[0] - a[0], n[1] - a[1]],
          ] as [number[], number[]];
          const dot = (u[0] as number) * (v[0] as number) + (u[1] as number) * (v[1] as number);
          const bent = dot < CORNER * Math.hypot(...u) * Math.hypot(...v);
          const [c, d] = [t[i] as P3, t[(i + 1) % t.length] as P3];
          return [...a, ...n, ...c, ...d, ...(bent ? [...a, ...c] : [])];
        });
      });
  });
}
