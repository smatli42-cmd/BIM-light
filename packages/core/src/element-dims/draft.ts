// Dočasné kóty 2D kresby a značek v půdorysu (standard ručního kreslení 2.6, etapa RK7). Čára se měří kolmo jako
// osa trámu, uzavřený obrys a šrafa od obrysu, ostatní tvary od obálky, text a popiska od vložného bodu – ten na
// rozdíl od rámečku textu nezávisí na měřítku pohledu. Sousedé: stěny, desky, nábytek a ostatní kresba podlaží.
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import { pathPoints, segmentsPoints, shapeSegments } from '../drafting/path.ts';
import { pieceObstacles } from '../furniture-dims/obstacles.ts';
import { longestEdgeAngle } from '../flat-roof/surface.ts';
import { cross, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { symbolBounds } from '../symbol/draw.ts';
import type { SymbolInstance } from '../symbol/types.ts';
import { facingEdges } from '../temp-dims/edges.ts';
import { pieceGaps } from '../temp-dims/gaps.ts';
import type { DimPiece, Obstacle, PieceGap } from '../temp-dims/types.ts';
import { parallelTo, pointPiece, readableAngle } from './axes.ts';
import { slabObstacles } from './drain.ts';
import { wallOutlines } from './walls.ts';

/** Bod, od kterého se měří text a popiska; null = jiný tvar. */
export const textPoint = (s: DraftShape): Vec2 | null =>
  s.kind === 'text' ? s.at : s.kind === 'label' ? s.elbow : null;

const box = (pts: readonly Vec2[]): Vec2[] => {
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
};

/** Obrys kresby v půdorysu: čára dva body, uzavřený tvar jeho obrys, ostatní obálka; text jeho vložný bod. */
export function draftOutline(s: DraftShape): Vec2[] {
  const at = textPoint(s);
  if (at) return [at];
  if (s.kind === 'line') return [s.a, s.b];
  if (s.kind === 'hatch') return pathPoints(s.boundary);
  if (s.kind === 'polyline' && s.path.closed) return pathPoints(s.path);
  return box(segmentsPoints(shapeSegments(s)));
}

/** Obrys značky: modelová podle kresby bloku, výkresová (velikost podle měřítka pohledu) bodem vložení. */
export function symbolOutline(m: Model, s: SymbolInstance): Vec2[] {
  const b = m.blocks?.[s.blockId]?.units === 'paper' ? null : symbolBounds(m, s, 1);
  return b ? box([b.min, b.max]) : [s.at];
}

/** Kus z obrysu: bod, čára (jen kolmo), nebo plocha. */
function outlinePiece(id: Id, storeyId: Id, pts: readonly Vec2[], turned: boolean): DimPiece {
  const [a, b] = pts as [Vec2, Vec2];
  if (pts.length === 1) return pointPiece(id, storeyId, a, 0);
  const own = new Set([id]);
  if (pts.length === 2) {
    const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    return { storeyId, angle: readableAngle(deg), parts: [{ outline: pts, z0: 0, z1: 0 }], own, line: true };
  }
  const angle = turned ? readableAngle(longestEdgeAngle(pts)) : 0;
  return { storeyId, angle, parts: [{ outline: pts, z0: 0, z1: 0 }], own, outer: true };
}

const onStorey = (d: DraftItem, storeyId: Id) => d.owner.kind === 'storey' && d.owner.storeyId === storeyId;

/** Čáry, šrafy a značky podlaží; texty a kóty nejsou hrana, ke které se měří. */
const drawnObstacles = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Obstacle[] => {
    const drafts = Object.values(m.drafts)
      .filter((d) => onStorey(d, storeyId) && d.shape.kind !== 'dim' && !textPoint(d.shape))
      .map((d): Obstacle => ({
        target: { kind: 'draft', id: d.id },
        edges: shapeSegments(d.shape).flatMap((s) => bothSides(segmentsPoints([s]))),
        z: null,
        near: 0,
      }));
    const symbols = Object.values(m.symbols ?? {})
      .filter((s) => s.owner.kind === 'storey' && s.owner.storeyId === storeyId)
      .map((s) => ({ s, ring: symbolOutline(m, s) }))
      .filter(({ ring }) => ring.length > 2)
      .map(({ s, ring }): Obstacle => ({
        target: { kind: 'symbol', id: s.id },
        edges: facingEdges(ring),
        z: null,
        near: 0,
      }));
    return [...drafts, ...symbols];
  },
);

