// Podhled za rovinou řezu a v pohledu: průmět skutečných těles (desky, čela, krčky a lemy z edge-bodies.ts), týchž jako
// ve 3D. Nad přesahem kaslíku je proto volná mezera. Každá plocha zná hloubku v bodě, takže bližší zakryje vzdálenější.
import { difference, rect, unionRings, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { cropToRange } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import { frontDepth, zoneRings, type FrontDepth } from '../section/front.ts';
import { meshProjection } from '../section/mesh-section.ts';
import { FACE_TOL, type Projected } from '../section/projection.ts';
import type { SectionRange } from '../section/types.ts';
import { atticBodies } from './attic-bodies.ts';
import { ceilingBoards, ceilingFaces } from './edge-bodies.ts';
import type { CeilingSolved } from './solve.ts';

/** Kus tělesa v pohledu: obdélník na výkrese a hloubka předního líce po šířce. */
interface Piece {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
  /** Místa u, kde se půdorys láme. */
  readonly us: readonly number[];
  readonly front: FrontDepth;
}

/** Užší kus se nekreslí (mm). */
const THIN = 1;
/** Místa u blíž u sebe jsou jedno (mm). */
const NEAR = 0.05;

function piecesOf(f: SectionFrame, polygons: readonly PlanePolygon[], z0: number, z1: number): Piece[] {
  return zoneRings(f, polygons).flatMap((ring) => {
    const us = ring.map((p) => p.u);
    const [u0, u1] = [Math.min(...us), Math.max(...us)];
    return u1 - u0 < THIN ? [] : [{ u0, u1, z0, z1, us, front: frontDepth([ring]) }];
  });
}

const steps = (values: readonly number[]): number[] =>
  [...values]
    .sort((a, b) => a - b)
    .reduce<number[]>((l, v) => (l.length && v - (l.at(-1) as number) < NEAR ? l : [...l, v]), []);

/** Políčko výkresu: nejbližší líc na jeho levém kraji, uprostřed a na pravém kraji (Infinity = nic tu není). */
type Cell = readonly [number, number, number];

/** Výkres rozdělený po hranách těles na políčka s hloubkou nejbližšího líce. */
function grid(pieces: readonly Piece[]) {
  const us = steps(pieces.flatMap((p) => p.us));
  const zs = steps(pieces.flatMap((p) => [p.z0, p.z1]));
  const cells = us.slice(1).map((u1, i) => {
    const u0 = us[i] as number;
    const at = [u0 + NEAR / 10, (u0 + u1) / 2, u1 - NEAR / 10] as const;
    const here = pieces.flatMap((p) =>
      at[1] > p.u0 && at[1] < p.u1 ? [{ p, d: at.map((u) => p.front(u)) as unknown as Cell }] : [],
    );
    return zs.slice(1).map((z1, j): Cell => {
      const z = ((zs[j] as number) + z1) / 2;
      return here.reduce<Cell>(
        (best, { p, d }) => (z > p.z0 && z < p.z1 && d[1] < best[1] ? d : best),
        [Infinity, Infinity, Infinity],
      );
    });
  });
  return { us, zs, cells };
}

const flush = (a: number, b: number) => a === b || Math.abs(a - b) <= FACE_TOL;

/** Sousední políčka řádku jako jeden pás [od, do): tenký dílek oblouku by se při součtu ploch ztratil. */
const runs = (ks: readonly number[]): [number, number][] =>
  [...ks]
    .sort((a, b) => a - b)
    .reduce<[number, number][]>((l, k) => {
      const last = l.at(-1);
      if (last?.[1] !== k) return [...l, [k, k + 1]];
      last[1] = k + 1;
      return l;
    }, []);

/** Souvislé viditelné líce: políčka, mezi nimiž hloubka neskočí (deska a její lem jsou jedna plocha beze spáry). */
function visibleFaces(pieces: readonly Piece[], f: SectionFrame): Vec2[][][] {
  const { us, zs, cells } = grid(pieces);
  const at = (i: number, j: number) => cells[i]?.[j]?.[1] ?? Infinity;
  // Na zalomení řezu se změní rovina, ne těleso.
  const bend = (u: number) => f.parts.some((p) => Math.abs(p.u0 - u) < 1 || Math.abs(p.u1 - u) < 1);
  const seen = new Set<string>();
  const out: Vec2[][][] = [];
  cells.forEach((column, i) =>
    column.forEach((_, j) => {
      const rows = new Map<number, number[]>();
      const queue: [number, number][] = [[i, j]];
      for (let next = queue.pop(); next; next = queue.pop()) {
        const [k, l] = next;
        if (seen.has(next.join()) || at(k, l) === Infinity) continue;
        seen.add(next.join());
        rows.set(l, [...(rows.get(l) ?? []), k]);
        const across = (left: number, u: number) =>
          at(left, l) < Infinity &&
          at(left + 1, l) < Infinity &&
          (bend(u) || flush(cells[left]?.[l]?.[2] ?? 0, cells[left + 1]?.[l]?.[0] ?? 0));
        if (across(k, us[k + 1] as number)) queue.push([k + 1, l]);
        if (across(k - 1, us[k] as number)) queue.push([k - 1, l]);
        for (const n of [l - 1, l + 1]) if (flush(at(k, l), at(k, n))) queue.push([k, n]);
      }
      if (rows.size)
        out.push(
          [...rows].flatMap(([l, ks]) =>
            runs(ks).map(([a, b]) =>
              rect(us[a] as number, zs[l] as number, us[b] as number, zs[l + 1] as number),
            ),
          ),
        );
    }),
  );
  return out;
}

/** Hloubka nejbližšího líce v bodě výkresu; mimo tělesa (zaokrouhlení na obrysu) `nearest`. */
const depthOf = (pieces: readonly Piece[], nearest: number) => (p: Vec2) => {
  const on = pieces.filter(
    (x) => p.x >= x.u0 - THIN && p.x <= x.u1 + THIN && p.y >= x.z0 - THIN && p.y <= x.z1 + THIN,
  );
  const depth = Math.min(...on.map((x) => x.front(Math.min(x.u1, Math.max(x.u0, p.x)))));
  return Number.isFinite(depth) ? depth : nearest;
};

/** Tělesa podhledu za rovinou řezu do hloubky pohledu; `cut` = co je nakreslené řezem. */
export function bodiesInView(
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
  cut: readonly PlanePolygon[],
): Projected[] {
  const elementId = s.ceiling.id;
  const faces = ceilingFaces(m, s).filter((x) => x.role === 'board' || x.role === 'moulding');
  const solid = [...faces, ...(s.slopes.length ? atticBodies(m, s) : [])];
  const pieces = [
    ...ceilingBoards(m, s).flatMap((r) => piecesOf(f, r.polygons, r.bottom, r.top)),
    ...solid.flatMap((x) => (x.mesh ? [] : piecesOf(f, x.polygons, x.z0, x.z1))),
  ];
  const holes = cut.map((p) => p.outer);
  const at = depthOf(pieces, 0);
  const flat = visibleFaces(pieces, f).flatMap((face): Projected[] => {
    const shapes = cropToRange(difference(unionRings(face), holes), range);
    const depth = Math.min(...face.map((r) => at(middle(r))));
    return shapes.length ? [{ elementId, depth, shapes, at }] : [];
  });
  return [...flat, ...solid.flatMap((x) => (x.mesh ? meshProjection(elementId, x.mesh, f, range) : []))];
}

const middle = ([a, , c]: readonly Vec2[]): Vec2 => ({
  x: ((a?.x ?? 0) + (c?.x ?? 0)) / 2,
  y: ((a?.y ?? 0) + (c?.y ?? 0)) / 2,
});
