// Pracovní deska ve skupině (E4f / 3, docs/STAV-nabytek-e4f.md): deska leží na skříňkách a jejich posunem se
// hýbe (movers-worktop.ts), proto jde do skupiny se svými skříňkami – vybraná deska přibere skříňky, skupina
// ze všech skříněk pod deskou přibere desku (Revit: prvek vázaný na hostitele jde s ním).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** Výběr doplněný o skříňky vybraných desek a o desky, jejichž skříňky jsou všechny vybrané. */
export function withWorktops(m: Model, ids: readonly Id[]): Id[] {
  const out = [...ids];
  const set = new Set(ids);
  const add = (id: Id) => {
    if (set.has(id)) return;
    set.add(id);
    out.push(id);
  };
  for (const id of ids) for (const c of m.worktops[id]?.cabinetIds ?? []) add(c);
  for (const w of Object.values(m.worktops)) if (w.cabinetIds.every((c) => set.has(c))) add(w.id);
  return out;
}

/** Desky, které by bez odebraných skříněk ve skupině osiřely (odeberou se s nimi). */
export const worktopsOf = (m: Model, cabinetIds: ReadonlySet<Id>): Id[] =>
  Object.values(m.worktops)
    .filter((w) => w.cabinetIds.some((c) => cabinetIds.has(c)))
    .map((w) => w.id);
