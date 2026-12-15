// Přichycení na ploše malých 2D tvarů = stejná služba jako půdorys a papír (základ 20, standard-rucni-kresleni
// 2.2–2.5, 2.10): resolveSnap z jádra – konec, střed, průsečík, kolmo, na čáře, střed oblouku, úhly po 15°
// vůči předchozímu úseku (Shift 0 / 90°), rovnoběžně a kolmo k hranám tvaru, vodítka od bodů; krok 1 mm
// (editory výrobků). Alt přichycení vypne.
import { pathSegments, resolveSnap, type SnapDraft, type SnapResult, type Vec2 } from '@bim-light/core';
import { SNAP_PX } from '../../session/session.ts';
import type { ShapeDoc, ShapeVertex } from './types.ts';

/** Krok volné délky a bodu (mm) – editory výrobků. */
export const SHAPE_ROUND = 1;
export const SHAPE_ANGLE_STEP = 15;

export interface ShapeSnapRequest {
  readonly from?: Vec2 | null;
  readonly prevDir?: number | null;
  readonly shift?: boolean;
  readonly alt?: boolean;
  readonly guidePoints?: readonly Vec2[];
  readonly cycle?: number;
}

/** Tvary a podklad dokumentu jako položky kresby pro přichycení. */
export function shapeSnapDrafts(doc: ShapeDoc): SnapDraft[] {
  const items = doc.items().map((it, i) => ({
    ownerId: `tvar ${i}`,
    segments: pathSegments(it.path),
    points: it.path.points,
    centers: [],
  }));
  const under = doc.underlay().map((ring, i) => ({
    ownerId: `podklad ${i}`,
    segments: pathSegments({ points: ring, bulges: ring.map(() => 0), closed: true }),
    points: ring,
    centers: [],
    label: 'roh podkladu',
  }));
  const o = doc.origin?.();
  const origin = o
    ? [{ ownerId: 'počátek', segments: [], points: [o], centers: [], label: 'bod vložení' }]
    : [];
  return [...items, ...under, ...origin];
}

/** Směry hran (rovnoběžně a kolmo k nim při kreslení). */
function edgeDirs(drafts: readonly SnapDraft[]): number[] {
  const out: number[] = [];
  for (const d of drafts)
    for (const g of d.segments) {
      if (g.kind !== 'line' || Math.hypot(g.end.x - g.start.x, g.end.y - g.start.y) < 1) continue;
      const a = Math.atan2(g.end.y - g.start.y, g.end.x - g.start.x);
      const k = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (!out.some((x) => Math.abs(x - k) < 0.0017)) out.push(k);
    }
  return out;
}

/** Bod pod kurzorem (mm); `px` převádí pixely na mm plochy. */
export function shapeSnap(
  doc: ShapeDoc,
  px: (n: number) => number,
  raw: Vec2,
  q: ShapeSnapRequest,
): SnapResult {
  const drafts = shapeSnapDrafts(doc);
  return resolveSnap([], raw, {
    tolerance: px(SNAP_PX),
    from: q.from ?? null,
    prevDir: q.prevDir ?? null,
    orthoOnly: q.shift ?? false,
    disabled: q.alt ?? false,
    angleStep: SHAPE_ANGLE_STEP,
    edgeDirs: edgeDirs(drafts),
    roundStep: SHAPE_ROUND,
    drafts,
    cycle: q.cycle ?? 0,
    ...(q.guidePoints && { guidePoints: q.guidePoints }),
  });
}

/** Nejbližší vrchol tvaru do `tol` mm; null = žádný. */
export function vertexNear(doc: ShapeDoc, p: Vec2, tol: number): (ShapeVertex & { at: Vec2 }) | null {
  let best: (ShapeVertex & { at: Vec2 }) | null = null;
  let bd = tol;
  doc.items().forEach((it, item) =>
    it.path.points.forEach((at, index) => {
      const d = Math.hypot(at.x - p.x, at.y - p.y);
      if (d <= bd) [best, bd] = [{ item, index, at }, d];
    }),
  );
  return best;
}
