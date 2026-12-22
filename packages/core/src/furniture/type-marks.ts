// Označení po druzích (rozhodnutí uživatele 2026-12-22 „Stejné skříně budou mít stejnou popisku“, Revit Type
// Mark): stejné samostatné skříně nesou stejné označení, stejné sestavy také. Běží jako poslední krok po
// příkazu, takže platí pro kopii, schránku, knihovnu, úpravu i AI stejně. Označení se dál ukládá u kusu.
import { orderedMembers } from '../furniture-assembly/member-order.ts';
import { assemblyPickIds } from '../furniture-assembly/members.ts';
import { withMemberMarks } from '../furniture-assembly/follow.ts';
import { followSharedParts } from '../furniture-assembly/shared-follow.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { formatMark, furniturePieces, marked, withMarks } from './marks.ts';
import { assemblyTypeKey, cabinetTypeKeys } from './type-key.ts';

/** Samostatná skříň nebo celá sestava – nositel označení řady A. */
interface Unit {
  readonly id: Id;
  readonly mark: string;
  readonly key: string;
  /** Označení zapsal člověk (sestava ho ručně nemá). */
  readonly manual?: boolean;
}

/** Nositelé označení v pořadí přidání (členové a společné díly sestav mají označení podřízená). */
const markUnits = modelMemo(
  () => '',
  (m: Model): ReadonlyMap<Id, Unit> => {
    const keys = cabinetTypeKeys(m);
    const assemblies = Object.values(m.furnitureAssemblies ?? {});
    const members = new Set(assemblies.flatMap((a) => a.memberIds));
    const out = new Map<Id, Unit>();
    for (const c of Object.values(m.cabinets ?? {}))
      if (!c.shared && !members.has(c.id))
        out.set(c.id, {
          id: c.id,
          mark: c.mark.trim(),
          key: `c:${keys.get(c.id)}`,
          manual: !!c.manualMark,
        });
    for (const a of assemblies)
      out.set(a.id, {
        id: a.id,
        mark: a.mark.trim(),
        key: `a:${assemblyTypeKey(m, a, orderedMembers(m, a))}`,
      });
    return out;
  },
);

function byKey(units: Iterable<Unit>): Map<string, Unit[]> {
  const out = new Map<string, Unit[]>();
  for (const u of units) out.set(u.key, [...(out.get(u.key) ?? []), u]);
  return out;
}

/** Kusy stejné jako `id` včetně něj: samostatné skříně, u kusu sestavy stejné kusy téže sestavy. */
export function sameTypeIds(m: Model, id: Id): Id[] {
  const own = markUnits(m).get(id);
  if (own) return [...markUnits(m).values()].filter((u) => u.key === own.key).map((u) => u.id);
  const keys = cabinetTypeKeys(m);
  const a = Object.values(m.furnitureAssemblies ?? {}).find((x) => x.memberIds.includes(id));
  return a ? a.memberIds.filter((x) => keys.get(x) === keys.get(id)) : [id];
}

/** Skupiny řady A: stejné skříně, stejné sestavy (jejich kusy i společné díly mají označení podřízené). */
export function cabinetMarkGroups(m: Model) {
  return [...byKey(markUnits(m).values()).values()].map((units) => ({
    mark: units[0]?.mark ?? '',
    manual: units.some((u) => u.manual),
    carriers: units.map((u) => u.id),
    pieces: units.flatMap((u) => {
      const a = m.furnitureAssemblies?.[u.id];
      return a ? assemblyPickIds(m, a) : [u.id];
    }),
  }));
}

/** Přednost označení skupiny: 0 ruční přepis, 1 beze změny, 2 upravený kus, 3 nový kus. */
function claim(units: readonly Unit[], was: ReadonlyMap<Id, Unit>): { rank: number; mark: string } {
  const same = units.filter((u) => was.get(u.id)?.key === u.key);
  const typed = same.find((u) => was.get(u.id)?.mark !== u.mark);
  if (typed) return { rank: 0, mark: typed.mark };
  const kept = same.find((u) => u.mark);
  if (kept) return { rank: 1, mark: kept.mark };
  const edited = units.find((u) => u.mark && was.has(u.id));
  if (edited) return { rank: 2, mark: edited.mark };
  return { rank: 3, mark: units.find((u) => u.mark)?.mark ?? '' };
}

