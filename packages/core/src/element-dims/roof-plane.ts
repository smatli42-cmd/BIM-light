// Dočasné kóty v rovině střechy: střešní okno po okapu i po sklonu, vikýř jen podél okapu. Rovina se rozvine do
// (s, t) – s podél okapu, t po spádnici ve skutečné délce –, tam se měří stejně jako v půdorysu a výsledek se
// promítne zpátky. Okraje roviny jsou okap, hřeben, štít, nároží a úžlabí.
import { dormerGeometry, type DormerGeometry } from '../dormer/geometry.ts';
import type { Dormer } from '../dormer/types.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofFrameAt, roofPoint, roofWindowFrame, type RoofWindowFrame } from '../roof-window/frame.ts';
import type { RoofOpeningPlace, SlabOpening } from '../slab-opening/types.ts';
import { findRoof } from '../roof/queries.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { GapTarget, Obstacle, PieceGap } from '../temp-dims/types.ts';

const rect = (x0: number, x1: number, y0: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

const placeRect = (p: RoofOpeningPlace) => rect(p.s - p.width / 2, p.s + p.width / 2, p.t, p.t + p.height);

/** Bod půdorysu v referenční rovině střechy jako (s, t). */
const toPlane = (f: RoofWindowFrame, p: Vec2): Vec2 => ({
  x: dot(f.edge.d, sub(p, f.edge.a)),
  y: (dot(f.edge.n, p) - f.edge.c) / f.cos,
});

export function dormerGeo(m: Model, d: Dormer): DormerGeometry | null {
  const roof = findRoof(m, d.roofId);
  const g = roof ? dormerGeometry(m, roof, d) : null;
  return g && typeof g !== 'string' ? g : null;
}

/** Obrys vikýře v rovině: vnější líce bočnic, od čela (nejníž od okapu) po konec otvoru. */
function dormerRect(m: Model, d: Dormer, f: RoofWindowFrame): Vec2[] | null {
  const g = dormerGeo(m, d);
  if (!g) return null;
  const s = dot(f.edge.d, f.edge.a);
  return rect(g.s0 - s, g.s1 - s, Math.max(g.vf, 0) / f.cos, Math.min(g.vHole, g.vRidge) / f.cos);
}

/** Okraj roviny, ostatní střešní okna, svislé otvory a vikýře v ní. */
function planeObstacles(m: Model, f: RoofWindowFrame, own: Id): Obstacle[] {
  const { roof, plane } = f;
  const dormers = Object.values(m.dormers ?? {}).filter((d) => d.roofId === roof.id && d.edge === plane.edge);
  const mine = (o: SlabOpening) => dormers.some((d) => d.id === o.generator?.generatorId);
  const ring = (target: GapTarget, pts: readonly Vec2[], inside = false): Obstacle => ({
    target,
    edges: facingEdges(pts, inside),
    z: null,
  });
  const holes = Object.values(m.slabOpenings).filter((o) => o.hostIds.includes(roof.id) && !mine(o));
  return [
    ring(
      { kind: 'roof', id: roof.id },
      plane.polygon.map((p) => toPlane(f, p)),
      true,
    ),
    ...holes
      .filter((o) => o.id !== own && (!o.roofPlace || o.roofPlace.edge === plane.edge))
      .map((o) =>
        ring(
          { kind: 'slabOpening', id: o.id },
          o.roofPlace ? placeRect(o.roofPlace) : o.outline.map((p) => toPlane(f, p)),
        ),
      ),
    ...dormers.flatMap((d) => {
      const r = d.id !== own && dormerRect(m, d, f);
      return r ? [ring({ kind: 'dormer', id: d.id }, r)] : [];
    }),
  ];
}

/** Odstupy obrysu v rovině promítnuté do půdorysu; `w` = výška nad referenční rovinou, ve které se prvek kreslí. */
function planeGaps(f: RoofWindowFrame, own: Id, outline: Vec2[], around: Model, w: number): PieceGap[] {
  const parts = [{ outline, z0: 0, z1: 0 }];
  const piece = { storeyId: f.roof.storeyId, angle: 0, parts, own: new Set([own]) };
  const plan = (p: Vec2, h: number): Vec2 => {
    const q = roofPoint(f, p.x, p.y, h);
    return { x: q.x, y: q.y };
  };
  return pieceGaps(piece, planeObstacles(around, f, own)).map((g) => {
    const slope = g.side === 'front' || g.side === 'back';
    // Okap a hřeben jsou nakreslené v referenční rovině, okno výš – kóta po sklonu vede ke kreslené hraně.
    const to = plan(g.to, slope && g.other.kind === 'roof' ? 0 : w);
    const dir = {
      x: f.edge.d.x * g.dir.x + f.edge.n.x * g.dir.y,
      y: f.edge.d.y * g.dir.x + f.edge.n.y * g.dir.y,
    };
    // Čára kóty do stran se posouvá po sklonu (v půdorysu zkráceně), čára po sklonu podél okapu.
    const across = slope ? 1 : f.cos;
    return { ...g, from: plan(g.from, w), to, dir, span: [g.span[0] * across, g.span[1] * across] };
  });
}

export function roofWindowGaps(m: Model, o: SlabOpening, around: Model): PieceGap[] {
  const f = roofWindowFrame(m, o);
  return f && o.roofPlace ? planeGaps(f, o.id, placeRect(o.roofPlace), around, f.wTop) : [];
}

/** Vektor posunu okna v půdorysu: po okapu ve skutečné délce, po sklonu průmět. */
export function roofWindowShift(m: Model, o: SlabOpening, g: PieceGap, value: number): Vec2 {
  const cos = roofWindowFrame(m, o)?.cos ?? 1;
  const k = (g.value - value) * (g.side === 'front' || g.side === 'back' ? cos : 1);
  return { x: g.dir.x * k, y: g.dir.y * k };
}

export function dormerGaps(m: Model, d: Dormer, around: Model): PieceGap[] {
  const f = roofFrameAt(m, d.roofId, d.edge);
  const outline = f && dormerRect(m, d, f);
  if (!f || !outline) return [];
  return planeGaps(f, d.id, outline, around, 0).filter((g) => g.side === 'left' || g.side === 'right');
}
