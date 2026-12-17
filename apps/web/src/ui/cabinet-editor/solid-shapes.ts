// Skutečné tvary dílců pro velkou kresbu editoru skříně (R7 A): tělesa jádra v soustavě skříně, jejich řez
// rovinou a průmět na čelo. Potřebují je jen dílce seříznuté šikminou a dílce s výřezem nebo vlastním tvarem,
// ostatní stačí jako obdélníky (view-shapes.ts).
import {
  cabinetFrame,
  cabinetSolids,
  convexHull,
  isFront,
  isShapedBoard,
  toLocal,
  type Cabinet,
  type Model,
  type Vec2,
  type Vec3,
} from '@bim-light/core';

/** Konvexní kus dílce v mm vlastní soustavy skříně. */
export interface LocalSolid {
  readonly boardId: string;
  readonly clipped: boolean;
  readonly front: boolean;
  readonly faces: readonly (readonly Vec3[])[];
}

export function localSolids(m: Model, c: Cabinet): readonly LocalSolid[] {
  const f = cabinetFrame(m, c);
  const fronts = new Set(c.boards.filter(isFront).map((b) => b.id as string));
  return cabinetSolids(m, c).map((x) => ({
    boardId: x.boardId,
    clipped: x.clipped,
    front: fronts.has(x.boardId),
    faces: x.faces.map((ps) => ps.map((p) => ({ ...toLocal(f, p), z: p.z - f.z0 }))),
  }));
}

/** Dílce, které nejsou obdélník: seříznuté, s výřezem nebo s vlastním tvarem. */
export function unevenBoards(c: Cabinet, solids: readonly LocalSolid[]): ReadonlySet<string> {
  const own = c.boards.filter((b) => b.cutouts?.length || isShapedBoard(b)).map((b) => b.id as string);
  return new Set([...own, ...solids.filter((x) => x.clipped).map((x) => x.boardId)]);
}

/** Řez konvexního kusu rovinou `x = at` (body hloubka, výška) nebo `z = at` (body po čele, hloubka). */
export function slice(sl: LocalSolid, axis: 'x' | 'z', at: number): readonly Vec2[] {
  const flat = (p: Vec3): Vec2 => (axis === 'x' ? { x: p.y, y: p.z } : { x: p.x, y: p.y });
  const hits = sl.faces.flatMap((ps) =>
    ps.flatMap((a, i) => {
      const b = ps[(i + 1) % ps.length] ?? a;
      const [da, db] = [a[axis] - at, b[axis] - at];
      if (da > 0 === db > 0) return [];
      const t = da / (da - db);
      const mid = (k: 'x' | 'y' | 'z') => a[k] + (b[k] - a[k]) * t;
      return [flat({ x: mid('x'), y: mid('y'), z: mid('z') })];
    }),
  );
  const hull = convexHull(hits);
  return hull.length > 2 ? hull : [];
}

/** Průmět kusu na čelo (po čele, výška). */
const ahead = (sl: LocalSolid): readonly Vec2[] =>
  convexHull(sl.faces.flat().map((p) => ({ x: p.x, y: p.z })));

/** Šikmina na čele: kam sahá skříň a čela a obrysy seříznutých dílců; null = skříň nic neřeže. */
export interface FrontCut {
  readonly body: readonly (readonly Vec2[])[];
  readonly fronts: readonly (readonly Vec2[])[];
  readonly bodyLines: readonly (readonly Vec2[])[];
  readonly frontLines: readonly (readonly Vec2[])[];
}

export function frontCut(m: Model, c: Cabinet): FrontCut | null {
  if (!cabinetSolids(m, c).some((x) => x.clipped)) return null;
  const all = localSolids(m, c).map((x) => ({ ...x, pts: ahead(x) }));
  const of = (front: boolean, cut: boolean) =>
    all.filter((x) => x.front === front && (!cut || x.clipped)).map((x) => x.pts);
  return {
    body: of(false, false),
    fronts: of(true, false),
    bodyLines: of(false, true),
    frontLines: of(true, true),
  };
}
