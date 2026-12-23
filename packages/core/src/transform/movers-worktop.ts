// Pracovní deska ve společné službě přesunu a kopie (pravidla-interakce: Přesun a kopie): obrys desky se
// počítá ze skříněk, posun desky proto posune její skříňky (ty, které výběr neposouvá už sám). Kopie desky
// vznikne jen s kopiemi všech jejích skříněk (posunovač skříní je v registru dřív – mapa kopií je hotová),
// jinak ji příkaz odmítne; kopie dostane nové označení (PD2…).
import { fail } from '../commands/types.ts';
import { nextWorktopMark } from '../commands/worktop/shared.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { mirroredWorktop, withMappedCutouts } from '../worktop/transform.ts';
import type { Worktop } from '../worktop/types.ts';
import { cabinetMover } from './movers-cabinet.ts';
import type { Shaper, Similarity } from './similar.ts';
import type { CopyMaps, Mover, SelectionIds } from './types.ts';

const worktopOf = (m: Model, id: Id): Worktop =>
  m.worktops?.[id] ?? fail('not-found', `Pracovní deska ${id} neexistuje`);

/** Spoj kopie na kopii své skříňky; spoj cizí skříňky odpadne. */
function copiedJunctions(w: Worktop, map: Map<Id, Id> | undefined) {
  return (w.junctions ?? []).flatMap((j) => {
    const cabinetId = w.cabinetIds.includes(j.cabinetId) ? map?.get(j.cabinetId) : undefined;
    return cabinetId ? [{ ...j, cabinetId }] : [];
  });
}

/** Kopie desek pro každou kopii skříněk (`ts[i]` = shodnost i-té kopie). */
function copies(
  model: Model,
  ids: readonly Id[],
  ts: readonly Similarity[],
  newId: () => Id,
  maps: CopyMaps,
) {
  const out: Worktop[] = [];
  ts.forEach((t, i) => {
    const map = maps[i];
    for (const id of ids) {
      const w = worktopOf(model, id);
      const cabinetIds = w.cabinetIds.map((c) => map?.get(c));
      if (cabinetIds.some((c) => !c))
        fail('invalid-params', `Pracovní deska ${w.mark} jde kopírovat jen se skříňkami pod ní`);
      const taken = { ...model.worktops, ...Object.fromEntries(out.map((o) => [o.id, o])) };
      const mark = nextWorktopMark({ ...model, worktops: taken });
      const { junctions: _old, ...plain } = w;
      const junctions = copiedJunctions(w, map);
      const same: Worktop = {
        ...plain,
        id: newId(),
        mark,
        cabinetIds: cabinetIds as Id[],
        ...(junctions.length && { junctions }),
      };
      const copy = t.mirrored ? mirroredWorktop(model, same, t) : withMappedCutouts(same, t);
      map?.set(id, copy.id);
      out.push(copy);
    }
  });
  const worktops = { ...model.worktops, ...Object.fromEntries(out.map((w) => [w.id, w])) };
  return { model: { ...model, worktops }, created: out.map((w) => w.id) };
}

/**
 * Na místě: obrys jde se skříňkami sám, ruční výřezy hned s ním – kopie v odkladišti nebo ve schránce v modelu
 * před příkazem není a worktop/follow.ts by jejich pohyb nepoznal. Zrcadlení prohodí i strany desky.
 */
function shapedInPlace(model: Model, ids: readonly Id[], t: Similarity, sel: SelectionIds): Model {
  const own = new Set(sel.cabinetIds ?? []);
  const list = ids
    .map((id) => worktopOf(model, id))
    .filter((w) => w.cabinetIds.every((id) => own.has(id)))
    .map((w) => (t.mirrored ? mirroredWorktop(model, w, t) : withMappedCutouts(w, t)));
  return { ...model, worktops: { ...model.worktops, ...Object.fromEntries(list.map((w) => [w.id, w])) } };
}

/** Deska v otočení a zrcadlení výběru (registr tvarovačů za skříněmi – mapy kopií skříněk jsou hotové). */
export const worktopShaper: Shaper = {
  key: 'worktopIds',
  transform: (model, ids, t, _ctx, sel) => shapedInPlace(model, ids, t, sel),
  copy: (model, ids, ts, ctx, maps) => copies(model, ids, ts, ctx.newId, maps),
};

export const worktopMover: Mover = {
  key: 'worktopIds',
  label: 'pracovní desky',
  move(model, ids, v, ctx, sel) {
    const own = new Set(sel.cabinetIds ?? []);
    const cabs = [...new Set(ids.flatMap((id) => worktopOf(model, id).cabinetIds))].filter(
      (id) => !own.has(id) && model.cabinets[id],
    );
    const m = cabs.length ? cabinetMover.move(model, cabs, v, ctx, sel) : model;
    const t = { ...v, rotationDeg: 0, mirrored: false };
    const moved = ids.map((id) => withMappedCutouts(worktopOf(m, id), t));
    return { ...m, worktops: { ...m.worktops, ...Object.fromEntries(moved.map((w) => [w.id, w])) } };
  },
  copy: (model, ids, vs, ctx, maps) =>
    copies(
      model,
      ids,
      vs.map((v) => ({ ...v, rotationDeg: 0, mirrored: false })),
      ctx.newId,
      maps,
    ),
  grips(model, id) {
    const g = worktopGeometry(model, worktopOf(model, id));
    return g ? g.outline.flatMap((p) => p.outer.map((q) => ({ ...q, z: g.z1 }))) : [];
  },
};
