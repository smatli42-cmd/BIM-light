// Posunovače konstrukcí: stěny, desky, střechy. Svislá složka vektoru (posun v řezu) zvedne prvek: stěně
// spodek i vršek (vázaný vršek o stejné odsazení), desce horní líc, střeše referenční čáru (Revit „Move“
// v řezu mění odsazení od podlaží). Stěny: napojené se natáhnou (základ 24, 25); kopie se v cíli napojí
// na volné konce jiných stěn (auto-connect), jinak zůstane volná.
import { translatePath, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { HeightBinding } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { wallOf } from '../commands/lookup.ts';
import { transformWalls } from '../commands/wall/move.ts';
import { copyWalls } from '../commands/wall/copy.ts';
import { slabMove } from '../commands/slab/edit.ts';
import { slabOf } from '../commands/slab/shared.ts';
import { withCarriedEdges } from '../slab/carry-edges.ts';
import { relinkByContact } from '../slab/contact-edges.ts';
import { detachedSegments, followsWalls, linkedWalls } from '../slab/edge-path.ts';
import { roofMove } from '../commands/roof/edit.ts';
import { roofOf } from '../commands/roof/shared.ts';
import { flat, type CopyMaps, type Mover, type Vec3 } from './types.ts';

const lifted = (h: HeightBinding, z: number): HeightBinding => ({
  ...h,
  baseOffset: h.baseOffset + z,
  top: h.top.kind === 'height' ? h.top : { ...h.top, offset: h.top.offset + z },
});

export function liftWalls(model: Model, ids: readonly Id[], z: number): Model {
  if (Math.abs(z) < 1e-9 || !ids.length) return model;
  return putElements(
    model,
    ids.map((id) => {
      const w = wallOf(model, id);
      return { ...w, height: lifted(w.height, z) };
    }),
  );
}

/** Otvory kopie stěny ve stejném pořadí jako u originálu (instantiateWalls je vkládá podle popisu). */
export function mapOpenings(model: Model, from: Id, to: Id, map: Map<Id, Id>) {
  const of = (w: Id) => Object.values(model.openings).filter((o) => o.hostId === w);
  const copies = of(to);
  of(from).forEach((o, i) => {
    const c = copies[i];
    if (c) map.set(o.id, c.id);
  });
}

const pathGrips = (model: Model, id: Id): Vec3[] => {
  const w = wallOf(model, id);
  const z = w.height.baseOffset;
  return [w.path.start, w.path.end].map((p) => ({ ...p, z }));
};

export const wallMover: Mover = {
  key: 'wallIds',
  label: 'stěny',
  move: (model, ids, v) =>
    liftWalls(
      transformWalls(model, ids, (p) => translatePath(p, flat(v))),
      ids,
      v.z,
    ),
  copy(model, ids, vs, ctx, maps: CopyMaps) {
    let m = model;
    const created: Id[] = [];
    vs.forEach((v, i) => {
      const transforms = [{ kind: 'translate' as const, vector: flat(v) }];
      const r = copyWalls(m, { wallIds: [...ids], transforms }, ctx);
      const made = r.created;
      m = liftWalls(r.model, made, v.z);
      const map = maps[i] as Map<Id, Id>;
      ids.forEach((id, k) => {
        const c = made[k];
        if (!c) return;
        map.set(id, c);
        mapOpenings(m, id, c, map);
      });
      created.push(...made);
    });
    return { model: m, created };
  },
  grips: pathGrips,
};

const shiftZ = <T extends { readonly id: Id }>(
  m: Model,
  ids: readonly Id[],
  z: number,
  fn: (e: T) => T,
  of: (m: Model, id: Id) => T,
) =>
  Math.abs(z) < 1e-9
    ? m
    : putElements(
        m,
        ids.map((id) => fn(of(m, id)) as never),
      );

function planCopy(
  run: (m: Model, ids: Id[], vector: Vec2) => { model: Model; created?: readonly Id[] },
  lift: (m: Model, ids: readonly Id[], z: number) => Model,
): NonNullable<Mover['copy']> {
  return (model, ids, vs, _ctx, maps) => {
    let m = model;
    const created: Id[] = [];
    vs.forEach((v, i) => {
      const r = run(m, [...ids], flat(v));
      const made = [...(r.created ?? [])];
      m = lift(r.model, made, v.z);
      ids.forEach((id, k) => made[k] && maps[i]?.set(id, made[k]));
      created.push(...made);
    });
    return { model: m, created };
  };
}

export const liftSlabs = (m: Model, ids: readonly Id[], z: number) =>
  shiftZ(m, ids, z, (s) => ({ ...s, topOffset: s.topOffset + z }), slabOf);
export const liftRoofs = (m: Model, ids: readonly Id[], z: number) =>
  shiftZ(m, ids, z, (r) => ({ ...r, refOffset: r.refOffset + z }), roofOf);

export const slabMover: Mover = {
  key: 'slabIds',
  label: 'desky',
  // Deska navázaná na stěny mimo výběr (nebo na místnost) se sama neposune – jde za stěnami (3.2 bod 7).
  move: (model, ids, v, ctx, sel) => {
    const walls = new Set(sel.wallIds ?? []);
    const own = ids.filter((id) => !followsWalls(slabOf(model, id), walls));
    const m = own.length ? slabMove.run(model, { slabIds: own, vector: flat(v) }, ctx).model : model;
    const carried = own.map((id) =>
      withCarriedEdges(slabOf(model, id), slabOf(m, id), (w) => (walls.has(w) ? w : undefined)),
    );
    return liftSlabs(putElements(m, carried), ids, v.z);
  },
  copy(model, ids, vs, ctx, maps, sel) {
    const run = (m: Model, slabIds: Id[], vector: Vec2) =>
      slabMove.run(m, { slabIds, vector, copy: true }, ctx);
    const r = planCopy(run, liftSlabs)(model, ids, vs, ctx, maps, sel);
    // Kopie drží kopie stěn, na které je navázaný originál (RD-74).
    const linked = maps.flatMap((map) =>
      ids.flatMap((id) => {
        const [s, c] = [slabOf(model, id), slabOf(r.model, map.get(id) ?? id)];
        const placed = relinkByContact(r.model, c, detachedSegments(c), linkedWalls(s, map));
        return withCarriedEdges(s, placed, (w) => map.get(w));
      }),
    );
    return { ...r, model: putElements(r.model, linked) };
  },
  grips: (model, id) => {
    const s = slabOf(model, id);
    return s.outline.map((p) => ({ ...p, z: s.topOffset }));
  },
};

export const roofMover: Mover = {
  key: 'roofIds',
  label: 'střechy',
  move: (model, ids, v, ctx) =>
    liftRoofs(roofMove.run(model, { roofIds: [...ids], vector: flat(v) }, ctx).model, ids, v.z),
  copy: (model, ids, vs, ctx, maps, sel) =>
    planCopy((m, roofIds, vector) => roofMove.run(m, { roofIds, vector, copy: true }, ctx), liftRoofs)(
      model,
      ids,
      vs,
      ctx,
      maps,
      sel,
    ),
  grips: (model, id) => {
    const r = roofOf(model, id);
    return r.outline.map((p) => ({ ...p, z: r.refOffset }));
  },
};
