// Síť trojúhelníků v řezu a pohledu (navrh-3d-tvary 5.3, T1): průřez rovinou úseku řezu, pohledová plocha za
// rovinou (silueta s otvory) s hloubkou v bodě pro zakrývání a vyznačené hrany jako značky pohledu. Stejné místo
// v kresbě jako konvexní tělesa (convex-solids.ts); obecná geometrie je ve složce mesh/.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import {
  cutMesh,
  meshSilhouette,
  rayDepth,
  visibleEdges,
  type DepthRange,
  type MeshView,
  type TriMesh,
} from '../mesh/index.ts';
import { depthNear } from '../mesh/ray-depth.ts';
import type { ViewMark } from '../window/view-marks.ts';
import { cropToRange } from './cut.ts';
import { toFrame, type SectionFrame, type SectionPart } from './frame.ts';
import type { Projected } from './projection.ts';
import type { SectionRange } from './types.ts';

const BIG = 1e7;

/** Pohledová plocha s vyznačenými hranami (kreslí se perem pohledu, section/draw-fills.ts). */
export type MarkedProjection = Projected & { readonly marks?: readonly ViewMark[] };

/** Rovina výkresu (u, z) úseku řezu; hloubka od jeho roviny. */
const viewOf = (f: SectionFrame, part: SectionPart): MeshView => ({
  flat: (p) => ({ x: toFrame(f, p).u, y: p.z }),
  depth: (p) => toFrame(f, p).d - part.d0,
});

/** Průřez sítí rovinou úseku řezu. */
export const meshCutAt = (meshes: readonly TriMesh[], f: SectionFrame, part: SectionPart): PlanePolygon[] =>
  meshes.flatMap((m) => cutMesh(m, viewOf(f, part)));

/** Úsečka oříznutá obdélníkem výkresu; null = celá mimo. */
function clipSegment(a: Vec2, b: Vec2, lo: Vec2, hi: Vec2): [Vec2, Vec2] | null {
  let [t0, t1] = [0, 1];
  for (const k of ['x', 'y'] as const) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-12) {
      if (a[k] < lo[k] || a[k] > hi[k]) return null;
      continue;
    }
    const [p, q] = [(lo[k] - a[k]) / d, (hi[k] - a[k]) / d];
    t0 = Math.max(t0, Math.min(p, q));
    t1 = Math.min(t1, Math.max(p, q));
  }
  if (t0 >= t1) return null;
  const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  return [t0 ? at(t0) : a, t1 < 1 ? at(t1) : b];
}

/** Lomené čáry oříznuté na úsek a svislý rozsah výkresu. */
export function cropLines(ls: readonly Vec2[][], part: SectionPart, range: SectionRange | null): Vec2[][] {
  const lo = { x: part.u0, y: range?.bottom ?? -BIG };
  const hi = { x: part.u1, y: range?.top ?? BIG };
  const inside = (p: Vec2) => p.x >= lo.x && p.x <= hi.x && p.y >= lo.y && p.y <= hi.y;
  return ls.flatMap((l) =>
    l.every(inside)
      ? [l]
      : l.slice(1).flatMap((q, i) => {
          const s = clipSegment(l[i] as Vec2, q, lo, hi);
          return s ? [s] : [];
        }),
  );
}

type PartView = Omit<MarkedProjection, 'elementId'>;

/** Průmět sítě v jednom úseku řezu; null = mimo úsek, výšku nebo hloubku. */
function partView(
  m: TriMesh,
  f: SectionFrame,
  part: SectionPart,
  range: SectionRange | null,
): PartView | null {
  const view = viewOf(f, part);
  const slice: DepthRange = { near: 0, far: f.depth };
  const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, d0: Infinity, d1: -Infinity };
  for (const p of m.points) {
    const [q, d] = [view.flat(p), view.depth(p)];
    [box.x0, box.x1] = [Math.min(box.x0, q.x), Math.max(box.x1, q.x)];
    [box.y0, box.y1] = [Math.min(box.y0, q.y), Math.max(box.y1, q.y)];
    [box.d0, box.d1] = [Math.min(box.d0, d), Math.max(box.d1, d)];
  }
  if (box.d1 <= slice.near || box.d0 >= slice.far || box.x1 <= part.u0 || box.x0 >= part.u1) return null;
  if (range && (box.y1 <= range.bottom || box.y0 >= range.top)) return null;
  const outline = meshSilhouette(m, view, slice);
  const shapes = cropToRange(clipRect(outline, rect(part.u0, -BIG, part.u1, BIG)), range);
  if (!shapes.length) return null;
  const depth = Math.max(0, box.d0);
  const ray = rayDepth(m, view, slice.near);
  const lines = cropLines(visibleEdges(m, view, ray, slice, outline), part, range);
  const marks = lines.map((points): ViewMark => ({
    role: 'hrana tvaru',
    points,
    closed: false,
    dashed: false,
  }));
  const at = (p: Vec2) => Math.max(0, depthNear(ray, p, depth));
  return { depth, shapes, at, solid: true, ...(marks.length && { marks }) };
}

const VIEWS = new WeakMap<TriMesh, Map<string, readonly PartView[]>>();
/** Nejvýš řezů a pohledů v mezipaměti jedné sítě (při posouvání čáry řezu se plní). */
const MAX_VIEWS = 24;

/**
 * Síť za rovinou řezu do hloubky pohledu: plocha na úsek, hloubka v bodě a viditelné vyznačené hrany. Stejná síť
 * ve stejném řezu se počítá jednou (kresba, přichytávání a úchopy se ptají opakovaně).
 */
export function meshProjection(
  elementId: string,
  m: TriMesh,
  f: SectionFrame,
  range: SectionRange | null,
): MarkedProjection[] {
  const byView = VIEWS.get(m) ?? new Map<string, readonly PartView[]>();
  VIEWS.set(m, byView);
  const parts = f.parts.flatMap((p) => [p.u0, p.u1, p.d0]);
  const key = [
    f.origin.x,
    f.origin.y,
    f.look.x,
    f.look.y,
    f.depth,
    range?.bottom,
    range?.top,
    ...parts,
  ].join();
  let views = byView.get(key);
  if (!views) {
    if (byView.size >= MAX_VIEWS) byView.clear();
    byView.set(key, (views = f.parts.flatMap((part) => partView(m, f, part, range) ?? [])));
  }
  return views.map((v) => ({ elementId, ...v }));
}
