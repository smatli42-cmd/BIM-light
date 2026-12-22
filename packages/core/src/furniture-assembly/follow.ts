// Sestava po příkazu (A5, základ 4): smazaný člen ze sestavy vypadne, sestava bez členů zanikne i se
// společnými díly a s upozorněním (nikdy potichu – revize 39-1). Podřízená označení členů (A10.1…) se
// přepočtou podle polohy po každé změně skříní nebo sestav (Rozhodl Code A5-2), pak společné díly (A5c).
import { hasPlinthCut, releaseEdited } from '../cabinet/plinth-cut.ts';
import { withMarks } from '../furniture/marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWalls } from '../wall/queries.ts';
import { memberMarks } from './member-order.ts';
import { followSharedParts } from './shared-follow.ts';
import type { FurnitureAssembly } from './types.ts';

function pruned(m: Model, notes?: string[]): Model {
  const out: Record<Id, FurnitureAssembly> = {};
  let changed = false;
  for (const a of Object.values(m.furnitureAssemblies ?? {})) {
    const ids = a.memberIds.filter((id) => m.cabinets[id]);
    if (ids.length === a.memberIds.length) {
      out[a.id] = a;
      continue;
    }
    changed = true;
    if (ids.length) out[a.id] = { ...a, memberIds: ids };
    else {
      notes?.push(`Nábytková sestava ${a.mark} zanikla – nemá už žádného člena.`);
    }
  }
  return changed ? { ...m, furnitureAssemblies: out } : m;
}

/** Uložená označení členů srovná s pořadím v sestavě (mění jen ta, která nesedí). */
export function withMemberMarks(m: Model): Model {
  const fix = new Map<Id, string>();
  for (const a of Object.values(m.furnitureAssemblies ?? {}))
    for (const [id, mark] of memberMarks(m, a)) if (m.cabinets[id]?.mark !== mark) fix.set(id, mark);
  return withMarks(m, fix);
}

function sameWalls(a: Model, b: Model): boolean {
  if (a.elements === b.elements && a.wallTypes === b.wallTypes) return true;
  const [p, q] = [allWalls(a), allWalls(b)];
  return a.wallTypes === b.wallTypes && p.length === q.length && p.every((w, i) => w === q[i]);
}

/** Ručně upravené zkrácené boky se přestanou dopočítávat (navrh-nozky 6.1). */
function released(before: Model, m: Model): Model {
  let cabinets = m.cabinets;
  for (const c of Object.values(m.cabinets)) {
    const next = releaseEdited(before.cabinets[c.id], c);
    if (next !== c) cabinets = { ...cabinets, [c.id]: next };
  }
  return cabinets === m.cabinets ? m : { ...m, cabinets };
}

export function followAssemblies(before: Model, m: Model, notes?: string[]): Model {
  // Spotřebič ve skříňce přeruší společný sokl (navrh-nozky S10) – i vložení a smazání předmětu; stěna
  // u konce nebo za zády rozhoduje, kde se sokl zalomí (S8, S12).
  const same = before.cabinets === m.cabinets && before.items === m.items && sameWalls(before, m);
  if (same && before.furnitureAssemblies === m.furnitureAssemblies) return m;
  const any = Object.keys(m.furnitureAssemblies ?? {}).length;
  if (!any && !Object.values(m.cabinets ?? {}).some((c) => c.shared || c.plinthShared || hasPlinthCut(c)))
    return m;
  return followSharedParts(withMemberMarks(pruned(released(before, m), notes)), notes);
}
