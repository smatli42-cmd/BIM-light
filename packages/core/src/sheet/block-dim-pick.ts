// Co kóta razítka chytí pod kurzorem (V3b, připomínka uživatele 2026-12-13 „kóty jdou dát jenom někam“): bod
// kresby (konec, roh), čára kdekoli po délce (Revit kótuje celou čáru – odkaz je její bližší konec), text kdekoli
// v jeho obdélníku (odkaz = vložný bod) a okraj razítka (roh = oba okraje, rozhodne osa kóty). Z dvou bodů
// a polohy kurzoru pak vznikne kóta: osu určí okraj, jinak poloha kurzoru (Revit). V bloku Editoru 2D (ED2)
// místo okrajů bod vložení (přednost před kresbou, AutoCAD: kóta k bodu vložení).
import { pointInPolygon as inPoly } from '../geometry/inside.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { shapeSegments } from '../drafting/path.ts';
import { textBox } from '../drafting/text.ts';
import { shapeVertices } from '../drafting/transform.ts';
import type { DraftItem } from '../drafting/types.ts';
import type { Model } from '../model/types.ts';
import { edgeFitsAxis, frameOwner, isBlock2D, type DimFrame } from './block-dims.ts';
import { paperDrafts } from './paper-drafts.ts';
import type { BlockDim, BlockDimRef } from './types.ts';

/** Bod pro kótu: možné odkazy (první, který se hodí k ose kóty) a bod, kde leží. */
export interface BlockDimPick {
  readonly refs: readonly BlockDimRef[];
  readonly at: Vec2;
}

const onSeg = (p: Vec2, a: Vec2, b: Vec2): Vec2 => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: a.x + t * dx, y: a.y + t * dy };
};

const draftRef = (d: DraftItem, vertex: number): BlockDimRef => ({ kind: 'draft', draftId: d.id, vertex });

/** Úchyt (konec, roh) do vzdálenosti `tol`. */
function vertexPick(items: readonly DraftItem[], p: Vec2, tol: number): BlockDimPick | null {
  let best: { pick: BlockDimPick; d: number } | null = null;
  for (const d of items) {
    // Vložný bod textu se chytá klikem do textu (textPick) – jinak by přebil čáru vedle textu.
    if (d.shape.kind === 'text' || d.shape.kind === 'label') continue;
    shapeVertices(d.shape).forEach((v, i) => {
      const e = dist(v, p);
      if (e <= tol && (!best || e < best.d)) best = { pick: { refs: [draftRef(d, i)], at: v }, d: e };
    });
  }
  return (best as { pick: BlockDimPick } | null)?.pick ?? null;
}

/** Čára kdekoli po délce: odkaz = bližší konec úseku. */
function segmentPick(items: readonly DraftItem[], p: Vec2, tol: number): BlockDimPick | null {
  let best: { pick: BlockDimPick; d: number } | null = null;
  for (const d of items) {
    if (d.shape.kind === 'text' || d.shape.kind === 'label') continue;
    const verts = shapeVertices(d.shape);
    for (const s of shapeSegments(d.shape)) {
      const at = onSeg(p, s.start, s.end);
      const e = dist(at, p);
      if (e > tol || (best && e >= best.d)) continue;
      const end = dist(p, s.start) <= dist(p, s.end) ? s.start : s.end;
      const vertex = verts.findIndex((v) => dist(v, end) < 1e-6);
      if (vertex >= 0) best = { pick: { refs: [draftRef(d, vertex)], at }, d: e };
    }
  }
  return (best as { pick: BlockDimPick } | null)?.pick ?? null;
}

/** Text kdekoli v jeho obdélníku: odkaz = vložný bod. */
function textPick(items: readonly DraftItem[], p: Vec2): BlockDimPick | null {
  for (const d of items)
    if (d.shape.kind === 'text' && inPoly(p, textBox(d.shape, 1)))
      return { refs: [draftRef(d, 0)], at: d.shape.at };
  return null;
}

/** Okraj razítka; v rohu oba okraje. */
function edgePick(w: number, h: number, p: Vec2, tol: number): BlockDimPick | null {
  type Side = 'left' | 'right' | 'bottom' | 'top';
  const x: Side | null = Math.abs(p.x) <= tol ? 'left' : Math.abs(p.x - w) <= tol ? 'right' : null;
  const y: Side | null = Math.abs(p.y) <= tol ? 'bottom' : Math.abs(p.y - h) <= tol ? 'top' : null;
  const inside = p.x >= -tol && p.x <= w + tol && p.y >= -tol && p.y <= h + tol;
  if (!inside || (!x && !y)) return null;
  const refs: BlockDimRef[] = [x, y].flatMap((side) => (side ? [{ kind: 'edge' as const, side }] : []));
  const at = { x: x === 'left' ? 0 : x === 'right' ? w : p.x, y: y === 'bottom' ? 0 : y === 'top' ? h : p.y };
  return { refs, at };
}

