// Kopie sestavy (A5, Rozhodl Code A5-1): sestava se vybírá jako členové + společné díly. Když kopie výběru
// obsahuje kopie všech členů, vznikne i kopie sestavy s novým označením (A11) a společné díly kopie patří jí;
// kopie společného dílu bez celé sestavy se stane obyčejnou pracovní deskou.
import type { CommandContext } from '../commands/types.ts';
import { nextFurnitureMark } from '../furniture/marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Worktop } from '../worktop/types.ts';
import { withMemberMarks } from './follow.ts';
import type { FurnitureAssembly } from './types.ts';

function copyOne(m: Model, map: Map<Id, Id>, ctx: CommandContext): Model {
  let out = m;
  const remap = new Map<Id, Id>();
  for (const a of Object.values(m.furnitureAssemblies)) {
    const ids = a.memberIds.map((id) => map.get(id));
    if (ids.some((id) => !id)) continue;
    const copy: FurnitureAssembly = {
      ...a,
      id: ctx.newId(),
      mark: nextFurnitureMark(out, 'cabinet'),
      memberIds: ids as Id[],
    };
    remap.set(a.id, copy.id);
    out = { ...out, furnitureAssemblies: { ...out.furnitureAssemblies, [copy.id]: copy } };
  }
  const copies = new Set(map.values());
  const worktops: Record<Id, Worktop> = { ...out.worktops };
  for (const w of Object.values(out.worktops)) {
    if (!copies.has(w.id) || !w.assemblyId) continue;
    const to = remap.get(w.assemblyId);
    if (to) worktops[w.id] = { ...w, assemblyId: to };
    else {
      const { assemblyId: _a, role: _r, ...plain } = w;
      worktops[w.id] = plain;
    }
  }
  return { ...out, worktops };
}

/** Po kopii výběru: kopie sestav, jejichž všichni členové se zkopírovali (pro každou mapu kopie). */
export function copyAssemblies(m: Model, maps: readonly Map<Id, Id>[], ctx: CommandContext): Model {
  if (!Object.keys(m.furnitureAssemblies ?? {}).length) return m;
  return withMemberMarks(maps.reduce((acc, map) => copyOne(acc, map, ctx), m));
}
