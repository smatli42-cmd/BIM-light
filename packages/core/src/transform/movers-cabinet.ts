// Skříň ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie): posun
// a otočení mění jen počátek a natočení (dílce jsou v lokální soustavě). Zrcadlení zachová pravotočivou
// soustavu: osa x se obrátí, dílce se překlopí v rámci šířky skříně a závěsy dvířek prohodí; přihrádky se
// zrcadlí s nimi (cabinet/mirror.ts), aby přestavba stranu pantů nevrátila (Revit: zrcadlení rodiny nábytku).
import { cabinetBox, boardBox } from '../cabinet/frame.ts';
import { mirroredCabinet } from '../cabinet/mirror.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { mapAngle, mapPt, swapLR, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const cabinetOf = (m: Model, id: Id): Cabinet =>
  m.cabinets?.[id] ?? fail('not-found', `Skříň ${id} neexistuje`);

const putCabinets = (m: Model, list: readonly Cabinet[]): Model => ({
  ...m,
  cabinets: { ...m.cabinets, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});

const moved = (c: Cabinet, v: Vec3): Cabinet => ({
  ...c,
  position: { x: c.position.x + v.x, y: c.position.y + v.y },
  elevation: c.elevation + v.z,
});

/** Dílec překlopený v ose x skříně (x0..x1) se prohozeným závěsem. */
function flipped(b: Board, x0: number, x1: number, t: Similarity): Board {
  const k = boardBox(b);
  const x = x0 + x1 - (k.x + k.dx);
  return { ...b, x, ...(b.hinge && { hinge: swapLR(t, b.hinge) }) };
}

/** Skříň zobrazená shodností (otočení, zrcadlení). */
export function shapedCabinet(c: Cabinet, t: Similarity): Cabinet {
  const position = mapPt(t, c.position);
  const angle = mapAngle(t, c.angle);
  if (!t.mirrored) return { ...c, position, angle };
  const box = cabinetBox(c);
  const x0 = box.x;
  const x1 = box.x + box.dx;
  const a = ((angle + 180) * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  return mirroredCabinet(
    {
      ...c,
      angle: angle + 180,
      position: { x: position.x - ex.x * (x0 + x1), y: position.y - ex.y * (x0 + x1) },
    },
    c.boards.map((b) => flipped(b, x0, x1, t)),
  );
}

function copies<T>(
  model: Model,
  ids: readonly Id[],
  list: readonly T[],
  maps: CopyMaps,
  newId: () => Id,
  f: (c: Cabinet, x: T) => Cabinet,
) {
  const out = list.flatMap((x, i) =>
    ids.map((id) => {
      const c = { ...f(cabinetOf(model, id), x), id: newId() };
      maps[i]?.set(id, c.id);
      return c;
    }),
  );
  return { model: putCabinets(model, out), created: out.map((c) => c.id) };
}

export const cabinetMover: Mover = {
  key: 'cabinetIds',
  label: 'skříně',
  move: (model, ids, v) =>
    putCabinets(
      model,
      ids.map((id) => moved(cabinetOf(model, id), v)),
    ),
  copy: (model, ids, vs, ctx, maps) => copies(model, ids, vs, maps, ctx.newId, moved),
  grips(model, id) {
    const c = cabinetOf(model, id);
    const z = (model.storeys[c.storeyId]?.elevation ?? 0) + c.elevation;
    const b = cabinetBox(c);
    const a = (c.angle * Math.PI) / 180;
    const at = (x: number, y: number) => ({
      x: c.position.x + x * Math.cos(a) - y * Math.sin(a),
      y: c.position.y + x * Math.sin(a) + y * Math.cos(a),
      z,
    });
    return [at(b.x, b.y), at(b.x + b.dx, b.y), at(b.x + b.dx, b.y + b.dy), at(b.x, b.y + b.dy)];
  },
};

export const cabinetShaper: Shaper = {
  key: 'cabinetIds',
  transform: (model, ids, t) =>
    putCabinets(
      model,
      ids.map((id) => shapedCabinet(cabinetOf(model, id), t)),
    ),
  copy: (model, ids, ts, ctx, maps) => copies(model, ids, ts, maps, ctx.newId, shapedCabinet),
};