/** Co kóta razítka chytí v bodě `p` (mm razítka); `tol` = tolerance v mm. */
export function blockDimPick(m: Model, blockId: string, p: Vec2, tol: number): BlockDimPick | null {
  const b = m.titleBlocks?.[blockId];
  return b ? frameDimPick(m, b, p, tol) : null;
}

/** Co kóta chytí v rámu (razítko nebo blok Editoru 2D). */
export function frameDimPick(m: Model, b: DimFrame, p: Vec2, tol: number): BlockDimPick | null {
  const o = frameOwner(b);
  const items = paperDrafts(m, o.kind as 'titleBlock' | 'block', b.id);
  if (isBlock2D(b) && dist(b.base, p) <= tol) return { refs: [{ kind: 'base' }], at: b.base };
  return (
    vertexPick(items, p, tol) ??
    textPick(items, p) ??
    segmentPick(items, p, tol) ??
    (isBlock2D(b) ? null : edgePick(b.width, b.height, p, tol))
  );
}

type Axis = 'x' | 'y';
const fits = (r: BlockDimRef, axis: Axis) => r.kind !== 'edge' || edgeFitsAxis(r.side, axis);

/**
 * Osa kóty: okraj bez druhé možnosti ji určí; jinak poloha kurzoru jako v Revitu – kurzor vedle obou bodů
 * (mimo jejich rozsah x) = svislá kóta, nad nebo pod nimi = vodorovná; jinak větší rozdíl souřadnic.
 */
function dimAxisOf(a: BlockDimPick, b: BlockDimPick, cur: Vec2): Axis | null {
  const ok = (axis: Axis) => a.refs.some((r) => fits(r, axis)) && b.refs.some((r) => fits(r, axis));
  const [x, y] = [ok('x'), ok('y')];
  if (x && !y) return 'x';
  if (y && !x) return 'y';
  if (!x && !y) return null;
  const out = (k: Axis) => cur[k] < Math.min(a.at[k], b.at[k]) || cur[k] > Math.max(a.at[k], b.at[k]);
  if (out('x') && !out('y')) return 'y';
  if (out('y') && !out('x')) return 'x';
  return Math.abs(b.at.x - a.at.x) >= Math.abs(b.at.y - a.at.y) ? 'x' : 'y';
}

/** Náhled kóty rámu, jejíž druhý bod teprve vzniká (bez odkazů na kresbu). */
export interface FramePreview {
  readonly orientation: BlockDim['orientation'];
  readonly points: readonly [Vec2, Vec2];
}

/** Živá kóta od bodu `a` k bodu `b` (kurzor nebo bod pod ním) s čárou u kurzoru; null = body splývají. */
export function framePreview(a: BlockDimPick, b: BlockDimPick, cur: Vec2): FramePreview | null {
  const known = b.refs.length > 0;
  const axis = dimAxisOf(a, known ? b : { ...b, refs: [{ kind: 'base' }] }, cur);
  if (!axis || Math.abs(a.at[axis] - b.at[axis]) < 1e-6) return null;
  const at = (p: Vec2): Vec2 => (axis === 'x' ? { x: p.x, y: cur.y } : { x: cur.x, y: p.y });
  return { orientation: axis === 'x' ? 'horizontal' : 'vertical', points: [at(a.at), at(b.at)] };
}

/** Kóta ze dvou bodů a polohy kurzoru (poloha kótovací čáry); null = body se ke kótě nehodí. */
export function blockDimFromPicks(a: BlockDimPick, b: BlockDimPick, cur: Vec2): Omit<BlockDim, 'id'> | null {
  const axis = dimAxisOf(a, b, cur);
  if (!axis) return null;
  const ra = a.refs.find((r) => fits(r, axis));
  const rb = b.refs.find((r) => fits(r, axis));
  if (!ra || !rb) return null;
  return {
    orientation: axis === 'x' ? 'horizontal' : 'vertical',
    a: ra,
    b: rb,
    offset: Math.round((axis === 'x' ? cur.y : cur.x) * 10) / 10,
  };
}
