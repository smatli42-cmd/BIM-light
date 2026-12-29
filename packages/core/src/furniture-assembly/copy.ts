// Kopie sestavy (A5, Rozhodl Code A5-1): sestava se vybírá jako členové + společné díly. Když kopie výběru
// obsahuje kopie všech členů, vznikne i kopie sestavy (označení má stejné jako originál) a společné díly kopie patří jí
// (A5c); kopie společného dílu bez celé sestavy se stane samostatným atypem.
import type { CommandContext } from '../commands/types.ts';
import type { Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { withMemberMarks } from './follow.ts';
import { followSharedParts } from './shared-follow.ts';
import { coveredByParts, mirroredAssembly } from './mirror.ts';
import { assemblyAxis } from './shared-range.ts';
import type { AssemblyDim, FurnitureAssembly } from './types.ts';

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

/** Vlastní kóty s odkazy na kopie kusů (kóta na kus, který kopii nemá, zmizí). */
export function dimsOnCopies(a: FurnitureAssembly, copies: ReadonlyMap<Id, Id>): AssemblyDim[] | undefined {
  if (!a.dims) return undefined;
  const out: AssemblyDim[] = [];
  for (const d of a.dims) {
    const refs = d.refs?.map((r) => (r ? { ...r, piece: copies.get(r.piece) ?? '' } : null));
    if (refs?.some((r) => r && !r.piece)) continue;
    out.push({ ...d, ...(refs && { refs }) });
  }
  return out;
}

function copyOne(m: Model, map: Map<Id, Id>, ctx: CommandContext, t?: Similarity): Model {
  const remap = new Map<Id, Id>();
  for (const a of Object.values(m.furnitureAssemblies)) {
    if (a.memberIds.every((id) => map.has(id))) remap.set(a.id, ctx.newId());
  }
  let out = sharedCopies(m, map, remap);
  for (const [from, id] of remap) {
    const a = m.furnitureAssemblies[from];
    if (!a) continue;
    const { dims: _dims, ...rest } = a;
    const dims = dimsOnCopies(a, map);
    const copy: FurnitureAssembly = {
      ...rest,
      ...(dims?.length && { dims }),
      id,
      // Označení dostane podle stejných sestav projektu v posledním kroku po příkazu (type-marks.ts).
      mark: '',
      memberIds: a.memberIds.map((x) => map.get(x) ?? x),
    };
    out = { ...out, furnitureAssemblies: { ...out.furnitureAssemblies, [id]: copy } };
    if (!t?.mirrored) continue;
    const copied = (x: Id) => map.get(x) ?? x;
    // V modelu už leží i kopie dílů (zatím s vazbou originálu) – rozsah se bere jen z originálů.
    const covered = [...coveredByParts(m, from)]
      .filter(([p]) => map.has(p))
      .map(([p, ids]) => [copied(p), ids.map(copied)] as const);
    out = mirroredAssembly(out, id, t, assemblyAxis(m, a), new Map(covered));
  }
  return out;
}

/** Po kopii výběru: kopie sestav, jejichž všichni členové se zkopírovali (pro každou mapu kopie). */
export function copyAssemblies(
  m: Model,
  maps: readonly Map<Id, Id>[],
  ctx: CommandContext,
  ts: readonly Similarity[] = [],
): Model {
  if (!Object.keys(m.furnitureAssemblies ?? {}).length) return m;
  return followSharedParts(withMemberMarks(maps.reduce((acc, map, i) => copyOne(acc, map, ctx, ts[i]), m)));
}
