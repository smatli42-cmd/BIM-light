// Rozsah společného dílu (A5c, akceptační list 7, Rozhodl Code A5c-3): kusy řady sestavy od – do. U sestavy
// s víc řadami (L, U, ostrůvek – rows.ts) jde rozsah po cestě: řada za řadou přes rohy, v řadě zleva doprava.
import { cabinetFrame, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { assemblyMembers, cabinetHeights, membersByAxis } from './members.ts';
import { assemblyRows, squareTo, type AssemblyRows } from './rows.ts';
import type { FurnitureAssembly, SharedBinding, SharedRow } from './types.ts';

const ROW = 300;

/** Soustava sestavy: soustava prvního člena (Rozhodl Code A5-2). */
export function assemblyAxis(m: Model, a: FurnitureAssembly): CabinetFrame | null {
  const first = assemblyMembers(m, a)[0];
  return first ? cabinetFrame(m, first) : null;
}

/** Výškový pás kusu (po 300 mm). */
export const rowOf = (m: Model, c: Cabinet) => Math.round(cabinetHeights(m, c).z0 / ROW);

/** Kusy v pořadí cesty přes řady; rovná sestava zůstane, jak je. Kusy natočené mimo 90° jsou na konci. */
export function alongPath(m: Model, a: FurnitureAssembly, cabs: Cabinet[]): Cabinet[] {
  const axis = assemblyAxis(m, a);
  const r = axis && assemblyRows(m, axis, cabs);
  if (!axis || !r || r.rows.length < 2) return cabs;
  const path = r.rows.flatMap((x) => x.cabs);
  return [...path, ...cabs.filter((c) => !path.includes(c))];
}

/** Kusy řady v pořadí zleva doprava (u víc řad po cestě přes rohy). */
export function rowMembers(m: Model, a: FurnitureAssembly, row: SharedRow): Cabinet[] {
  const all = membersByAxis(m, a);
  if (row === 'all' || !all.length) return alongPath(m, a, all);
  const rows = all.map((c) => rowOf(m, c));
  const pick = row === 'lower' ? Math.min(...rows) : Math.max(...rows);
  return alongPath(
    m,
    a,
    all.filter((_, i) => rows[i] === pick),
  );
}

/** Kusy pod dílem: řada od – do (chybí = od prvního / do posledního; obráceně zadané se srovná). */
function range(m: Model, a: FurnitureAssembly, s: SharedBinding): Cabinet[] {
  const row = rowMembers(m, a, s.row);
  const xs = row.map((c) => c.id);
  const i = s.from ? xs.indexOf(s.from) : 0;
  const j = s.to ? xs.indexOf(s.to) : xs.length - 1;
  const [lo, hi] = [i < 0 ? 0 : i, j < 0 ? xs.length - 1 : j].sort((p, q) => p - q);
  return row.slice(lo, (hi ?? 0) + 1);
}

/** Soustava dílu: osa sestavy; vede-li díl jen přes kusy natočené mimo 90°, soustava prvního z nich. */
function partFrame(m: Model, a: FurnitureAssembly, cabs: readonly Cabinet[]): CabinetFrame | null {
  const axis = assemblyAxis(m, a);
  const first = cabs[0];
  if (!axis || !first) return null;
  return squareTo(m, axis, cabs).length ? axis : cabinetFrame(m, first);
}

/** Kusy, přes které díl opravdu vede (rozsah bez kusů natočených mimo jeho soustavu). */
export function rangeMembers(m: Model, a: FurnitureAssembly, s: SharedBinding): Cabinet[] {
  const cabs = range(m, a, s);
  const f = partFrame(m, a, cabs);
  return f ? squareTo(m, f, cabs) : cabs;
}

/** Řady pod dílem v jeho soustavě; žádný kus = null. */
export function partRows(m: Model, a: FurnitureAssembly, s: SharedBinding): AssemblyRows | null {
  const cabs = range(m, a, s);
  const f = partFrame(m, a, cabs);
  return f && assemblyRows(m, f, cabs);
}

/** Řady všech kusů dané výšky (spodní, horní, všechny) v ose sestavy – pro dotaz a panel. */
export function rowsOf(m: Model, a: FurnitureAssembly, row: SharedRow): AssemblyRows | null {
  const axis = assemblyAxis(m, a);
  return axis && assemblyRows(m, axis, rowMembers(m, a, row));
}
