// Sestava po příkazu (A5, základ 4): smazaný člen ze sestavy vypadne, sestava bez členů zanikne i se
// společnými díly a s upozorněním (nikdy potichu – revize 39-1). Podřízená označení členů (A10.1…) se
// přepočtou podle polohy po každé změně skříní nebo sestav (Rozhodl Code A5-2).
import { withMarks } from '../furniture/marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { memberMarks } from './members.ts';
import type { FurnitureAssembly } from './types.ts';

function pruned(m: Model, notes?: string[]): Model {
  const out: Record<Id, FurnitureAssembly> = {};
  const gone = new Set<Id>();
  let changed = false;
  for (const a of Object.values(m.furnitureAssemblies)) {
    const ids = a.memberIds.filter((id) => m.cabinets[id]);
    if (ids.length === a.memberIds.length) {
      out[a.id] = a;
      continue;
    }
    changed = true;
    if (ids.length) out[a.id] = { ...a, memberIds: ids };
    else {
      gone.add(a.id);
      notes?.push(`Sestava ${a.mark} zanikla – nemá už žádného člena.`);
    }
  }
  if (!changed) return m;
  const worktops = Object.fromEntries(
    Object.entries(m.worktops).filter(([, w]) => !(w.assemblyId && gone.has(w.assemblyId))),
  );
  return { ...m, furnitureAssemblies: out, worktops };
}

/** Uložená označení členů srovná s pořadím v sestavě (mění jen ta, která nesedí). */
export function withMemberMarks(m: Model): Model {
  const fix = new Map<Id, string>();
  for (const a of Object.values(m.furnitureAssemblies ?? {}))
    for (const [id, mark] of memberMarks(m, a)) if (m.cabinets[id]?.mark !== mark) fix.set(id, mark);
  return withMarks(m, fix);
}

export function followAssemblies(before: Model, m: Model, notes?: string[]): Model {
  if (!Object.keys(m.furnitureAssemblies ?? {}).length) return m;
  if (before.cabinets === m.cabinets && before.furnitureAssemblies === m.furnitureAssemblies) return m;
  return withMemberMarks(pruned(m, notes));
}
