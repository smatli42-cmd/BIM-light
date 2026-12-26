// Půdorys z výkresu atypu nebo sestavy ukazuje svůj kus celý: okolní nábytek ho nezakryje a horní skříňka se
// v něm nekreslí čárkovaně. Vrací kusy, kterým výkres patří (i předměty na nich a pracovní desku sestavy).
import type { Id } from '../ids/index.ts';
import { itemHostId } from '../item/host-id.ts';
import type { Model } from '../model/types.ts';
import { assemblyPickIds } from '../furniture-assembly/members.ts';

export function drawingPieces(m: Model, viewId: Id): ReadonlySet<Id> {
  const own = new Set<Id>();
  for (const c of Object.values(m.cabinets ?? {})) if (c.drawing?.planViewId === viewId) own.add(c.id);
  for (const a of Object.values(m.furnitureAssemblies ?? {})) {
    if (a.drawing?.planViewId !== viewId) continue;
    for (const id of assemblyPickIds(m, a)) own.add(id);
    for (const w of Object.values(m.worktops ?? {}))
      if (w.cabinetIds.length && w.cabinetIds.every((id) => own.has(id))) own.add(w.id);
  }
  if (own.size)
    for (const it of Object.values(m.items ?? {})) if (own.has(itemHostId(it) ?? '')) own.add(it.id);
  return own;
}
