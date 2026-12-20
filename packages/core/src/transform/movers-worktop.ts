// Pracovní deska ve společné službě přesunu a kopie (pravidla-interakce: Přesun a kopie): obrys desky se
// počítá ze skříněk, posun desky proto posune její skříňky (ty, které výběr neposouvá už sám). Kopie desky
// vznikne jen s kopiemi všech jejích skříněk (posunovač skříní je v registru dřív – mapa kopií je hotová),
// jinak ji příkaz odmítne; kopie dostane nové označení (PD2…).
import { fail } from '../commands/types.ts';
import { nextWorktopMark } from '../commands/worktop/shared.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import { cabinetMover } from './movers-cabinet.ts';
import type { Mover } from './types.ts';

const worktopOf = (m: Model, id: Id): Worktop =>
  m.worktops?.[id] ?? fail('not-found', `Pracovní deska ${id} neexistuje`);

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
  copy(model, ids, vs, ctx, maps) {
    const out: Worktop[] = [];
    vs.forEach((_, i) => {
      const map = maps[i];
      for (const id of ids) {
        const w = worktopOf(model, id);
        const cabinetIds = w.cabinetIds.map((c) => map?.get(c));
        if (cabinetIds.some((c) => !c))
          fail('invalid-params', `Pracovní deska ${w.mark} jde kopírovat jen se skříňkami pod ní`);
        const taken = { ...model.worktops, ...Object.fromEntries(out.map((o) => [o.id, o])) };
        const mark = nextWorktopMark({ ...model, worktops: taken });
        // Spoje rohů jdou na kopie svých skříněk (E4f / 2).
        const junctions = w.junctions?.map((j) => ({
          ...j,
          cabinetId: map?.get(j.cabinetId) ?? j.cabinetId,
        }));
        const copy = {
          ...w,
          id: ctx.newId(),
          mark,
          cabinetIds: cabinetIds as Id[],
          ...(junctions && { junctions }),
        };
        map?.set(id, copy.id);
        out.push(copy);
      }
    });
    const worktops = { ...model.worktops, ...Object.fromEntries(out.map((w) => [w.id, w])) };
    return { model: { ...model, worktops }, created: out.map((w) => w.id) };
  },
  grips(model, id) {
    const g = worktopGeometry(model, worktopOf(model, id));
    return g ? g.outline.flatMap((p) => p.outer.map((q) => ({ ...q, z: g.z1 }))) : [];
  },
};
