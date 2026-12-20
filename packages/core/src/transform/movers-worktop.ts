// Pracovní deska ve společné službě přesunu a kopie (pravidla-interakce: Přesun a kopie): obrys desky se
// počítá ze skříněk, posun desky proto posune její skříňky (ty, které výběr neposouvá už sám). Kopie desky
// vznikne jen s kopiemi všech jejích skříněk (posunovač skříní je v registru dřív – mapa kopií je hotová),
// jinak ji příkaz odmítne; kopie dostane nové označení (PD2…).
import { fail } from '../commands/types.ts';
import { nextWorktopMark } from '../commands/worktop/shared.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop, WorktopJunction } from '../worktop/types.ts';
import { cabinetMover } from './movers-cabinet.ts';
import type { Shaper, Similarity } from './similar.ts';
import type { CopyMaps, Mover } from './types.ts';

const worktopOf = (m: Model, id: Id): Worktop =>
  m.worktops?.[id] ?? fail('not-found', `Pracovní deska ${id} neexistuje`);

/** Spoj kopie: na kopii své skříňky; zrcadlení prohodí levý a pravý konec řady. Spoj cizí skříňky odpadne. */
function copiedJunctions(w: Worktop, map: Map<Id, Id> | undefined, mirrored: boolean) {
  return (w.junctions ?? []).flatMap((j) => {
    const cabinetId = w.cabinetIds.includes(j.cabinetId) ? map?.get(j.cabinetId) : undefined;
    if (!cabinetId) return [];
    const end: WorktopJunction['end'] = mirrored ? (j.end === 'start' ? 'end' : 'start') : j.end;
    return [{ ...j, cabinetId, end }];
  });
}

/** Kopie desek pro každou kopii skříněk (`mirrored[i]` = i-tá kopie je zrcadlená). */
function copies(
  model: Model,
  ids: readonly Id[],
  mirrored: readonly boolean[],
  newId: () => Id,
  maps: CopyMaps,
) {
  const out: Worktop[] = [];
  mirrored.forEach((mir, i) => {
    const map = maps[i];
    for (const id of ids) {
      const w = worktopOf(model, id);
      const cabinetIds = w.cabinetIds.map((c) => map?.get(c));
      if (cabinetIds.some((c) => !c))
        fail('invalid-params', `Pracovní deska ${w.mark} jde kopírovat jen se skříňkami pod ní`);
      const taken = { ...model.worktops, ...Object.fromEntries(out.map((o) => [o.id, o])) };
      const mark = nextWorktopMark({ ...model, worktops: taken });
      const { junctions: _old, ...plain } = w;
      const junctions = copiedJunctions(w, map, mir);
      const copy = {
        ...plain,
        id: newId(),
        mark,
        cabinetIds: cabinetIds as Id[],
        ...(junctions.length && { junctions }),
      };
      map?.set(id, copy.id);
      out.push(copy);
    }
  });
  const worktops = { ...model.worktops, ...Object.fromEntries(out.map((w) => [w.id, w])) };
  return { model: { ...model, worktops }, created: out.map((w) => w.id) };
}

/** Na místě: obrys jde se skříňkami sám; zrcadlení prohodí konce řad ve spojích. */
function shapedInPlace(model: Model, ids: readonly Id[], t: Similarity): Model {
  if (!t.mirrored) return model;
  const list = ids.map((id) => {
    const w = worktopOf(model, id);
    const junctions = w.junctions?.map((j) => ({
      ...j,
      end: j.end === 'start' ? ('end' as const) : ('start' as const),
    }));
    return junctions ? { ...w, junctions } : w;
  });
  return { ...model, worktops: { ...model.worktops, ...Object.fromEntries(list.map((w) => [w.id, w])) } };
}

/** Deska v otočení a zrcadlení výběru (registr tvarovačů za skříněmi – mapy kopií skříněk jsou hotové). */
export const worktopShaper: Shaper = {
  key: 'worktopIds',
  transform: (model, ids, t) => shapedInPlace(model, ids, t),
  copy: (model, ids, ts, ctx, maps) =>
    copies(
      model,
      ids,
      ts.map((t) => !!t.mirrored),
      ctx.newId,
      maps,
    ),
};

export const worktopMover: Mover = {
  key: 'worktopIds',
  label: 'pracovní desky',
  move(model, ids, v, ctx, sel) {
    const own = new Set(sel.cabinetIds ?? []);
    const cabs = [...new Set(ids.flatMap((id) => worktopOf(model, id).cabinetIds))].filter(
      (id) => !own.has(id) && model.cabinets[id],
    );
    return cabs.length ? cabinetMover.move(model, cabs, v, ctx, sel) : model;
  },
  copy: (model, ids, vs, ctx, maps) =>
    copies(
      model,
      ids,
      vs.map(() => false),
      ctx.newId,
      maps,
    ),
  grips(model, id) {
    const g = worktopGeometry(model, worktopOf(model, id));
    return g ? g.outline.flatMap((p) => p.outer.map((q) => ({ ...q, z: g.z1 }))) : [];
  },
};