/** Úseky lomené čáry měřitelné z obou stran (čára nemá hmotu). */
const bothSides = (pts: readonly Vec2[]) => pts.slice(1).flatMap((b, i) => facingEdges([pts[i] as Vec2, b]));

/** Ostatní texty podlaží jako řady: bod k bodu ve směrech výkresu. */
const textObstacles = (m: Model, storeyId: Id): Obstacle[] =>
  Object.values(m.drafts).flatMap((d) => {
    const at = onStorey(d, storeyId) ? textPoint(d.shape) : null;
    if (!at) return [];
    const parts = pointPiece(d.id, storeyId, at, 0).parts;
    const target = { kind: 'draft', id: d.id } as const;
    return parts.map((p): Obstacle => ({ target, edges: facingEdges(p.outline), z: null, near: 0 }));
  });

/** Stěny, desky a nábytek podlaží: hrany stavby kolem kresby. Nábytek platí v každé výšce (kresba výšku nemá). */
const builtObstacles = modelMemo(
  (storeyId: Id) => storeyId,
  (m, storeyId: Id): Obstacle[] => [
    ...wallOutlines(m, storeyId),
    ...pieceObstacles(m, { storeyId, own: new Set() })
      .filter((o) => o.target.kind === 'furniture')
      .map((o) => ({ ...o, z: null, near: 0 })),
    ...Object.values(m.elements)
      .flatMap((e) => (e.category === 'slab' && e.storeyId === storeyId ? slabObstacles(m, e) : []))
      .flatMap((o): Obstacle[] => [
        { ...o, near: 0 },
        { ...o, near: 0, edges: o.edges.map((e) => ({ ...e, n: { x: -e.n.x, y: -e.n.y } })) },
      ]),
  ],
);

function gapsOf(p: DimPiece, id: Id, around: Model, text: boolean): PieceGap[] {
  const all = [
    ...builtObstacles(around, p.storeyId),
    ...drawnObstacles(around, p.storeyId),
    ...(text ? textObstacles(around, p.storeyId) : []),
  ].filter((o) => o.target.id !== id);
  const [a, b] = p.parts[0]?.outline ?? [];
  if (!p.line || text || !a || !b) return pieceGaps(p, all);
  // Čára jako trám: nejdřív rovnoběžné hrany, na zbylé straně nejbližší místo jakékoli hrany.
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const main = pieceGaps(
    p,
    all.map((o) => ({ ...o, edges: o.edges.filter(parallelTo(u)) })),
  );
  const sides = new Set(main.map((g) => g.side));
  const crossed = (o: Obstacle) => o.edges.some((e) => crosses(a, b, e.a, e.b));
  const free = all.filter((o) => !crossed(o));
  return [...main, ...pieceGaps(p, free).filter((g) => !sides.has(g.side))];
}

/** Protínají se úsečky (vlastní průsečík)? */
function crosses(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const side = (p: Vec2, q: Vec2, r: Vec2) =>
    cross({ x: q.x - p.x, y: q.y - p.y }, { x: r.x - p.x, y: r.y - p.y });
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Kresba půdorysu, která má dočasné kóty: ne kóta 2D a ne popiska vázaná na prvek (jde s ním). */
export function isDimmedDraft(d: DraftItem | undefined): d is DraftItem {
  if (d?.owner.kind !== 'storey' || d.shape.kind === 'dim') return false;
  return !(d.shape.kind === 'label' && d.shape.link);
}

export function draftGaps(d: DraftItem, around: Model): PieceGap[] {
  if (d.owner.kind !== 'storey') return [];
  const turned = d.shape.kind === 'hatch' || d.shape.kind === 'polyline';
  const p = outlinePiece(d.id, d.owner.storeyId, draftOutline(d.shape), turned);
  return gapsOf(p, d.id, around, !!textPoint(d.shape));
}

export function symbolGaps(m: Model, s: SymbolInstance, around: Model): PieceGap[] {
  if (s.owner.kind !== 'storey') return [];
  const pts = symbolOutline(m, s);
  return gapsOf(outlinePiece(s.id, s.owner.storeyId, pts, false), s.id, around, pts.length === 1);
}
