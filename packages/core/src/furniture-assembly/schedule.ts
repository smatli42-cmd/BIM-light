// Sestavy ve výpisu nábytku (A5, navrh-atyp-nabytek-2 kap. 5 bod 4): řádek sestavy je nadpis (A10 Kuchyňská
// linka), pod ním členové A10.1… v pořadí označení a pak společné díly (horní krycí deska). Pořadí nese pole
// `order` (číslo) – výpis podle něj řadí, aby členové zůstali pod svou sestavou (Revit Assembly schedule).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleRow } from '../schedule/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { allAssemblies, orderedMembers } from './members.ts';
import type { FurnitureAssembly } from './types.ts';

const byMark = (a: string, b: string) => a.localeCompare(b, 'cs', { numeric: true });

function partRows(m: Model, a: FurnitureAssembly, base: ScheduleRow): ScheduleRow[] {
  return Object.values(m.worktops)
    .filter((w) => w.assemblyId === a.id)
    .map((w) => {
      const p = worktopGeometry(m, w)?.pieces[0];
      const size = p ? `${Math.round(p.length)} × ${Math.round(p.width)} × ${w.thickness}` : '';
      return {
        ...base,
        mark: w.mark,
        name: w.name,
        kind: 'společný díl',
        size,
        width: p ? p.length : 0,
        depth: p ? p.width : 0,
        height: w.thickness,
        material: w.materialId ? (m.materials[w.materialId]?.name ?? '') : '',
        count: 1,
      };
    });
}

/** Nadpis sestavy: podlaží, místnost a stav prvního člena, bez rozměrů a počtu. */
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
  const inAssembly = new Set(allAssemblies(m).flatMap((a) => a.memberIds));
  const blocks: { mark: string; rows: ScheduleRow[] }[] = [];
  for (const [id, r] of pieces)
    if (!inAssembly.has(id)) blocks.push({ mark: String(r['mark'] ?? ''), rows: [r] });
  for (const a of allAssemblies(m)) {
    const members = orderedMembers(m, a).flatMap((c): ScheduleRow[] => {
      const r = pieces.get(c.id);
      return r ? [r] : [];
    });
    const first = members[0];
    if (!first) continue;
    const head = headRow(first, a);
    blocks.push({ mark: a.mark, rows: [head, ...members, ...partRows(m, a, first)] });
  }
  blocks.sort((p, q) => byMark(p.mark, q.mark));
  return blocks.flatMap((b) => b.rows).map((r, i) => ({ ...r, order: i + 1 }));
}
