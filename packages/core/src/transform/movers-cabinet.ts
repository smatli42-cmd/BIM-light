// Skříň ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie): posun
// a otočení mění jen počátek a natočení (dílce jsou v lokální soustavě). Zrcadlení zachová pravotočivou
// soustavu: osa x se obrátí, dílce se překlopí v rámci šířky skříně a závěsy dvířek prohodí; přihrádky se
// zrcadlí s nimi (cabinet/mirror.ts), aby přestavba stranu pantů nevrátila (Revit: zrcadlení rodiny nábytku).
import { cabinetBox } from '../cabinet/frame.ts';
import { turnedPlanDims } from '../cabinet/dim-keep.ts';
import { mirroredCabinet, mirrorSpan } from '../cabinet/mirror.ts';
import { cabinetSlidingProblem } from '../cabinet/sliding-check.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { withMirroredMounts } from '../item/mirror-mount.ts';
import type { Model } from '../model/types.ts';
import { mapAngle, mapPt, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const cabinetOf = (m: Model, id: Id): Cabinet =>
  m.cabinets?.[id] ?? fail('not-found', `Skříň ${id} neexistuje`);

const putCabinets = (m: Model, list: readonly Cabinet[]): Model => ({
  ...m,
  cabinets: { ...m.cabinets, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});

function moved(c: Cabinet, v: Vec3): Cabinet {
  const next = {
    ...c,
    position: { x: c.position.x + v.x, y: c.position.y + v.y },
    elevation: c.elevation + v.z,
  };
  // Dveře před korpusem přesahují dno – spuštěná skříň pro ně musí mít místo jako v cabinet.update.
  const doors = v.z < 0 ? cabinetSlidingProblem(next) : null;
  return doors ? fail('invalid', doors) : next;
}

/** Skříň zobrazená shodností (otočení, zrcadlení) i s vlastními kótami půdorysu. */
export function shapedCabinet(c: Cabinet, t: Similarity): Cabinet {
  return turnedPlanDims(c, shaped(c, t), t);
}

function shaped(c: Cabinet, t: Similarity): Cabinet {
  const position = mapPt(t, c.position);
  const angle = mapAngle(t, c.angle);
  if (!t.mirrored) return { ...c, position, angle };
  const span = mirrorSpan(c);
  const a = ((angle + 180) * Math.PI) / 180;
  return mirroredCabinet({
    ...c,
    angle: angle + 180,
    position: { x: position.x - Math.cos(a) * span, y: position.y - Math.sin(a) * span },
  });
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
      // Výkres patří originálu; vlastní pohledy kopie založí cabinet.createDrawingViews.
      const { drawing: _, ...own } = f(cabinetOf(model, id), x);
      const c: Cabinet = { ...own, id: newId() };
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
  transform: (model, ids, t, _ctx, sel) =>
    putCabinets(
      t.mirrored ? withMirroredMounts(model, new Set(ids), new Set(sel.itemIds)) : model,
      ids.map((id) => shapedCabinet(cabinetOf(model, id), t)),
    ),
  copy: (model, ids, ts, ctx, maps) => copies(model, ids, ts, maps, ctx.newId, shapedCabinet),
};
