// Nábytek po změně šablony nebo typu vlastního dílu (STAV-tvary-3d D 7): tvar se odvozuje při kreslení, přepočítat
// se musí jen výška stolu podle podnože s pevnou výškou. Co po změně nesedí, příkaz oznámí a nábytek nechá být.
import { rebuildTable, tableOutline } from '../../cabinet/table-build.ts';
import { tableProblem } from '../../cabinet/table-shapes.ts';
import { partTypeIds } from '../../cabinet/materials.ts';
import type { Cabinet, CabinetBody } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';

/** Podnož nebo nohy stolu z typů `ids`; šířka nohy mění i její osu. */
const usesBase = (c: CabinetBody, ids: ReadonlySet<Id>) =>
  !!c.table && partTypeIds({ ...c, fittings: [] }).some((id) => ids.has(id));

/** Hláška o výšce stolu, kterou určila podnož; null = výška zůstala. */
export const heightNote = (name: string, was: number, now: number): string | null =>
  was === now ? null : `${name}: podnož má pevnou výšku – stůl je vysoký ${now} mm (bylo ${was})`;

/** Stoly s podnožemi typů `typeIds` přestavěné podle nových tvarů. */
export function refitTables(m: Model, typeIds: Iterable<Id>): { model: Model; notes: string[] } {
  const ids = new Set(typeIds);
  const notes: string[] = [];
  const next = <T extends CabinetBody>(c: T, name: string): T => {
    if (!c.table || !usesBase(c, ids)) return c;
    const out = rebuildTable(m, c as unknown as Cabinet, c.table);
    const height = heightNote(name, c.table.height, out.table?.height ?? c.table.height);
    const why =
      out.table && tableProblem(m, out.roles, { ...out.table, outline: tableOutline(out, out.table) });
    if (height) notes.push(height);
    if (why) notes.push(`${name}: ${why}`);
    return out as unknown as T;
  };
  const cabinets = Object.fromEntries(
    Object.entries(m.cabinets ?? {}).map(([id, c]) => [id, next(c, `${c.mark} ${c.name}`.trim())]),
  );
  const cabinetTypes = Object.fromEntries(
    Object.entries(m.cabinetTypes ?? {}).map(([id, t]) => {
      const body = next(t.body, t.name);
      return [id, body === t.body ? t : { ...t, body }];
    }),
  );
  return { model: { ...m, cabinets, cabinetTypes }, notes };
}
