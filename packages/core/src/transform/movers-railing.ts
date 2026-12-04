// Zábradlí ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie):
// volné úseky trasy se posunou / zobrazí, hostované (schodiště, hrana desky) jdou za hostitelem – samy se
// nepohnou (Archicad asociativní zábradlí). Zrcadlení prohodí stranu schodiště vlevo ↔ vpravo.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { fail } from '../commands/types.ts';
import { mirroredSpan } from '../railing/edge-remap.ts';
import { railingGeometry } from '../railing/geometry.ts';
import type { Railing, RailingSegment } from '../railing/types.ts';
import { mapPt, swapLR, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const railingOf = (m: Model, id: Id): Railing =>
  m.railings?.[id] ?? fail('not-found', `Zábradlí ${id} neexistuje`);
export const putRailings = (m: Model, list: readonly Railing[]): Model => ({
  ...m,
  railings: { ...m.railings, ...Object.fromEntries(list.map((r) => [r.id, r])) },
});

const shiftSeg = (s: RailingSegment, v: Vec3): RailingSegment =>
  s.kind === 'free' ? { ...s, points: s.points.map((p) => ({ x: p.x + v.x, y: p.y + v.y })) } : s;

/** Úsek po podobnosti (otočení / zrcadlení). */
export const mapSeg = (s: RailingSegment, t: Similarity): RailingSegment =>
  s.kind === 'free'
    ? { ...s, points: s.points.map((p) => mapPt(t, p)) }
    : s.kind === 'stair'
      ? { ...s, side: swapLR(t, s.side) }
      : s;

const moved = (r: Railing, v: Vec3): Railing => ({ ...r, segments: r.segments.map((s) => shiftSeg(s, v)) });

/** Hostitelé úseků přepojení na kopie (schodiště a desky se kopírují dřív – pořadí registru). */
const remap = (s: RailingSegment, map: Map<Id, Id> | undefined): RailingSegment =>
  s.kind === 'stair'
    ? { ...s, stairId: map?.get(s.stairId) ?? s.stairId }
    : s.kind === 'slab-edge'
      ? { ...s, slabId: map?.get(s.slabId) ?? s.slabId }
      : s;

/**
 * Kopie schodiště vezme s sebou zábradlí, která jsou jen na kopírovaných schodištích (Revit): kopie se zapíše
 * do mapy, aby ji posunovač zábradlí nekopíroval podruhé. `seg` upraví úsek (zrcadlení strany).
 */
export function copyStairRailings(
  model: Model,
  maps: CopyMaps,
  newId: () => Id,
  seg: (s: RailingSegment, i: number) => RailingSegment = (s) => s,
): { model: Model; created: Id[] } {
  const created: Railing[] = [];
  maps.forEach((map, i) => {
    for (const r of Object.values(model.railings ?? {})) {
      const onStairs = r.segments.every((s) => s.kind === 'stair' && map.has(s.stairId));
      if (!onStairs || map.has(r.id)) continue;
      const c: Railing = { ...r, id: newId(), segments: r.segments.map((s) => remap(seg(s, i), map)) };
      map.set(r.id, c.id);
      created.push(c);
    }
  });
  return { model: putRailings(model, created), created: created.map((c) => c.id) };
}

export const railingMover: Mover = {
  key: 'railingIds',
  label: 'zábradlí',
  move: (model, ids, v) =>
    putRailings(
      model,
      ids.map((id) => moved(railingOf(model, id), v)),
    ),
  copy(model, ids, vs, ctx, maps: CopyMaps) {
    const copies = vs.flatMap((v, i) =>
      ids
        .filter((id) => !maps[i]?.has(id))
        .map((id) => {
          const r = moved(railingOf(model, id), v);
          const c = { ...r, id: ctx.newId(), segments: r.segments.map((s) => remap(s, maps[i])) };
          maps[i]?.set(id, c.id);
          return c;
        }),
    );
    return { model: putRailings(model, copies), created: copies.map((c) => c.id) };
  },
  grips(model, id) {
    const g = railingGeometry(model, railingOf(model, id));
    return typeof g === 'string' ? [] : g.path.map((p) => ({ ...p }));
  },
};

/** Úsek po hraně desky, která se kopíruje zrcadlově: pořadí bodů kopie je obrácené (revize 25-1). */
function onCopy(m: Model, s: RailingSegment, t: Similarity, map: Map<Id, Id> | undefined): RailingSegment {
  if (s.kind !== 'slab-edge' || !t.mirrored || !map?.has(s.slabId)) return s;
  const slab = m.elements[s.slabId];
  return slab?.category === 'slab' ? { ...s, ...mirroredSpan(slab.outline.length, s) } : s;
}

export const railingShaper: Shaper = {
  key: 'railingIds',
  // Strana na schodišti, které je ve výběru, se prohodí už se schodištěm (movers-stair.ts).
  transform: (model, ids, t, _ctx, sel) =>
    putRailings(
      model,
      ids.map((id) => {
        const r = railingOf(model, id);
        const own = (s: RailingSegment) => s.kind === 'stair' && sel.stairIds?.includes(s.stairId);
        return { ...r, segments: r.segments.map((s) => (own(s) ? s : mapSeg(s, t))) };
      }),
    ),
  copy(model, ids, ts, ctx, maps) {
    const copies = ts.flatMap((t, i) =>
      ids
        .filter((id) => !maps[i]?.has(id))
        .map((id) => {
          const r = railingOf(model, id);
          const segments = r.segments.map((s) => remap(onCopy(model, mapSeg(s, t), t, maps[i]), maps[i]));
          const c: Railing = { ...r, id: ctx.newId(), segments };
          maps[i]?.set(id, c.id);
          return c;
        }),
    );
    return { model: putRailings(model, copies), created: copies.map((c) => c.id) };
  },
};
