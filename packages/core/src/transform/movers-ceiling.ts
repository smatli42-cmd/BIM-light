// Podhled ve službě přesunu, kopie, otočení a zrcadlení. Podhled přes celou místnost drží její obrys: vodorovně se
// sám neposune, jde za místností (kopie dostane kopii místnosti, bez ní vlastní obrys); svisle se mění výška.
import { checkHeight } from '../ceiling/check-height.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { ownOutline } from '../ceiling/follow.ts';
import type { Ceiling, CeilingOutline } from '../ceiling/types.ts';
import { fail } from '../commands/types.ts';
import { add } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapOutline, type Shaper, type Similarity } from './similar.ts';
import { flat, type CopyMaps, type Mover, type SelectionIds, type Vec3 } from './types.ts';

const ceilingOf = (m: Model, id: Id): Ceiling =>
  m.ceilings[id] ?? fail('not-found', `Podhled ${id} neexistuje`);

const put = (m: Model, list: readonly Ceiling[]): Model => ({
  ...m,
  ceilings: { ...m.ceilings, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});

/** Posun výšky: od podlahy nahoru, pod stropem opačně. */
const lifted = (c: Ceiling, z: number): Ceiling =>
  z ? { ...c, height: { ...c.height, value: c.height.value + (c.height.from === 'floor' ? z : -z) } } : c;

/** Svislý posun do mezí místnosti; podhled pod stropem jde s deskou, která se posouvá také. */
function raised(m: Model, ids: readonly Id[], z: number, sel: SelectionIds): Model {
  if (!z) return m;
  const list = ids
    .map((id) => ceilingOf(m, id))
    .filter((c) => !(c.height.from === 'slab' && sel.slabIds?.length))
    .map((c) => lifted(c, z));
  const out = put(m, list);
  if (!sel.slabIds?.length) list.forEach((c) => checkHeight(out, c));
  return out;
}

type OwnMap = (o: Extract<CeilingOutline, { kind: 'own' }>) => CeilingOutline;

const shiftOwn =
  (v: Vec3): OwnMap =>
  (o) => ({
    ...o,
    points: o.points.map((p) => add(p, flat(v))),
    ...(o.holes && { holes: o.holes.map((h) => h.map((p) => add(p, flat(v)))) }),
  });

const shapeOwn =
  (t: Similarity): OwnMap =>
  (o) => ({
    ...o,
    points: mapOutline(t, o.points),
    ...(o.holes && { holes: o.holes.map((h) => mapOutline(t, h)) }),
  });

const mapped = (c: Ceiling, map: OwnMap): Ceiling =>
  c.outline.kind === 'own' ? { ...c, outline: map(c.outline) } : c;

/** Kopie: v kopii místnosti drží její obrys, jinak vlastní obrys na místě kopie. */
function copies(m: Model, ids: readonly Id[], maps: CopyMaps, newId: () => Id, map: (i: number) => OwnMap) {
  const out: Ceiling[] = [];
  maps.forEach((ours, i) =>
    ids.forEach((id) => {
      const c = ceilingOf(m, id);
      const o = c.outline;
      const roomId = o.kind === 'room' ? ours.get(o.roomId) : undefined;
      const own = o.kind === 'own' ? o : ownOutline(m, o.roomId);
      if (!roomId && !own) return;
      const outline: CeilingOutline = roomId ? { kind: 'room', roomId } : map(i)(own as never);
      const copy = { ...c, id: newId(), outline };
      ours.set(id, copy.id);
      out.push(copy);
    }),
  );
  return { model: put(m, out), created: out.map((c) => c.id) };
}

export const ceilingMover: Mover = {
  key: 'ceilingIds',
  label: 'podhledy',
  move: (m, ids, v, _ctx, sel) =>
    raised(
      put(
        m,
        ids.map((id) => mapped(ceilingOf(m, id), shiftOwn(v))),
      ),
      ids,
      v.z,
      sel,
    ),
  copy(m, ids, vs, ctx, maps, sel) {
    const r = copies(m, ids, maps, ctx.newId, (i) => shiftOwn(vs[i] as Vec3));
    const n = r.created.length / (vs.length || 1);
    const model = vs.reduce(
      (out, v, i) => raised(out, r.created.slice(i * n, (i + 1) * n), v.z, sel),
      r.model,
    );
    return { ...r, model };
  },
  grips(m, id) {
    const s = solvedCeiling(m, id);
    if (!s) return [];
    const z = s.bottom - (m.storeys[s.ceiling.storeyId]?.elevation ?? 0);
    return s.plan.flatMap((p) => p.outer.map((q) => ({ ...q, z })));
  },
};

export const ceilingShaper: Shaper = {
  key: 'ceilingIds',
  transform: (m, ids, t) =>
    put(
      m,
      ids.map((id) => mapped(ceilingOf(m, id), shapeOwn(t))),
    ),
  copy: (m, ids, ts, ctx, maps) => copies(m, ids, maps, ctx.newId, (i) => shapeOwn(ts[i] as Similarity)),
};
