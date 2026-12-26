// Vložení položky knihovny nábytku (šablona nebo uložený kus) do počátku aktivního podlaží; otevře se editor.
import { tableTemplate, type FurnitureItem, type Id } from '@bim-light/core';
import { createCabinet } from '../../session/cabinet-create.ts';
import { CABINET_START } from '../../session/cabinet-start.ts';
import type { Session } from '../../session/session.ts';

/** Vloží položku: šablona = nová skříň ze šablony (jeden krok Zpět), typ = cabinetType.place. */
export function insertFurniture(s: Session, i: FurnitureItem): Id | null {
  const t = i.source === 'table' ? tableTemplate(i.key) : undefined;
  if (t) {
    const { key: _k, category: _c, ...p } = t;
    const r = s.run('cabinet.createTable', {
      ...p,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    return r.ok ? (r.created[0] ?? null) : null;
  }
  if (i.source === 'type') {
    const r = s.run('cabinetType.place', {
      typeId: i.key,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    return r.ok ? (r.created[0] ?? null) : null;
  }
  const mark = s.editor.mark();
  const id = createCabinet(s, CABINET_START);
  if (!id) return null;
  if (!s.run('cabinet.fromTemplate', { cabinetId: id, template: i.key }).ok) return id;
  s.editor.squash(mark, `Nábytek: ${i.name}`);
  return id;
}