/** Označení skupin podle přednosti; obsazené nebo prázdné = nejmenší volné číslo řady A. */
function groupMarks(b: Model, unitGroups: readonly (readonly Unit[])[], m: Model): Map<Id, string> {
  const was = markUnits(b);
  const groups = unitGroups.map((units) => ({ units, ...claim(units, was) }));
  const used = new Set(
    furniturePieces(m).flatMap((p) => (p.kind === 'item' && p.mark ? [p.mark.toLowerCase()] : [])),
  );
  const free: Unit[][] = [];
  const out = new Map<Id, string>();
  const give = (units: readonly Unit[], mark: string) => {
    used.add(mark.toLowerCase());
    for (const u of units) if (u.mark !== mark) out.set(u.id, mark);
  };
  for (const g of [...groups].sort((p, q) => p.rank - q.rank)) {
    if (g.mark && !used.has(g.mark.toLowerCase())) give(g.units, g.mark);
    else free.push([...g.units]);
  }
  let n = 1;
  for (const units of free) {
    while (used.has(formatMark('cabinet', n).toLowerCase())) n++;
    give(units, formatMark('cabinet', n));
  }
  return out;
}

/** Prázdné označení = zase automaticky: skříň i všechny stejné, číslo jim dá krok po příkazu. */
export const withoutMark = (m: Model, id: Id): Model =>
  withMarks(m, new Map([...sameTypeIds(m, id), id].map((x) => [x, ''])));

/** Ruční zápis platí pro celou skupinu stejných skříní; skříň, která ze skupiny odešla s novým číslem, ho nemá. */
function sharedManual(m: Model, groups: readonly (readonly Unit[])[]): Model {
  const cabinets = { ...m.cabinets };
  let changed = false;
  for (const units of groups) {
    const manual = units.some((u) => cabinets[u.id]?.manualMark);
    for (const u of units) {
      const c = cabinets[u.id];
      if (!c || !!c.manualMark === manual) continue;
      cabinets[u.id] = marked(c, c.mark, manual);
      changed = true;
    }
  }
  return changed ? { ...m, cabinets } : m;
}

const unchanged = (b: Model, m: Model) =>
  b.cabinets === m.cabinets &&
  b.items === m.items &&
  b.furnitureAssemblies === m.furnitureAssemblies &&
  b.worktops === m.worktops &&
  ((b.elements === m.elements && b.storeys === m.storeys) || !allRoofs(m).length);

/** Model se sjednoceným označením stejných skříní a sestav; `b` = model před příkazem. */
export function followTypeMarks(b: Model, m: Model): Model {
  if (unchanged(b, m) || !Object.keys(m.cabinets ?? {}).length) return m;
  const groups = [...byKey(markUnits(m).values()).values()];
  const marks = groupMarks(b, groups, m);
  const furnitureAssemblies = { ...m.furnitureAssemblies };
  let renamed = false;
  for (const [id, mark] of marks) {
    const a = furnitureAssemblies[id];
    if (!a) continue;
    furnitureAssemblies[id] = { ...a, mark };
    renamed = true;
  }
  // Nové číslo ruční příznak smaže; zůstane, jen když skupina ručně zapsané označení opravdu nese.
  const out = sharedManual(withMarks(renamed ? { ...m, furnitureAssemblies } : m, marks), groups);
  if (!Object.keys(out.furnitureAssemblies ?? {}).length) return out;
  // Čísla kusů sestavy závisí i na vložených spotřebičích, které se usadily až po kroku sestav.
  const members = withMemberMarks(out);
  return renamed ? followSharedParts(members) : members;
}
