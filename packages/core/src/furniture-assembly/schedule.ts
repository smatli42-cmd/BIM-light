// Sestavy ve výpisu nábytku (A5, navrh-atyp-nabytek-2 kap. 5 bod 4): řádek sestavy je nadpis (A10 Kuchyňská
// linka), pod ním členové A10.1… v pořadí označení a pak společné díly (krycí deska, sokl, sedák… – A5c). Pořadí nese pole
// `order` (číslo) – výpis podle něj řadí, aby členové zůstali pod svou sestavou (Revit Assembly schedule).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { HEAD_CELL, type ScheduleRow } from '../schedule/types.ts';
import { orderedMembers } from './member-order.ts';
import { allAssemblies } from './members.ts';
import { sharedParts } from './shared-follow.ts';
import { sharedRow } from './shared-schedule.ts';
import type { FurnitureAssembly } from './types.ts';

/** Samostatný kus, nebo sestava s nadpisem v prvním řádku. */
interface Block {
  readonly mark: string;
  readonly rows: readonly ScheduleRow[];
  readonly head?: boolean;
}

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
  return { ...base, mark: a.mark, name: a.name, kind: 'sestava', size: '', material: '', [HEAD_CELL]: true };
}

/** Stejné sestavy sečtené na jeden řádek: počet nese název nadpisu („Kuchyňská linka (2×)“), součet kusů ne. */
function counted(blocks: readonly Block[], groupBy: readonly string[]): readonly Block[] {
  const key = (b: Block) => (b.head ? JSON.stringify(groupBy.map((k) => b.rows[0]?.[k] ?? '')) : '');
  const n = new Map<string, number>();
  for (const b of blocks) if (b.head) n.set(key(b), (n.get(key(b)) ?? 0) + 1);
  return blocks.map((b) => {
    const [head, ...rest] = b.rows;
    const count = n.get(key(b)) ?? 0;
    return b.head && head && count > 1
      ? { ...b, rows: [{ ...head, name: `${String(head['name'])} (${count}×)` }, ...rest] }
      : b;
  });
}

/**
 * Seřadí řádky kusů (id → řádek): samostatné kusy a sestavy podle označení, sestava jako nadpis s členy
 * a společnými díly pod sebou; každý řádek dostane `order`. Člen bez řádku (filtr) se vynechá.
 * `passes` = podmínky filtru; nadpis má sestava, dokud z ní něco projde.
 * `groupBy` = výkaz stejné řádky sčítá (kus po kusu ho nemá).
 */
export function withAssemblyRows(
  m: Model,
  pieces: ReadonlyMap<Id, ScheduleRow>,
  groupBy: readonly string[] = [],
  passes: (row: ScheduleRow) => boolean = () => true,
): ScheduleRow[] {
  const inAssembly = new Set(
    allAssemblies(m).flatMap((a) => [...a.memberIds, ...sharedParts(m, a.id).map((c) => c.id)]),
  );
  const blocks: Block[] = [];
  for (const [id, r] of pieces)
    if (!inAssembly.has(id) && passes(r)) blocks.push({ mark: String(r['mark'] ?? ''), rows: [r] });
  for (const a of allAssemblies(m)) {
    const members = orderedMembers(m, a).flatMap((c): ScheduleRow[] => {
      const r = pieces.get(c.id);
      return r ? [r] : [];
    });
    const rows = [...members, ...partRows(m, a, pieces)].filter(passes);
    const first = rows[0];
    if (first) blocks.push({ mark: a.mark, head: true, rows: [headRow(first, a), ...rows] });
  }
  blocks.sort((p, q) => byMark(p.mark, q.mark));
  const shown = groupBy.includes('mark') ? counted(blocks, groupBy) : blocks;
  return shown.flatMap((b) => b.rows).map((r, i) => ({ ...r, order: i + 1 }));
}
