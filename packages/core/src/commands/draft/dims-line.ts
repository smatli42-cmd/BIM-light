// Lineární a zarovnaná kóta 2D z kliků (standard ručního kreslení 2.20, AutoCAD DIM / DIMLINEAR / DIMALIGNED,
// Archicad): klik na úchyt = bod (naváže se), klik jinam na čáru = čára. Jedna čára → délka (oblouk → délka
// oblouku, kružnice → průměr), dvě rovnoběžné → kolmá vzdálenost, dvě různoběžné → úhel, bod + čára → kolmá
// vzdálenost bodu, dva body → podle `dim` (lineární vodorovně / svisle podle polohy, zarovnaná šikmo).
import { footOn, pickedEdge, parallel, straight } from '../../drafting/dim2d-pick.ts';
import { dimValue, linearDir } from '../../drafting/dim2d.ts';
import { liveDimPoints } from '../../drafting/dim2d-live.ts';
import { ownedBy } from '../../drafting/draw.ts';
import { mapShape, shapeVertices, withVertex } from '../../drafting/transform.ts';
import type { DraftDimKind, DraftDimRef, DraftItem, DraftOwner, DraftShape } from '../../drafting/types.ts';
import { add, dist, mul, norm, sub, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { fail } from '../types.ts';
import { draftOf, putDraft } from './shared.ts';

type DimShape = Extract<DraftShape, { kind: 'dim' }>;
/** Klik kóty: bod a položka pod kurzorem (bez položky = volný bod). */
export interface DimPick {
  point: Vec2;
  id?: Id | null;
}
/** Výsledek: hotová kóta, nebo kóta na oblouk / úhel, kterou dopočte draft.dimension (of + near). */
export type LineDim =
  { owner: DraftOwner; shape: DimShape } | { redirect: { dim: DraftDimKind; of: Id[]; near: Vec2[] } };

/** Vazba bodu: úchyt kresby vlastníka nebo bod vložení bloku, který s bodem splývá (do 0,01 mm). */
export function pointRef(m: Model, owner: DraftOwner, p: Vec2): DraftDimRef | null {
  if (owner.kind === 'block') {
    const base = m.blocks?.[owner.blockId]?.base;
    if (base && dist(base, p) < 0.01) return { base: true };
  }
  for (const d of Object.values(m.drafts)) {
    if (!ownedBy(d, owner) || d.shape.kind === 'dim') continue;
    const vertex = shapeVertices(d.shape).findIndex((q) => dist(q, p) < 0.01);
    if (vertex >= 0) return { draftId: d.id, vertex };
  }
  return null;
}

/** Klik jako čára (položka a úsek), nebo null = bod. */
function asLine(m: Model, owner: DraftOwner, k: DimPick) {
  const d = k.id ? draftOf(m, k.id) : null;
  const hit = d && ownedBy(d, owner) ? pickedEdge(d, k.point) : null;
  return d && hit ? { d, ...hit } : null;
}

const shapeOf = (m: Model, owner: DraftOwner, dim: DraftDimKind, refs: DraftDimRef[], pts: Vec2[]) => {
  const stub: DimShape = { kind: 'dim', dim, points: pts, refs };
  const live = liveDimPoints(m, { owner } as DraftItem, stub);
  return { owner, shape: { ...stub, points: [...live] } };
};

/** Jeden klik na čáru: délka (oblouk → délka oblouku, kružnice → průměr). */
function oneLine(
  m: Model,
  owner: DraftOwner,
  l0: ReturnType<typeof asLine> | undefined,
  k0: DimPick,
  at: Vec2,
): LineDim {
  if (!l0)
    return fail('invalid-params', 'Jeden klik kótuje čáru – klikni na čáru mimo úchyt, nebo zadej dva body');
  if (!straight(l0.seg)) {
    const circle = l0.d.shape.kind === 'circle';
    return { redirect: { dim: circle ? 'diameter' : 'arcLength', of: [l0.d.id], near: [k0.point] } };
  }
  return shapeOf(m, owner, 'aligned', [{ draftId: l0.d.id, edge: l0.edge }], [l0.seg.start, l0.seg.end, at]);
}

/** Kóta z jednoho nebo dvou kliků (lineární / zarovnaná). */
export function lineDimFrom(
  m: Model,
  owner: DraftOwner,
  dim: DraftDimKind,
  picks: DimPick[],
  at: Vec2,
): LineDim {
  const lines = picks.map((k) => asLine(m, owner, k));
  const [l0, l1] = lines;
  const [k0, k1] = picks as [DimPick, DimPick | undefined];
  if (!k1) return oneLine(m, owner, l0, k0, at);
  if (l0 && l1) {
    if (l0.d.id === l1.d.id && l0.edge === l1.edge)
      fail('invalid', 'Dva kliky na stejnou čáru – klikni na druhou čáru nebo bod, nebo do volna (délka)');
    if (!straight(l0.seg) || !straight(l1.seg)) fail('invalid', 'Mezi oblouky kótuj body (úchyty)');
    if (!parallel(l0.seg, l1.seg))
      return { redirect: { dim: 'angle', of: [l0.d.id, l1.d.id], near: [k0.point, k1.point] } };
    const refs: DraftDimRef[] = [
      { draftId: l0.d.id, edge: l0.edge },
      { draftId: l1.d.id, edge: l1.edge },
    ];
    return shapeOf(m, owner, 'aligned', refs, [k0.point, k1.point, at]);
  }
  const line = l0 ?? l1;
  if (line) {
    if (!straight(line.seg)) fail('invalid', 'Kolmou vzdálenost jde kótovat k rovné čáře');
    const p = (l0 ? k1 : k0).point;
    const r = pointRef(m, owner, p);
    const pts = [p, p, at];
    if (!r) return { owner, shape: { kind: 'dim', dim: 'aligned', points: [p, footOn(p, line.seg), at] } };
    return shapeOf(m, owner, 'aligned', [r, { draftId: line.d.id, edge: line.edge }], pts);
  }
  const refs = [pointRef(m, owner, k0.point), pointRef(m, owner, k1.point)];
  const shape: DimShape = { kind: 'dim', dim, points: [k0.point, k1.point, at] };
  return { owner, shape: refs[0] && refs[1] ? { ...shape, refs: refs as DraftDimRef[] } : shape };
}

/** Hodnota kóty bez vazby: posune se úchyt kresby pod koncem kóty (jinak pod začátkem) a s ním konec kóty. */
export function setFreeValue(m: Model, d: DraftItem, s: DimShape, value: number): Model {
  const [a, b, at] = s.points as [Vec2, Vec2, Vec2];
  const rb = s.dim === 'linear' || s.dim === 'aligned' ? pointRef(m, d.owner, b) : null;
  const ra = rb || !(s.dim === 'linear' || s.dim === 'aligned') ? null : pointRef(m, d.owner, a);
  const r = rb ?? ra;
  const it = r && 'vertex' in r ? m.drafts[r.draftId] : undefined;
  if (!r || !('vertex' in r) || !it)
    return fail('invalid', 'Kóta není navázaná – rozměr nelze změnit (pod jejím koncem není čára ani bod)');
  if (it.locked) fail('lock-violation', 'Kótovaná kresba je zamčená');
  const d0 = s.dim === 'linear' ? linearDir(a, b, at) : norm(sub(b, a));
  const u = mul(d0, Math.sign((b.x - a.x) * d0.x + (b.y - a.y) * d0.y) || 1);
  const delta = mul(u, value - dimValue(s.dim, s.points));
  const p = rb ? add(b, delta) : sub(a, delta);
  const moved = putDraft(m, { ...it, shape: withVertex(it.shape, r.vertex, p) });
  return putDraft(moved, { ...d, shape: { ...s, points: rb ? [a, p, at] : [p, b, at] } });
}

/** Konec lineární kóty průmětem na měřený směr (vodorovně / svisle): a + složka (b − a) v tom směru. */
export function linearEnd(a: Vec2, b: Vec2, at: Vec2): Vec2 {
  const d = linearDir(a, b, at);
  const k = (b.x - a.x) * d.x + (b.y - a.y) * d.y;
  return add(a, mul(d, k));
}

/**
 * Hodnota lineární / zarovnané kóty (řídicí, DV): délka čáry posune konec úseku, kóta k čáře posune celou čáru
 * kolmo, dva úchyty posunou druhý (s bodem vložení první) po měřeném směru.
 */
export function setLineValue(
  m: Model,
  s: DimShape,
  pts: readonly Vec2[],
  target: (i: number) => DraftItem,
  value: number,
): Model {
  const [a, b, at] = pts as [Vec2, Vec2, Vec2];
  const refs = s.refs ?? [];
  const [r0, r1] = refs;
  const d0 = s.dim === 'linear' ? linearDir(a, b, at) : norm(sub(b, a));
  const u = mul(d0, Math.sign((b.x - a.x) * d0.x + (b.y - a.y) * d0.y) || 1);
  const delta = mul(u, value - dimValue(s.dim, pts));
  if (refs.length === 1 && r0 && 'edge' in r0) {
    const it = target(0);
    const end = (r0.edge + 1) % shapeVertices(it.shape).length;
    return putDraft(m, { ...it, shape: withVertex(it.shape, end, add(b, delta)) });
  }
  if (r1 && 'edge' in r1) {
    const it = target(1);
    return putDraft(m, { ...it, shape: mapShape(it.shape, (q) => add(q, delta), false) });
  }
  const moveB = r1 && 'vertex' in r1;
  const r = moveB ? r1 : r0;
  if (!r || !('vertex' in r)) return fail('invalid', 'Kóta není navázaná na úchyt kresby – přepiš jen text');
  const it = target(moveB ? 1 : 0);
  return putDraft(m, { ...it, shape: withVertex(it.shape, r.vertex, moveB ? add(b, delta) : sub(a, delta)) });
}
