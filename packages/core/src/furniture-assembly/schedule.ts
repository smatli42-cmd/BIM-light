// Sestavy ve výpisu nábytku (A5, navrh-atyp-nabytek-2 kap. 5 bod 4): řádek sestavy je nadpis (A10 Kuchyňská
// linka), pod ním členové A10.1… v pořadí označení a pak společné díly (krycí deska, sokl, sedák… – A5c). Pořadí nese pole
// `order` (číslo) – výpis podle něj řadí, aby členové zůstali pod svou sestavou (Revit Assembly schedule).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { orderedMembers } from './member-order.ts';
import { allAssemblies } from './members.ts';
import { sharedParts } from './shared-follow.ts';
import { sharedRow } from './shared-schedule.ts';
import type { FurnitureAssembly } from './types.ts';

const byMark = (a: string, b: string) => a.localeCompare(b, 'cs', { numeric: true });

function partRows(m: Model, a: FurnitureAssembly, pieces: ReadonlyMap<Id, ScheduleRow>): ScheduleRow[] {
  return sharedParts(m, a.id).flatMap((c) => {
    const r = pieces.get(c.id);
    return r ? [sharedRow(m, c, r)] : [];
  });
}

/** Nadpis sestavy: podlaží, místnost a stav prvního člena (nebo společného dílu, když filtr členy vyřadí), bez rozměrů a počtu. */
function headRow(first: ScheduleRow, a: FurnitureAssembly): ScheduleRow {
  const keep = ['storey', 'room', 'status', 'variant'];
  const base = Object.fromEntries(Object.entries(first).filter(([k]) => keep.includes(k)));
  return { ...base, mark: a.mark, name: a.name, kind: 'sestava', size: '', material: '' };
}

/**
 * Seřadí řádky kusů (id → řádek): samostatné kusy a sestavy podle označení, sestava jako nadpis s členy
 * a společnými díly pod sebou; každý řádek dostane `order`. Člen bez řádku (filtr) se vynechá.
 */
export function withAssemblyRows(m: Model, pieces: ReadonlyMap<Id, ScheduleRow>): ScheduleRow[] {
  const inAssembly = new Set(
    allAssemblies(m).flatMap((a) => [...a.memberIds, ...sharedParts(m, a.id).map((c) => c.id)]),
  );
  const blocks: { mark: string; rows: ScheduleRow[] }[] = [];
  for (const [id, r] of pieces)
    if (!inAssembly.has(id)) blocks.push({ mark: String(r['mark'] ?? ''), rows: [r] });
  for (const a of allAssemblies(m)) {
    const members = orderedMembers(m, a).flatMap((c): ScheduleRow[] => {
      const r = pieces.get(c.id);
      return r ? [r] : [];
    });
    const rows = [...members, ...partRows(m, a, pieces)];
    const first = rows[0];
    if (first) blocks.push({ mark: a.mark, rows: [headRow(first, a), ...rows] });
  }
  blocks.sort((p, q) => byMark(p.mark, q.mark));
  return blocks.flatMap((b) => b.rows).map((r, i) => ({ ...r, order: i + 1 }));
}
