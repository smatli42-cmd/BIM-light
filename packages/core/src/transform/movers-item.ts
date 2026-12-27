// Předmět ve společné službě přesunu, kopie, otočení a zrcadlení (pravidla-interakce: Přesun a kopie):
// posun mění vkládací bod a výšku, otočení natočení, zrcadlení přepne příznak `mirrored` (šablona kreslí
// zrcadlově – jednostranná područka, přehyb přikrývky; návrh volného nábytku 4.1).
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { itemOutline } from '../item/frame.ts';
import { flippedMount } from '../item/mirror-mount.ts';
import { mapMount } from '../item/host-id.ts';
import { faceHostIds, faceOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { mapAngle, mapPt, wrapDeg, type Shaper, type Similarity } from './similar.ts';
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
    ? { ...c, point, rotation: wrapDeg(rotation + 180), mirrored: !c.mirrored }
    : { ...c, point, rotation: wrapDeg(rotation) };
}

/**
 * Kopie uloženého kusu (S2, J1): s kopií skříně, desky nebo stěny jde na kopii hostitele. Spotřebič bez kopie skříně
 * stojí volně tam, kam ho kopie posunula; kus na ploše a panel mezi skříněmi zůstane na témže hostiteli
 * (followMounts ho uvolní, když na něj kopie nedopadne).
 */
function rehosted(c: Item, map: Map<Id, Id> | undefined): Item {
  const m = c.mount;
  if (!m) return c;
  const to = (id: Id) => map?.get(id) ?? id;
  if (m.kind !== 'slot' || map?.has(m.cabinetId)) return { ...c, mount: mapMount(m, to) };
  const { mount: _h, ...free } = c;
  return free;
}

function copies<T>(
  model: Model,
  ids: readonly Id[],
  list: readonly T[],
  maps: CopyMaps,
  newId: () => Id,
  f: (c: Item, x: T, map: Map<Id, Id> | undefined) => Item,
) {
  const out = list.flatMap((x, i) =>
    ids.map((id) => {
      const c = rehosted({ ...f(itemOf(model, id), x, maps[i]), id: newId() }, maps[i]);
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
  copy: (model, ids, ts, ctx, maps) =>
    copies(model, ids, ts, maps, ctx.newId, (c, t, map) => {
      const x = shapedItem(c, t);
      const host = faceOf(c)?.host;
      const own = host && faceHostIds(host).cabinet;
      // Kopie na zrcadlené kopii skříně: dílec je v zrcadle, uložení na něm taky.
      return t.mirrored && own && map?.has(own) ? flippedMount(model, x) : x;
    }),
};
