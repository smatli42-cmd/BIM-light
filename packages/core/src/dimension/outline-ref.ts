// Kóty k hranám a rohům obrysu desky a otvoru v desce (desky D4). Odkaz je index hrany / rohu obrysu
// (základ 4: kóta se počítá z modelu); roh se kótuje přímkou vedenou rohem rovnoběžně s druhým lícem.
import { add, sub, tangentAt, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { putElements, putSlabOpenings, removeDimensions } from '../model/update.ts';
import type { Dimension, DimRef, OutlineRef } from './types.ts';
import { isOutlineRef } from './types.ts';
import { BEAM_DIM_EDGES, BEAM_DIM_POINTS, beamDimEdge, beamDimPoints } from '../beam/dim-points.ts';
import type { Beam } from '../beam/types.ts';
import { dropPlace } from '../beam/follow.ts';
import { draftDimEdges, draftDimPoints } from '../drafting/dim-points.ts';
import { translateShape } from '../drafting/transform.ts';
import { itemDimEdge } from '../fixture/dim-edges.ts';
import { footingDimEdge } from '../footing/dim-edges.ts';
import { shiftFooting } from '../footing/shift.ts';
import { stairDimEdge, stairDimEdges } from '../stair/dim-edges.ts';
import { shiftStair } from '../stair/transform-map.ts';
import { relinkByContact } from '../slab/contact-edges.ts';
import { ROOF_WINDOW_EDGES, roofWindowDimEdges, roofWindowDimPoints } from '../roof-window/dim-edges.ts';
import { movedRoofOpening } from '../roof-window/moved.ts';
import { ceilingDimEdge } from '../ceiling/dim-edges.ts';
import { boardDimEdge, boardDimPoints } from '../cabinet/dim-edges.ts';
import { detachedSegments } from '../slab/edge-path.ts';

const ROOF_EDGES = ROOF_WINDOW_EDGES.length;

/** Body obrysu vlastníka odkazu, nebo null (vlastník neexistuje). */
export function outlineOf(model: Model, ref: OutlineRef): readonly Vec2[] | null {
  if (ref.outline === 'cabinet') return boardDimPoints(model, ref.ownerId, ref.boardId);
  if (ref.outline === 'footing') return model.footings[ref.ownerId] ? [] : null;
  if (ref.outline === 'ceiling') return model.ceilings[ref.ownerId] ? [] : null;
  if (ref.outline === 'item') return model.items?.[ref.ownerId] ? [] : null;
  if (ref.outline === 'slabOpening') return model.slabOpenings[ref.ownerId]?.outline ?? null;
  if (ref.outline === 'roofWindow') return roofWindowDimPoints(model, ref.ownerId);
  if (ref.outline === 'draft') {
    const d = model.drafts[ref.ownerId];
    return d ? draftDimPoints(d) : null;
  }
  if (ref.outline === 'stair') {
    const st = model.stairs?.[ref.ownerId];
    return st ? stairDimEdges(model, st).flatMap((e) => [e.start, e.end]) : null;
  }
  const el = model.elements[ref.ownerId];
  if (ref.outline === 'beam') return el?.category === 'beam' ? beamDimPoints(model, el) : null;
  return el?.category === 'slab' ? el.outline : null;
}

/** Platný odkaz: vlastník existuje a index hrany / rohu je v obrysu. */
export function outlineRefValid(model: Model, ref: OutlineRef): boolean {
  const pts = outlineOf(model, ref);
  const i = ref.edge ?? ref.vertex;
  if (!pts || i === undefined || !Number.isInteger(i) || i < 0) return false;
  if (ref.outline === 'footing') return ref.edge !== undefined && !!footingDimEdge(model, ref.ownerId, i);
  if (ref.outline === 'item') return ref.edge !== undefined && !!itemDimEdge(model, ref.ownerId, i);
  if (ref.outline === 'roofWindow') return ref.vertex !== undefined ? i < pts.length : i < ROOF_EDGES;
  if (ref.outline === 'ceiling')
    return ref.edge !== undefined && !!ceilingDimEdge(model, ref.ownerId, ref.boardId, i);
  if (ref.outline === 'stair') {
    const st = model.stairs?.[ref.ownerId];
    return ref.edge !== undefined && !!st && !!stairDimEdge(model, st, ref.edge);
  }
  if (ref.outline === 'cabinet')
    return ref.vertex !== undefined ? i < pts.length : !!boardDimEdge(model, ref.ownerId, ref.boardId, i);
  if (ref.outline === 'draft') {
    const d = model.drafts[ref.ownerId];
    return ref.vertex !== undefined ? i < pts.length : !!d && i < draftDimEdges(d).length;
  }
  if (ref.outline !== 'beam') return i < pts.length;
  if (ref.vertex !== undefined) return i < BEAM_DIM_POINTS;
  const el = model.elements[ref.ownerId];
  return i < BEAM_DIM_EDGES && el?.category === 'beam' && !!beamDimEdge(model, el, i);
}

/** Podlaží vlastníka (kóta patří podlaží, základ 28). */
export function outlineStorey(model: Model, ref: OutlineRef): Id | null {
  if (ref.outline === 'slabOpening' || ref.outline === 'roofWindow')
    return model.slabOpenings[ref.ownerId]?.storeyId ?? null;
  if (ref.outline === 'draft') {
    const o = model.drafts[ref.ownerId]?.owner;
    return o?.kind === 'storey' ? o.storeyId : null;
  }
  if (ref.outline === 'stair') return model.stairs?.[ref.ownerId]?.storeyId ?? null;
  if (ref.outline === 'footing') return model.footings[ref.ownerId]?.storeyId ?? null;
  if (ref.outline === 'ceiling') return model.ceilings[ref.ownerId]?.storeyId ?? null;
  if (ref.outline === 'cabinet') return model.cabinets?.[ref.ownerId]?.storeyId ?? null;
  if (ref.outline === 'item') return model.items?.[ref.ownerId]?.storeyId ?? null;
  return model.elements[ref.ownerId]?.storeyId ?? null;
}

/** Hrana jako úsečka; roh jako krátká úsečka (2 mm) ve směru `dir` se středem v rohu. */
export function outlineRefPath(model: Model, ref: OutlineRef): Path {
  const pts = outlineOf(model, ref);
  if (!pts || !outlineRefValid(model, ref)) throw new Error(`Hrana desky ${ref.ownerId} neexistuje`);
  const n = pts.length;
  const el = model.elements[ref.ownerId];
  const draft = ref.outline === 'draft' ? model.drafts[ref.ownerId] : undefined;
  if (ref.edge !== undefined && draft) return draftDimEdges(draft)[ref.edge] as Path;
  const stair = ref.outline === 'stair' ? model.stairs[ref.ownerId] : undefined;
  if (ref.edge !== undefined && stair) {
    const e = stairDimEdge(model, stair, ref.edge) as { start: Vec2; end: Vec2 };
    return { kind: 'line', ...e };
  }
  if (ref.edge !== undefined && ref.outline === 'roofWindow')
    return {
      kind: 'line',
      ...(roofWindowDimEdges(model, ref.ownerId)[ref.edge] as { start: Vec2; end: Vec2 }),
    };
  if (ref.edge !== undefined && ref.outline === 'footing')
    return { kind: 'line', ...(footingDimEdge(model, ref.ownerId, ref.edge) as { start: Vec2; end: Vec2 }) };
  if (ref.edge !== undefined && ref.outline === 'item')
    return { kind: 'line', ...(itemDimEdge(model, ref.ownerId, ref.edge) as { start: Vec2; end: Vec2 }) };
  if (ref.edge !== undefined && ref.outline === 'ceiling') {
    const e = ceilingDimEdge(model, ref.ownerId, ref.boardId, ref.edge) as { start: Vec2; end: Vec2 };
    return { kind: 'line', ...e };
  }
  if (ref.edge !== undefined && ref.outline === 'cabinet') {
    const e = boardDimEdge(model, ref.ownerId, ref.boardId, ref.edge) as { start: Vec2; end: Vec2 };
    return { kind: 'line', ...e };
  }
  if (ref.edge !== undefined && ref.outline === 'beam' && el?.category === 'beam') {
    const e = beamDimEdge(model, el, ref.edge) as { start: Vec2; end: Vec2 };
    return { kind: 'line', ...e };
  }
  if (ref.edge !== undefined) {
    return { kind: 'line', start: pts[ref.edge] as Vec2, end: pts[(ref.edge + 1) % n] as Vec2 };
  }
  const p = pts[ref.vertex as number] as Vec2;
  const d = { x: Math.cos(ref.dir ?? 0), y: Math.sin(ref.dir ?? 0) };
  return { kind: 'line', start: sub(p, d), end: add(p, d) };
}

const isCorner = (r: DimRef): r is OutlineRef => isOutlineRef(r) && r.vertex !== undefined;
const angleOf = (v: Vec2) => Math.atan2(v.y, v.x);
const cornerPoint = (m: Model, r: OutlineRef) => outlineOf(m, r)?.[r.vertex as number] as Vec2;

/**
 * Doplní směr rohům páru: roh s lícem / hranou = rovnoběžně s ní; dva rohy = měří se větší z os
 * X / Y mezi nimi (Revit u bodů kótuje vodorovně nebo svisle). `path` = cesta odkazu, který není roh.
 */
export function orientPair(model: Model, a: DimRef, b: DimRef, path: (r: DimRef) => Path): [DimRef, DimRef] {
  const ca = isCorner(a);
  const cb = isCorner(b);
  if (!ca && !cb) return [a, b];
  if (ca && cb) {
    const v = sub(cornerPoint(model, b), cornerPoint(model, a));
    const dir = Math.abs(v.x) >= Math.abs(v.y) ? Math.PI / 2 : 0;
    return [
      { ...a, dir },
      { ...b, dir },
    ];
  }
  if (ca) return [{ ...a, dir: angleOf(tangentAt(path(b), 'start')) }, b];
  return [a, { ...(b as OutlineRef), dir: angleOf(tangentAt(path(a), 'start')) }];
}

/** Desky, otvory v deskách, trámy, 2D kresba a schodiště, na které kóta odkazuje. */
export function dimensionOutlineIds(d: Dimension): Id[] {
  if (d.kind === 'length') return isOutlineRef(d.ref) ? [d.ref.ownerId] : [];
  return d.kind === 'linear' ? d.refs.flatMap((r) => (isOutlineRef(r) ? [r.ownerId] : [])) : [];
}

/** Smaže kóty, jejichž hrana nebo roh desky už neexistuje (smazaná deska, změněný počet bodů obrysu). */
export function pruneOutlineDimensions(model: Model, keep?: (r: OutlineRef) => boolean): Model {
  // Kóty základů řeší followFootings: pas po smazání stěny teprve čeká, jestli zanikne, nebo zůstane sám.
  const bad = (r: DimRef) =>
    isOutlineRef(r) && r.outline !== 'footing' && !keep?.(r) && !outlineRefValid(model, r);
  const broken = Object.values(model.dimensions).filter(
    (d) => (d.kind === 'linear' && d.refs.some(bad)) || (d.kind === 'length' && bad(d.ref)),
  );
  return broken.length
    ? removeDimensions(
        model,
        broken.map((d) => d.id),
      )
    : model;
}

/** Posune vlastníka odkazu (deska i s otvory jen v ní, nebo otvor) o vektor – změna čísla kóty. */
export function translateOutlineOwner(model: Model, ref: OutlineRef, v: Vec2): Model {
  const shift = (pts: readonly Vec2[]) => pts.map((q) => add(q, v));
  if (ref.outline === 'slabOpening') {
    const o = model.slabOpenings[ref.ownerId];
    return o ? putSlabOpenings(model, [{ ...o, outline: shift(o.outline) }]) : model;
  }
  const win = ref.outline === 'roofWindow' ? model.slabOpenings[ref.ownerId] : undefined;
  if (win) {
    const o = { ...win, outline: shift(win.outline) };
    return putSlabOpenings(model, [movedRoofOpening(model, putSlabOpenings(model, [o]), o)]);
  }
  const draft = ref.outline === 'draft' ? model.drafts[ref.ownerId] : undefined;
  if (draft)
    return {
      ...model,
      drafts: { ...model.drafts, [draft.id]: { ...draft, shape: translateShape(draft.shape, v) } },
    };
  const cab = ref.outline === 'cabinet' ? model.cabinets?.[ref.ownerId] : undefined;
  if (cab) {
    const position = add(cab.position, v);
    return { ...model, cabinets: { ...model.cabinets, [cab.id]: { ...cab, position } } };
  }
  const item = ref.outline === 'item' ? model.items?.[ref.ownerId] : undefined;
  if (item) return { ...model, items: { ...model.items, [item.id]: { ...item, point: add(item.point, v) } } };
  if (ref.outline === 'footing') return shiftFooting(model, ref.ownerId, v);
  const stair = ref.outline === 'stair' ? model.stairs[ref.ownerId] : undefined;
  if (stair) return { ...model, stairs: { ...model.stairs, [stair.id]: shiftStair(stair, v) } };
  const el = model.elements[ref.ownerId];
  if (el?.category === 'beam') {
    // Jako beam.move: ruční posun zruší uložené umístění a zamkne trám z generátoru (základ 16).
    const mv = (q: Beam['start']) => ({ ...q, x: q.x + v.x, y: q.y + v.y });
    const g = el.generator && { generator: { ...el.generator, locked: true } };
    return putElements(model, [{ ...dropPlace(el), start: mv(el.start), end: mv(el.end), ...g }]);
  }
  if (el?.category !== 'slab') return model;
  const own = Object.values(model.slabOpenings).filter((o) => o.hostIds.every((h) => h === el.id));
  const m = putSlabOpenings(
    model,
    own.map((o) => ({ ...o, outline: shift(o.outline) })),
  );
  const holes = el.holes?.map(shift);
  // Jako slab.move: vazba na místnost se nahradí, vazby hran se určí znovu dotykem (deska-sleduje-stěny 3.2).
  const detached = detachedSegments(el).map(([a, b]): [Vec2, Vec2] => [add(a, v), add(b, v)]);
  const { link: _l, ...rest } = el;
  const moved = { ...rest, outline: shift(el.outline), ...(holes && { holes }) };
  return putElements(m, [relinkByContact(m, moved, detached)]);
}
