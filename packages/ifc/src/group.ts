// Skupiny prvků v IFC (pravidla-interakce: Skupiny prvků 8): každá instance = IfcGroup (Name = název typu,
// ObjectType = id typu skupiny – propojené instance ho sdílejí), členové přes IfcRelAssignsToGroup.
// Vnořená skupina je členem nadřazené skupiny (IfcGroup je IfcObjectDefinition).
import type { Id, Model } from '@bim-light/core';
import type { IfcContext } from './context.ts';
import { derivedGlobalId, modelGlobalId } from './guid.ts';
import { str, type Raw } from './step.ts';

/** Zapíše skupiny; `products` = zapsané prvky podle id (ostatní členové se vynechají). */
export function writeGroups(c: IfcContext, m: Model, products: ReadonlyMap<Id, Raw>): void {
  const entities = new Map<Id, Raw>();
  for (const g of Object.values(m.groups)) {
    const name = m.groupTypes[g.typeId]?.name ?? 'Skupina';
    const entity = c.w.add('IfcGroup', [str(modelGlobalId(g.id)), null, str(name), null, str(g.typeId)]);
    entities.set(g.id, entity);
  }
  const listed = new Set(Object.values(m.groups).flatMap((g) => g.memberIds));
  for (const g of Object.values(m.groups)) {
    // Otvor ve stěně patří skupině své stěny, i když v ní sám vypsaný není (fronta 48-2).
    const own = new Set(g.memberIds);
    const hosted = Object.values(m.openings)
      .filter((o) => own.has(o.hostId) && !listed.has(o.id))
      .map((o) => o.id);
    const members = [...g.memberIds, ...hosted]
      .map((id) => products.get(id) ?? entities.get(id))
      .filter((e): e is Raw => !!e);
    const group = entities.get(g.id);
    if (!members.length || !group) continue;
    c.w.add('IfcRelAssignsToGroup', [
      str(derivedGlobalId(`${g.id}/assigns`)),
      null,
      null,
      null,
      members,
      null,
      group,
    ]);
  }
}
