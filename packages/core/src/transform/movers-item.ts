// Předmět ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie):
// posun mění vkládací bod a výšku, otočení natočení, zrcadlení přepne příznak `mirrored` (šablona kreslí
// zrcadlově – jednostranná područka, přehyb přikrývky; návrh volného nábytku 4.1).
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { itemOutline } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { mapAngle, mapPt, type Shaper, type Similarity } from './similar.ts';
import type { CopyMaps, Mover, Vec3 } from './types.ts';

const itemOf = (m: Model, id: Id): Item => m.items?.[id] ?? fail('not-found', `Předmět ${id} neexistuje`);

const put = (m: Model, list: readonly Item[]): Model => ({
  ...m,
  items: { ...m.items, ...Object.fromEntries(list.map((c) => [c.id, c])) },
});

const moved = (c: Item, v: Vec3): Item => ({
  ...c,
  point: { x: c.point.x + v.x, y: c.point.y + v.y },
  elevation: c.elevation + v.z,
});

/** Předmět zobrazený shodností: natočení se zobrazí jako směr čela, zrcadlení přepne stranu. */
export function shapedItem(c: Item, t: Similarity): Item {
  const point = mapPt(t, c.point);
  const rotation = mapAngle(t, c.rotation);
  return t.mirrored
    ? { ...c, point, rotation: rotation + 180, mirrored: !c.mirrored }
    : { ...c, point, rotation };
}

/**
 * Kopie uloženého kusu (S2, J1): s kopií skříně nebo desky jde na kopii hostitele. Spotřebič bez kopie skříně
 * stojí volně tam, kam ho kopie posunula; kus na ploše zůstane na téže ploše (followMounts ho uvolní, když
 * kopie na plochu nedopadne).
 */
const anchorCopy = (id: Id | undefined, map: Map<Id, Id> | undefined) =>
  id ? { cabinet: map?.get(id) ?? id } : {};

function rehosted(c: Item, map: Map<Id, Id> | undefined): Item {
  const m = c.mount;
  if (!m) return c;
  if (m.kind === 'face') {
    const h = m.host;
    const host =
      'worktop' in h
        ? { worktop: map?.get(h.worktop) ?? h.worktop, ...anchorCopy(h.cabinet, map) }
        : { board: [map?.get(h.board[0]) ?? h.board[0], h.board[1]] as const };
    return { ...c, mount: { ...m, host } };
  }
  const cabinetId = map?.get(m.cabinetId);
  if (cabinetId) return { ...c, mount: { ...m, cabinetId } };
  const { mount: _h, ...free } = c;
  return free;
}

function copies<T>(
  model: Model,
  ids: readonly Id[],
  list: readonly T[],
  maps: CopyMaps,
  newId: () => Id,
  f: (c: Item, x: T) => Item,
) {
  const out = list.flatMap((x, i) =>
    ids.map((id) => {
      const c = rehosted({ ...f(itemOf(model, id), x), id: newId() }, maps[i]);
      maps[i]?.set(id, c.id);
      return c;
    }),
  );
  return { model: put(model, out), created: out.map((c) => c.id) };
}

export const itemMover: Mover = {
  key: 'itemIds',
  label: 'předměty',
  move: (model, ids, v) =>
    put(
      model,
      ids.map((id) => moved(itemOf(model, id), v)),
    ),
  copy: (model, ids, vs, ctx, maps) => copies(model, ids, vs, maps, ctx.newId, moved),
  grips(model, id) {
    const c = itemOf(model, id);
    const z = (model.storeys[c.storeyId]?.elevation ?? 0) + c.elevation;
    return [c.point, ...itemOutline(model, c)].map((p) => ({ ...p, z }));
  },
};

export const itemShaper: Shaper = {
  key: 'itemIds',
  transform: (model, ids, t) =>
    put(
      model,
      ids.map((id) => shapedItem(itemOf(model, id), t)),
    ),
  copy: (model, ids, ts, ctx, maps) => copies(model, ids, ts, maps, ctx.newId, shapedItem),
};
