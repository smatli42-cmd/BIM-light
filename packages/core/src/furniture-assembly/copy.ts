// Kopie sestavy (A5, Rozhodl Code A5-1): sestava se vybírá jako členové + společné díly. Když kopie výběru
// obsahuje kopie všech členů, vznikne i kopie sestavy (označení má stejné jako originál) a společné díly kopie patří jí
// (A5c); kopie společného dílu bez celé sestavy se stane samostatným atypem.
import type { CommandContext } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { withMemberMarks } from './follow.ts';
import { followSharedParts } from './shared-follow.ts';
import type { FurnitureAssembly } from './types.ts';

/** Kopie společných dílů: patří kopii sestavy (bez vlastního čísla, dostane A11.S1), jinak samostatný atyp. */
function sharedCopies(m: Model, map: Map<Id, Id>, remap: Map<Id, Id>): Model {
  const copies = new Set(map.values());
  const cabinets: Record<Id, Cabinet> = { ...m.cabinets };
  for (const c of Object.values(m.cabinets)) {
    if (!copies.has(c.id) || !c.shared) continue;
    const s = c.shared;
    const to = remap.get(s.assemblyId);
    const ends = {
      ...(s.from && { from: map.get(s.from) ?? s.from }),
      ...(s.to && { to: map.get(s.to) ?? s.to }),
    };
    if (to) cabinets[c.id] = { ...c, mark: '', shared: { ...s, assemblyId: to, ...ends } };
    else {
      const { shared: _s, ...plain } = c;
      cabinets[c.id] = plain;
    }
  }
  return { ...m, cabinets };
}

function copyOne(m: Model, map: Map<Id, Id>, ctx: CommandContext): Model {
  const remap = new Map<Id, Id>();
  for (const a of Object.values(m.furnitureAssemblies)) {
    if (a.memberIds.every((id) => map.has(id))) remap.set(a.id, ctx.newId());
  }
  let out = sharedCopies(m, map, remap);
  for (const [from, id] of remap) {
    const a = m.furnitureAssemblies[from];
    if (!a) continue;
    const copy: FurnitureAssembly = {
      ...a,
      id,
      // Označení dostane podle stejných sestav projektu v posledním kroku po příkazu (type-marks.ts).
      mark: '',
      memberIds: a.memberIds.map((x) => map.get(x) ?? x),
    };
    out = { ...out, furnitureAssemblies: { ...out.furnitureAssemblies, [id]: copy } };
  }
  return out;
}

/** Po kopii výběru: kopie sestav, jejichž všichni členové se zkopírovali (pro každou mapu kopie). */
export function copyAssemblies(m: Model, maps: readonly Map<Id, Id>[], ctx: CommandContext): Model {
  if (!Object.keys(m.furnitureAssemblies ?? {}).length) return m;
  return followSharedParts(withMemberMarks(maps.reduce((acc, map) => copyOne(acc, map, ctx), m)));
}
